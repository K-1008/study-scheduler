import Link from "next/link";
import { ReviewButtons } from "@/app/reviews/ReviewButtons";
import { ExternalMark } from "@/app/ExternalMark";

/**
 * 復習1件ぶんのカード。期限切れセクションと今日のセクションで
 * 同じ見た目を使い回すために切り出してある。
 *
 * overdueLabel を渡すと「3日遅れ」のバッジが付く。
 */
export function ReviewCard({
  item,
  overdue = false,
  overdueLabel,
  siteUrl,
}: {
  item: { id: string; title: string; tag: string | null };
  /** 期限切れの項目。ノートの余白線のように左に赤ペンの線を引く */
  overdue?: boolean;
  overdueLabel?: string | null;
  /** その科目の演習サイト。あれば科目名を押すと開く */
  siteUrl?: string;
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
          {item.tag && siteUrl ? (
            // 押せる範囲を広げるため上下に余白を足し、そのぶん負のマージンで見た目の位置は変えない
            <a
              href={siteUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={`${item.tag} の演習サイトを開く`}
              className="-my-3 inline-flex items-center gap-0.5 py-3 sm:-my-2 sm:py-2"
            >
              <span className="inline-flex items-center gap-0.5 rounded-sm bg-ink-100 px-1.5 py-0.5 text-xs text-ink-600 underline-offset-2 hover:underline dark:bg-ink-800 dark:text-ink-300">
                {item.tag}
                <ExternalMark />
              </span>
            </a>
          ) : item.tag && (
            <span className="rounded-sm bg-ink-100 px-1.5 py-0.5 text-xs text-ink-600 dark:bg-ink-800 dark:text-ink-300">
              {item.tag}
            </span>
          )}
        </span>
      </div>
      <ReviewButtons itemId={item.id} />
    </li>
  );
}
