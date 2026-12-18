"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { scheduleNext, type ReviewStateRow } from "@/lib/fsrs";
import { getUserSettings } from "@/lib/settings";
import { redirect } from "next/navigation";
import type { Grade } from "ts-fsrs";
import { checkUndoable, insertLogs } from "@/lib/undo";

export async function submitReview(itemId: string, rating: Grade) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("認証されていません");

  // items:study_items(tag) を併せて取る。科目ごとの目標保持率を適用するため
  const { data: state, error } = await supabase
    .from("study_review_states")
    .select(
      "due, stability, difficulty, elapsed_days, scheduled_days, learning_steps, reps, lapses, state, last_review, items:study_items(tag)",
    )
    .eq("item_id", itemId)
    .single();
  if (error || !state) throw new Error(error?.message ?? "復習状態が見つかりません");

  // PostgREST は関連を単一オブジェクトで返すことも配列で返すこともある
  const joined = (state as unknown as {
    items: { tag: string | null } | { tag: string | null }[] | null;
  }).items;
  const tag = (Array.isArray(joined) ? joined[0] : joined)?.tag ?? null;

  // 取り消せるように、評価する直前の状態を記録に残す(関連の items は除く)
  const prevState = { ...(state as unknown as ReviewStateRow & { items?: unknown }) };
  delete prevState.items;

  const now = new Date();
  const settings = await getUserSettings(tag);
  const { nextRow } = scheduleNext(prevState, rating, now, settings);

  const { error: updateError } = await supabase
    .from("study_review_states")
    .update(nextRow)
    .eq("item_id", itemId);
  if (updateError) throw new Error(updateError.message);

  await insertLogs(supabase, [
    {
      item_id: itemId,
      user_id: user.id,
      rating,
      reviewed_at: now.toISOString(),
      stability_after: nextRow.stability,
      difficulty_after: nextRow.difficulty,
      scheduled_days: nextRow.scheduled_days,
      prev_state: prevState,
    },
  ]);

  revalidatePath("/");
  revalidatePath(`/items/${itemId}`);

  // nextRow.due は ISO文字列。クライアントに返すのはこれだけで足りる
  return { nextDue: nextRow.due };
}

/**
 * 評価を取り消す(lib/undo.ts)。
 * 復習の記録なら復習状態を評価前に戻して記録を消す。追加したときの記録なら問題ごと消す。
 * back には取り消したあとに戻る画面を渡す("/" か "/items/<id>")。
 */
export async function undoReview(logId: string, back: string) {
  const supabase = await createClient();
  const result = await checkUndoable(supabase, logId);
  const to = back.startsWith("/items/") ? back : "/";
  const sep = to.includes("?") ? "&" : "?";
  if (!result.ok) redirect(`${to}${sep}error=${encodeURIComponent(result.reason)}`);

  const { undo, prev } = result;
  if (undo.kind === "add") {
    const { error } = await supabase.from("study_items").delete().eq("id", undo.itemId);
    if (error) redirect(`${to}${sep}error=${encodeURIComponent(error.message)}`);
    revalidatePath("/");
    redirect(`/?added=${encodeURIComponent(`「${undo.title}」の登録を取り消しました。`)}`);
  }

  // 先に記録を消す。権限が無いと Supabase はエラーを出さずに0行だけ消すので、
  // 消えた行を返させて確かめる(状態だけ戻って記録が残る食い違いを防ぐ)
  const { data: deleted, error: deleteError } = await supabase
    .from("study_review_logs")
    .delete()
    .eq("id", logId)
    .select("id");
  if (deleteError || !deleted?.length) {
    const hint =
      deleteError?.message ??
      "記録を消せませんでした。supabase/migrations/0005_undo_and_exam_dates.sql を実行してください";
    redirect(`${to}${sep}error=${encodeURIComponent(hint)}`);
  }

  const { error: stateError } = await supabase
    .from("study_review_states")
    .update({ ...prev!, updated_at: new Date().toISOString() })
    .eq("item_id", undo.itemId);
  if (stateError) redirect(`${to}${sep}error=${encodeURIComponent(stateError.message)}`);

  revalidatePath("/");
  revalidatePath(`/items/${undo.itemId}`);
  redirect(`${to}${sep}added=${encodeURIComponent(`「${undo.title}」の評価を取り消しました。評価する前の状態に戻っています。`)}`);
}
