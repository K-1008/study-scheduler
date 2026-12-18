import { createClient } from "@/lib/supabase/server";
import type { ReviewStateRow } from "@/lib/fsrs";

/**
 * 評価の取り消し。
 *
 * 記録(study_review_logs)には、評価する直前の復習状態を prev_state として一緒に残す。
 * 取り消すときは復習状態をそれに戻し、記録を消す。問題を追加したときの初回の記録は
 * 戻す先が無いので prev_state は null で、取り消すと問題ごと消す(登録の取り消し)。
 *
 * 取り消せるのは、その問題のいちばん新しい記録だけ。古い記録を消すと、
 * それより後の評価が「消した記録の後の状態」を前提に計算されているため辻褄が合わなくなる。
 */

/** ホームの「直前の記録」に出す時間。これより前の記録は項目の画面から取り消す */
export const UNDO_WINDOW_MINUTES = 30;

/** 登録の取り消し(問題ごと削除)を許す時間。昔の問題をうっかり消さないように */
export const UNDO_ADD_WINDOW_MINUTES = 60;

export interface LogInsert {
  item_id: string;
  user_id: string;
  rating: number;
  reviewed_at: string;
  stability_after: number;
  difficulty_after: number;
  scheduled_days: number;
  /** 評価する直前の状態。初回の記録は null */
  prev_state: ReviewStateRow | null;
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * 記録を追加し、追加した行の id を返す。
 * prev_state 列はマイグレーション 0005 で増えた。まだ実行していない環境でも
 * 評価そのものは記録できるよう、列が無いと言われたら prev_state を外して入れ直す
 * (その記録は取り消せないだけ)。
 */
export async function insertLogs(supabase: Supabase, rows: LogInsert[]): Promise<string[]> {
  const first = await supabase.from("study_review_logs").insert(rows).select("id");
  if (!first.error) return (first.data ?? []).map((r) => r.id as string);

  if (!first.error.message.includes("prev_state")) throw new Error(first.error.message);
  const retry = await supabase
    .from("study_review_logs")
    .insert(
      rows.map((row) => {
        const rest: Partial<LogInsert> = { ...row };
        delete rest.prev_state;
        return rest;
      }),
    )
    .select("id");
  if (retry.error) throw new Error(retry.error.message);
  return (retry.data ?? []).map((r) => r.id as string);
}

interface LogForUndo {
  id: string;
  item_id: string;
  rating: number;
  reviewed_at: string;
  prev_state?: ReviewStateRow | null;
}

export interface Undoable {
  logId: string;
  itemId: string;
  title: string;
  rating: number;
  /** review: 状態を戻す / add: 問題ごと消す(登録の取り消し) */
  kind: "review" | "add";
}

/**
 * その記録が取り消せるかを調べる。取り消せなければ理由を返す。
 * 取り消しの実行(undoReview)と、ボタンを出すかの判定の両方で使う。
 */
export async function checkUndoable(
  supabase: Supabase,
  logId: string,
): Promise<{ ok: true; undo: Undoable; prev: ReviewStateRow | null } | { ok: false; reason: string }> {
  const { data: log } = await supabase
    .from("study_review_logs")
    .select("*")
    .eq("id", logId)
    .maybeSingle<LogForUndo>();
  if (!log) return { ok: false, reason: "記録が見つかりません。すでに取り消されているかもしれません" };

  const { data: newest } = await supabase
    .from("study_review_logs")
    .select("id")
    .eq("item_id", log.item_id)
    .order("reviewed_at", { ascending: false })
    .limit(1)
    .single();
  if (newest?.id !== log.id) {
    return { ok: false, reason: "これより新しい記録があるため取り消せません" };
  }

  const { data: item } = await supabase
    .from("study_items")
    .select("id, title, created_at")
    .eq("id", log.item_id)
    .single();
  if (!item) return { ok: false, reason: "問題が見つかりません" };

  const base = { logId: log.id, itemId: item.id, title: item.title, rating: log.rating };
  if (log.prev_state) return { ok: true, undo: { ...base, kind: "review" }, prev: log.prev_state };

  // 戻す先が無い記録。登録したての問題の初回記録なら、登録ごと取り消せる
  const { count } = await supabase
    .from("study_review_logs")
    .select("id", { count: "exact", head: true })
    .eq("item_id", log.item_id);
  const fresh = Date.now() - new Date(item.created_at).getTime() < UNDO_ADD_WINDOW_MINUTES * 60_000;
  if (count === 1 && fresh) return { ok: true, undo: { ...base, kind: "add" }, prev: null };

  return { ok: false, reason: "この記録は取り消せません(取り消しの仕組みを入れる前の記録です)" };
}

/**
 * ホームに出す「直前の記録」。
 * 最近 UNDO_WINDOW_MINUTES 分以内の最新の記録か、追加した直後に渡された記録(logId)。
 * 解いた日を過去にして追加した記録は reviewed_at が過去になるので、logId で受け取る。
 */
export async function getRecentUndoable(logId?: string): Promise<Undoable | null> {
  const supabase = await createClient();

  let target = logId;
  if (!target) {
    const since = new Date(Date.now() - UNDO_WINDOW_MINUTES * 60_000).toISOString();
    const { data } = await supabase
      .from("study_review_logs")
      .select("id")
      .gte("reviewed_at", since)
      .lte("reviewed_at", new Date().toISOString())
      .order("reviewed_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    target = data?.id;
  }
  if (!target) return null;

  const result = await checkUndoable(supabase, target);
  if (!result.ok) return null;
  // 登録の取り消し(問題ごと削除)は、追加した直後に渡されたときだけ出す。
  // まとめて登録した直後に、そのうち1問だけの取り消しが出ると紛らわしいため
  if (result.undo.kind === "add" && !logId) return null;
  return result.undo;
}
