import { RATING_MARK_TEXT, type RATING_OPTIONS } from "@/lib/ratings";

type RatingOption = (typeof RATING_OPTIONS)[number];

/**
 * 評価ボタンの中身(採点記号とラベル)。
 * 復習カードと追加フォームの両方の評価ボタンで同じ見た目にするため切り出してある。
 * 押したボタンは色で塗り、記号とラベルを白抜き(黒板では黒板の色)にする。
 */
export function RatingFace({ opt, active }: { opt: RatingOption; active: boolean }) {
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
    </>
  );
}
