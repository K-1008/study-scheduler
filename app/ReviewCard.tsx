import Link from "next/link";
import { ReviewButtons } from "@/app/reviews/ReviewButtons";

/**
 * 復習1件ぶんのカード。期限切れセクションと今日のセクションで
 * 同じ見た目を使い回すために切り出してある。
 *
 * overdueLabel を渡すと「3日遅れ」のバッジが付く。
 */
export function ReviewCard({
  item,
  previews,
  overdue = false,
  overdueLabel,
}: {
  item: { id: string; title: string; tag: string | null };
  /** 評価 1〜4 → 次回の目安。評価ボタンの下に出す */
  previews?: Record<number, string>;
  /** 期限切れの項目。ノートの余白線のように左に赤ペンの線を引く */
  overdue?: boolean;
  overdueLabel?: string | null;
}) {
  return (
    <li
      className={`rounded-lg border border-ink-200 bg-white p-4 dark:border-ink-800 dark:bg-ink-950 ${
        overdue ? "border-l-4 border-l-shu-500 dark:border-l-shu-400" : ""
      }`}
    >
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <Link
          href={`/items/${item.id}`}
          className="font-bold text-ink-900 underline-offset-4 hover:underline dark:text-ink-50"
        >
          {item.title}
        </Link>
        <span className="flex shrink-0 items-baseline gap-2">
          {overdueLabel && (
            <span className="font-hand text-sm text-shu-600 dark:text-shu-300">
              {overdueLabel}
            </span>
          )}
          {item.tag && (
            <span className="rounded-sm bg-ink-100 px-1.5 py-0.5 text-xs text-ink-600 dark:bg-ink-800 dark:text-ink-300">
              {item.tag}
            </span>
          )}
        </span>
      </div>
      <ReviewButtons itemId={item.id} previews={previews} />
    </li>
  );
}
