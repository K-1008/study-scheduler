import { RATING_MARK_TEXT, type RATING_OPTIONS } from "@/lib/ratings";

type RatingOption = (typeof RATING_OPTIONS)[number];

/**
 * 評価ボタンの中身(採点記号とラベル)。
 * 復習カードと追加フォームの両方の評価ボタンで同じ見た目にするため切り出してある。
 * 押したボタンは色で塗り、記号とラベルを白抜き(黒板では黒板の色)にする。
 */
export function RatingFace({
  opt,
  active,
  next,
}: {
  opt: RatingOption;
  active: boolean;
  /** この評価を付けたときの次回の目安(「3日後」)。無ければ出さない */
  next?: string;
}) {
  return (
    <>
      <span aria-hidden className={`${RATING_MARK_TEXT} ${active ? "text-white dark:text-ink-950" : opt.markClassName}`}>
        {opt.mark}
      </span>
      <span
        className={`text-xs font-bold ${active ? "text-white dark:text-ink-950" : "text-ink-700 dark:text-ink-200"}`}
      >
        {active ? "記録中…" : opt.label}
      </span>
      {next && (
        <span
          className={`text-[11px] leading-tight tabular-nums ${
            active ? "text-white/85 dark:text-ink-950/80" : "text-ink-500 dark:text-ink-400"
          }`}
        >
          {next}
        </span>
      )}
    </>
  );
}
