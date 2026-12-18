"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { initialReviewState, scheduleNext } from "@/lib/fsrs";
import { parseGrade, describeInterval } from "@/lib/ratings";
import { dayKeyToDate, isDayKey, recordedAtFor, toDayKey, todayKey } from "@/lib/date";
import { getUserSettings } from "@/lib/settings";
import { insertLogs } from "@/lib/undo";

/** 一度にまとめて登録できる件数の上限。貼り付け間違いで大量に入るのを防ぐ */
const MAX_BULK = 30;

/**
 * タイトル欄の中身を、1行1問として分ける。
 * 「青P172 (1)」「青P172 (2)」…のように、改行で区切ればまとめて登録できる。
 */
function titlesFrom(formData: FormData): string[] {
  return String(formData.get("title") ?? "")
    .split(/\r?\n/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function checkTitles(titles: string[]) {
  if (titles.length === 0) redirect(`/?error=${encodeURIComponent("タイトルを入力してください")}`);
  if (titles.length > MAX_BULK) {
    redirect(`/?error=${encodeURIComponent(`まとめて登録できるのは${MAX_BULK}件までです(いま${titles.length}行)`)}`);
  }
}

/**
 * 「今日解いた問題」を追加する。
 *
 * 追加する時点で既に解き終わっているので、項目の作成と初回評価を
 * 1アクションでまとめて行う。登録 → あとで評価、と分けない。
 * タイトルが複数行なら、同じ科目・解いた日・評価でまとめて登録する。
 */
export async function addSolvedItem(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("認証されていません");

  const titles = titlesFrom(formData);
  const tag = String(formData.get("tag") ?? "").trim();
  const grade = parseGrade(formData.get("rating"));

  checkTitles(titles);
  if (!grade) redirect(`/?error=${encodeURIComponent("出来を選んでください")}`);

  // 解いた日を指定できる。深夜0時をまたいだ分を前日に記録したい場合や、
  // 前の日の分をあとからまとめて入れる場合のため。未指定なら今日。
  const solvedOn = formData.get("solved_on");
  const now = isDayKey(solvedOn) ? recordedAtFor(solvedOn) : new Date();

  // 空のカードにその場で評価を適用し、初回の復習結果として保存する。
  // 科目に個別の目標保持率(試験日による引き上げを含む)があればそれを使う。
  // 同じ日・同じ評価なので、まとめて登録しても次回は全問同じ日になる
  const settings = await getUserSettings(tag || null);
  const { nextRow } = scheduleNext(initialReviewState(now), grade, now, settings);

  // id をこちらで決めておくと、項目・状態・記録を1回ずつの問い合わせで入れられる
  const ids = titles.map(() => crypto.randomUUID());

  const { error } = await supabase
    .from("study_items")
    .insert(titles.map((title, i) => ({ id: ids[i], user_id: user.id, title, tag: tag || null })));
  if (error) throw new Error(error.message);

  const { error: stateError } = await supabase
    .from("study_review_states")
    .insert(ids.map((id) => ({ item_id: id, user_id: user.id, ...nextRow })));
  if (stateError) throw new Error(stateError.message);

  const logIds = await insertLogs(
    supabase,
    ids.map((id) => ({
      item_id: id,
      user_id: user.id,
      rating: grade,
      reviewed_at: now.toISOString(),
      stability_after: nextRow.stability,
      difficulty_after: nextRow.difficulty,
      scheduled_days: nextRow.scheduled_days,
      prev_state: null,
    })),
  );

  revalidatePath("/");

  // 過去の日付に記録した場合は、いつの分として入ったかを明示する
  const solvedKey = toDayKey(now);
  const what = titles.length === 1 ? titles[0] : `${titles.length}問`;
  const prefix =
    solvedKey === todayKey()
      ? `${what} を登録しました。`
      : `${what} を ${solvedKey} の記録として登録しました。`;
  const when = describeInterval(new Date(nextRow.due), new Date());
  // 1問だけなら、ホームの「直前の記録」から登録を取り消せるようにする
  const undo = titles.length === 1 && logIds[0] ? `&undo=${logIds[0]}` : "";
  redirect(`/?added=${encodeURIComponent(`${prefix}次回は${when}です。`)}${undo}`);
}

/** まだ解いていない問題を、復習待ちとして登録する(複数行ならまとめて) */
export async function createItem(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("認証されていません");

  const titles = titlesFrom(formData);
  const tag = String(formData.get("tag") ?? "").trim();
  checkTitles(titles);

  const ids = titles.map(() => crypto.randomUUID());
  const { error } = await supabase
    .from("study_items")
    .insert(titles.map((title, i) => ({ id: ids[i], user_id: user.id, title, tag: tag || null })));
  if (error) throw new Error(error.message);

  const { error: stateError } = await supabase
    .from("study_review_states")
    .insert(ids.map((id) => ({ item_id: id, user_id: user.id, ...initialReviewState() })));
  if (stateError) throw new Error(stateError.message);

  revalidatePath("/");
  const what = titles.length === 1 ? titles[0] : `${titles.length}問`;
  redirect(`/?added=${encodeURIComponent(`${what} を登録しました。今日の復習に追加されています。`)}`);
}

/**
 * タイトル・科目・次回復習日を更新する。
 *
 * 日付を変えるときも FSRS の記憶状態(stability / difficulty / reps /
 * lapses / state / last_review)には触らず due だけ書き換える。
 * ts-fsrs は経過日数を last_review から計算しており due を入力に
 * 使わないため、これで次回評価時の推定を壊さずに済む。
 */
export async function updateItem(itemId: string, formData: FormData) {
  const supabase = await createClient();

  const title = String(formData.get("title") ?? "").trim();
  const tag = String(formData.get("tag") ?? "").trim();
  const due = formData.get("due");
  if (!title) throw new Error("タイトルは必須です");

  const { error } = await supabase
    .from("study_items")
    .update({ title, tag: tag || null })
    .eq("id", itemId);
  if (error) throw new Error(error.message);

  // 日付が実際に変わったときだけ書き換える。
  //
  // フォームの日付欄は常に送信されるので、以前は無条件に更新していた。
  // しかし表示用の値は toDayKey(時刻を落とし、午前4時ぶん巻き戻す)で
  // 作っているため、それを dayKeyToDate でその日の0時に戻すと元の時刻が
  // 失われる。タイトルだけ直したつもりが due が4〜26時間early に動き、
  // 深夜が期日の項目では丸1日ずれていた。
  if (isDayKey(due)) {
    const { data: current } = await supabase
      .from("study_review_states")
      .select("due")
      .eq("item_id", itemId)
      .maybeSingle();

    const unchanged = current?.due && toDayKey(new Date(current.due)) === due;
    if (!unchanged) {
      const { error: dueError } = await supabase
        .from("study_review_states")
        .update({ due: dayKeyToDate(due).toISOString(), updated_at: new Date().toISOString() })
        .eq("item_id", itemId);
      if (dueError) throw new Error(dueError.message);
    }
  }

  revalidatePath("/");
  revalidatePath(`/items/${itemId}`);
}

/**
 * 項目を完全に削除する。
 *
 * review_states と review_logs は外部キーの on delete cascade で
 * 一緒に消える。カスケードは参照整合性として実行されRLSをバイパス
 * するので、review_logs にDELETEポリシーが無くても問題ない。
 * 他人の項目を消せないことは items_delete_own ポリシーが保証する。
 */
export async function deleteItem(itemId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("study_items").delete().eq("id", itemId);
  if (error) throw new Error(error.message);

  revalidatePath("/");
}

// ============================================================
// 一時停止
//
// 試験や資格が終わって不要になった項目を復習から外す。削除と違い
// FSRSの状態も履歴も残るので、再受験や再履修のときに元の間隔から
// 再開できる。DBの列名は初期スキーマの名残で is_archived。
// ============================================================

async function setSuspended(match: { itemId?: string; tag?: string }, suspended: boolean) {
  const supabase = await createClient();
  const query = supabase.from("study_items").update({ is_archived: suspended });

  const { error } = match.itemId
    ? await query.eq("id", match.itemId)
    : await query.eq("tag", match.tag!);
  if (error) throw new Error(error.message);

  revalidatePath("/");
  if (match.itemId) revalidatePath(`/items/${match.itemId}`);
}

export async function suspendItem(itemId: string) {
  await setSuspended({ itemId }, true);
}

export async function resumeItem(itemId: string) {
  await setSuspended({ itemId }, false);
}

/**
 * 科目まるごと停止・再開する。
 *
 * 試験は科目単位で終わるので、1件ずつ止めるのは現実的でない。
 * 実行後は絞り込みを外して / に戻す。全件停止するとそのタグが
 * getTags() から消え、絞り込み中の画面が空になって操作不能に
 * 見えるため。
 */
export async function suspendTag(tag: string) {
  await setSuspended({ tag }, true);
  redirect(`/?added=${encodeURIComponent(`「${tag}」を停止しました。停止中の一覧から再開できます。`)}`);
}

export async function resumeTag(tag: string) {
  await setSuspended({ tag }, false);
  redirect(`/?added=${encodeURIComponent(`「${tag}」を再開しました。`)}`);
}
