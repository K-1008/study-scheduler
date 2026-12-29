import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_SETTINGS, type FsrsSettings } from "@/lib/fsrs";
import { dayKeyDiff, isDayKey, todayKey } from "@/lib/date";

export interface UserSettingsRow {
  request_retention: number;
  fsrs_params: number[] | null;
  optimized_at: string | null;
  optimized_review_count: number | null;
  /** 科目ごとの目標保持率。{"E資格": 0.95} の形。未設定の科目は全体設定に従う */
  tag_retention: Record<string, number> | null;
  /** 科目ごとの試験日。{"SPI": "2027-01-20"} の形。0005 のマイグレーション前は列が無い */
  tag_exam_dates?: Record<string, string> | null;
  /** 科目ごとの演習サイト。{"E資格": "https://..."} の形。0006 のマイグレーション前は列が無い */
  tag_links?: Record<string, string> | null;
  /** 設定画面で追加した科目(問題がまだ無いものも)。0007 のマイグレーション前は列が無い */
  subjects?: string[] | null;
}

/** 科目名の長さの上限 */
export const SUBJECT_MAX = 40;

/** 問題に付いている科目と、設定画面で追加した科目をあわせた一覧(重複なし・五十音順) */
export function mergeSubjects(itemTags: string[], row: UserSettingsRow | null): string[] {
  const all = new Set(itemTags);
  for (const s of row?.subjects ?? []) if (typeof s === "string" && s.trim()) all.add(s);
  return [...all].sort((a, b) => a.localeCompare(b, "ja"));
}

/** 試験までこの日数を切ったら、その科目の目標保持率を引き上げる */
export const EXAM_BOOST_DAYS = 30;
/**
 * 引き上げ後の目標保持率。試験まで23日として復習が回る回数を数えると、
 * 0.90 と 0.95 はどちらも3回で差が出ず、0.97 で4回になる(settings/page.tsx の説明)。
 * 0.99 は7回まで増え負担が大きいので、自動ではここまでにする。
 */
export const EXAM_BOOST_RETENTION = 0.97;

/** その科目の、まだ来ていない試験日。無ければ null */
export function upcomingExamDay(
  row: UserSettingsRow | null,
  tag: string | null | undefined,
  today: string = todayKey(),
): string | null {
  const day = tag ? row?.tag_exam_dates?.[tag] : undefined;
  return isDayKey(day) && day >= today ? day : null;
}

/**
 * ログイン中ユーザーのFSRS設定を取得する。
 *
 * tag を渡すと、その科目に個別の目標保持率が設定されていればそれを使う。
 * 試験が近い科目だけ間隔を詰める、といった使い方のため。
 * 未設定(またはタグなし)の場合は全体設定に従う。
 */
export async function getUserSettings(tag?: string | null): Promise<FsrsSettings> {
  return settingsForTag(await getUserSettingsRow(), tag);
}

/**
 * 読み込み済みの設定行から、その科目の設定を組み立てる。
 * 一覧で項目ごとに getUserSettings を呼ぶと、そのたびにDBへ問い合わせてしまうため。
 */
export function settingsForTag(
  row: UserSettingsRow | null,
  tag?: string | null,
  today: string = todayKey(),
): FsrsSettings {
  if (!row) return DEFAULT_SETTINGS;

  const perTag = tag ? row.tag_retention?.[tag] : undefined;
  let requestRetention = typeof perTag === "number" ? perTag : row.request_retention;

  // 試験日が近い科目は、自動で目標保持率を上げる(手動でもっと高くしていればそちら)。
  // あわせて examDay を渡し、試験の前日までに必ず1回復習が来るようにする(lib/fsrs.ts)
  const examDay = upcomingExamDay(row, tag, today);
  if (examDay && dayKeyDiff(today, examDay) <= EXAM_BOOST_DAYS) {
    requestRetention = Math.max(requestRetention, EXAM_BOOST_RETENTION);
  }

  return { requestRetention, params: row.fsrs_params, examDay };
}

/** 設定行そのもの(最適化の実行履歴も含む)。未設定なら null */
// 1回の表示の中で何度呼んでも、DBへは1回だけ問い合わせる(React の cache)
export const getUserSettingsRow = cache(async function getUserSettingsRow(): Promise<UserSettingsRow | null> {
  const supabase = await createClient();

  // 列を列挙せず * にしている。マイグレーションを実行する前でも
  // 「列が無い」エラーで全設定が既定値に落ちるのを避けるため。
  const { data, error } = await supabase.from("study_settings").select("*").maybeSingle();

  // テーブル未作成でもアプリが落ちないようにする
  if (error) return null;
  return (data as UserSettingsRow | null) ?? null;
});
