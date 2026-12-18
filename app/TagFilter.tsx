import Link from "next/link";

/**
 * タグでの絞り込み。リンクなので JavaScript 無しでも動く。
 * basePath は絞り込み対象ページのパス。
 */
export function TagFilter({
  tags,
  active,
  basePath,
}: {
  tags: string[];
  active?: string;
  basePath: string;
}) {
  if (tags.length === 0) return null;

  const base =
    "rounded-full border px-3.5 py-2 text-xs transition-colors whitespace-nowrap";
  const on =
    "border-ink-900 bg-ink-900 text-white dark:border-ink-100 dark:bg-ink-100 dark:text-ink-900";
  const off =
    "border-ink-300 text-ink-600 hover:bg-ink-100 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800";

  return (
    <div className="mb-4 flex flex-wrap gap-2">
      <Link href={basePath} className={`${base} ${active ? off : on}`}>
        すべて
      </Link>
      {tags.map((tag) => (
        <Link
          key={tag}
          href={`${basePath}?tag=${encodeURIComponent(tag)}`}
          className={`${base} ${active === tag ? on : off}`}
        >
          {tag}
        </Link>
      ))}
    </div>
  );
}
