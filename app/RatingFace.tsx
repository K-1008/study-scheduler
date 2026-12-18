import { RatingMark } from "@/app/RatingMark";
import type { RATING_OPTIONS } from "@/lib/ratings";

type RatingOption = (typeof RATING_OPTIONS)[number];

/**
 * 評価ボタンの中身(採点記号とラベル)。
 * 復習カードと追加フォームの両方の評価ボタンで同じ見た目にするため切り出してある。
 * 押したボタンは色で塗り、記号とラベルを白抜き(黒板では黒板の色)にする。
 *
 * 次回が何日後になるかはボタンに出さない。日数を見て評価を選んでしまうと、
 * 実際の出来と違う評価が付き、FSRS の計算が狂うため(押したあとに表示する)。
 */
export function RatingFace({ opt, active }: { opt: RatingOption; active: boolean }) {
  return (
    <>
      <RatingMark
        grade={opt.grade}
        className={`h-8 w-8 ${active ? "text-white dark:text-ink-950" : opt.markClassName}`}
      />
      <span
        className={`text-sm font-bold ${active ? "text-white dark:text-ink-950" : "text-ink-900 dark:text-ink-50"}`}
      >
        {active ? "記録中…" : opt.label}
      </span>
    </>
  );
}
