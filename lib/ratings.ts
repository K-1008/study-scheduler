import { Rating, type Grade } from "ts-fsrs";
import { toDayKey, dayKeyDiff } from "@/lib/date";
import { previewNextDues, type FsrsSettings, type ReviewStateRow } from "@/lib/fsrs";

/**
 * 評価ボタンの定義。FSRSの4段階(Again/Hard/Good/Easy)は
 * アルゴリズムの前提なので減らさず、表示だけ日本語にする。
 *
 * ボタンには答案の採点記号(× △ ○ ◎)を大きく出す。色は globals.css の
 * --color-mark-* で、明るいとき・暗いときそれぞれに合わせてある。
 */
export const RATING_OPTIONS: {
  grade: Grade;
  label: string;
  /** 採点記号 */
  mark: string;
  hint: string;
  /** 記号の色(押す前) */
  markClassName: string;
  /** 押したときに塗る色 */
  fillClassName: string;
}[] = [
  {
    grade: Rating.Again,
    label: "解けない",
    mark: "×",
    hint: "解けなかった・答えを見た",
    markClassName: "text-mark-again",
    fillClassName: "bg-mark-again border-mark-again",
  },
  {
    grade: Rating.Hard,
    label: "ギリギリ",
    mark: "△",
    hint: "解けたが、時間がかかった・迷った",
    markClassName: "text-mark-hard",
    fillClassName: "bg-mark-hard border-mark-hard",
  },
  {
    grade: Rating.Good,
    label: "解けた",
    mark: "○",
    hint: "ふつうに解けた",
    markClassName: "text-mark-good",
    fillClassName: "bg-mark-good border-mark-good",
  },
  {
    grade: Rating.Easy,
    label: "余裕",
    mark: "◎",
    hint: "すぐに楽に解けた(間隔が大きく延びる)",
    markClassName: "text-mark-easy",
    fillClassName: "bg-mark-easy border-mark-easy",
  },
];

/**
 * 評価ボタン共通のスタイル。
 *
 * active:scale-95 で押している間だけ少し縮み、物理ボタンのように沈む。
 * transition を短くしているのは、遅いと押した瞬間の反応が鈍く感じるため。
 * touch-manipulation はスマホでのダブルタップ判定待ちをなくす。
 */
export const RATING_BUTTON_BASE =
  "flex flex-col items-center justify-center gap-0.5 rounded-md border px-1 pb-2 pt-1.5 " +
  "touch-manipulation transition-[transform,background-color,border-color] duration-75 " +
  "active:scale-95 disabled:cursor-not-allowed";

/** 押す前のボタンの面 */
export const RATING_BUTTON_IDLE =
  "border-ink-200 bg-white hover:border-ink-400 dark:border-ink-700 dark:bg-ink-900 dark:hover:border-ink-500";

/** 採点記号の文字 */
export const RATING_MARK_TEXT = "font-hand text-[1.75rem] leading-none font-semibold";

/** 履歴表示用: 1〜4 → ラベル */
export const RATING_LABEL: Record<number, string> = Object.fromEntries(
  RATING_OPTIONS.map((o) => [o.grade, o.label]),
);

/** 1〜4 → 評価の定義(記号と色を出すため) */
export function ratingOption(grade: number) {
  return RATING_OPTIONS.find((o) => o.grade === grade) ?? null;
}

/** 1〜4 の範囲に収まっていれば Grade として返す */
export function parseGrade(value: unknown): Grade | null {
  const n = Number(value);
  return n === 1 || n === 2 || n === 3 || n === 4 ? (n as Grade) : null;
}

/**
 * 次回復習日までの間隔を「明日」「3日後」のように表現する。
 *
 * 時刻の差ではなくカレンダー上の日数で数える。時刻差で丸めると、
 * 今日22時が期日の項目を朝10時に見たとき「明日」と出てしまう。
 */
export function describeInterval(due: Date, from: Date = new Date()): string {
  const days = dayKeyDiff(toDayKey(from), toDayKey(due));
  if (days < 0) return "期限切れ";
  if (days === 0) return "今日";
  if (days === 1) return "明日";
  return `${days}日後`;
}

/**
 * 期限をどれだけ過ぎたかを「3日遅れ」の形で返す。
 * 期限切れでない場合は null。
 */
export function describeOverdue(due: Date, from: Date = new Date()): string | null {
  const days = dayKeyDiff(toDayKey(due), toDayKey(from));
  return days > 0 ? `${days}日遅れ` : null;
}

/**
 * 評価ボタンの下に出す、短い次回の目安。「明日」「12日後」「約3か月後」「約1.5年後」。
 * 長い間隔を日数のまま出すと「586日後」のように実感が湧かないので、まとめて丸める。
 */
export function describeIntervalShort(due: Date, from: Date = new Date()): string {
  const days = dayKeyDiff(toDayKey(from), toDayKey(due));
  if (days <= 0) return "今日";
  if (days === 1) return "明日";
  if (days <= 45) return `${days}日後`;
  if (days < 365) return `約${Math.round(days / 30)}か月後`;
  const years = Math.round((days / 365) * 10) / 10;
  return `約${years}年後`;
}

/** 4つの評価それぞれの次回の目安(評価 1〜4 → 「3日後」など)。サーバーで計算して評価ボタンに渡す */
export function previewLabels(
  row: ReviewStateRow,
  settings: FsrsSettings,
  now: Date = new Date(),
): Record<number, string> {
  const dues = previewNextDues(row, now, settings);
  return Object.fromEntries(
    Object.entries(dues).map(([grade, due]) => [grade, describeIntervalShort(due, now)]),
  );
}
