import { getActiveItems, getDueBuckets, getTags, getSuspendedItems } from "@/lib/queries";
import { TagBulkButton } from "@/app/TagBulkButton";
import { TagFilter } from "@/app/TagFilter";
import { AddSolvedForm } from "@/app/AddSolvedForm";
import { ItemRow } from "@/app/ItemRow";
import { ReviewCard } from "@/app/ReviewCard";
import { reviewCountOf } from "@/lib/types";
import { describeOverdue, previewLabels } from "@/lib/ratings";
import { getUserSettingsRow, settingsForTag } from "@/lib/settings";
import type { ItemWithReviewState } from "@/lib/types";

/** 期限切れが溜まっても圧迫感が出ないよう、最初はこの件数だけ見せる */
const OVERDUE_PREVIEW = 5;

/** 区切りの見出し。件数は教科書体で大きく出し、ひと目で量が分かるようにする */
function SectionHeading({
  title,
  count,
  tone,
  note,
}: {
  title: string;
  count: number;
  tone: "ink" | "shu";
  note?: string;
}) {
  const color =
    tone === "shu" ? "text-shu-700 dark:text-shu-300" : "text-ink-900 dark:text-ink-50";
  return (
    <h2 className={`mb-3 flex items-baseline gap-2 ${color}`}>
      <span className="font-hand text-lg">{title}</span>
      <span className="font-hand text-2xl leading-none tabular-nums">{count}</span>
      <span className="text-xs">件</span>
      {note && <span className="ml-1 text-xs text-ink-500 dark:text-ink-400">{note}</span>}
    </h2>
  );
}

function Notice({ text, tone }: { text: string; tone: "ok" | "error" }) {
  const cls =
    tone === "ok"
      ? "bg-white text-mark-good ring-1 ring-ink-200 dark:bg-ink-900 dark:ring-ink-700"
      : "bg-shu-50 text-shu-800 dark:bg-shu-950/60 dark:text-shu-200";
  return <p className={`mb-4 rounded-md px-3 py-2 text-sm ${cls}`}>{text}</p>;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string; added?: string; error?: string }>;
}) {
  const { tag, added, error } = await searchParams;
  const [due, allItems, tags, suspended, settingsRow] = await Promise.all([
    getDueBuckets(tag),
    getActiveItems(),
    getTags(),
    getSuspendedItems(),
    getUserSettingsRow(),
  ]);

  // 評価ボタンの下に出す次回の目安。科目ごとの目標保持率も反映する
  const now = new Date();
  const previewsOf = (item: ItemWithReviewState) =>
    previewLabels(item.review_states!, settingsForTag(settingsRow, item.tag), now);

  const overduePreview = due.overdue.slice(0, OVERDUE_PREVIEW);
  const overdueRest = due.overdue.slice(OVERDUE_PREVIEW);

  // 停止中の項目を科目ごとに数える。まとめて再開するボタンに使う
  const suspendedTagCounts = new Map<string, number>();
  for (const item of suspended) {
    if (item.tag) suspendedTagCounts.set(item.tag, (suspendedTagCounts.get(item.tag) ?? 0) + 1);
  }
  const suspendedTags = [...suspendedTagCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const scheduled = allItems
    .filter((i) => !tag || i.tag === tag)
    .filter((i) => i.review_states)
    .sort(
      (a, b) =>
        new Date(a.review_states!.due).getTime() - new Date(b.review_states!.due).getTime(),
    );

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      {added && <Notice text={added} tone="ok" />}
      {error && <Notice text={error} tone="error" />}

      <AddSolvedForm tags={tags} />

      <TagFilter tags={tags} active={tag} basePath="/" />

      {/* ---------- 期限切れ ---------- */}
      {due.overdue.length > 0 && (
        <section className="mb-8">
          <SectionHeading
            title="期限切れ"
            count={due.overdue.length}
            tone="shu"
            note="忘れかけているので先に"
          />

          <ul className="space-y-3">
            {overduePreview.map((item) => (
              <ReviewCard
                key={item.id}
                item={item}
                previews={previewsOf(item)}
                overdue
                overdueLabel={describeOverdue(new Date(item.review_states!.due))}
              />
            ))}
          </ul>

          {overdueRest.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-xs text-shu-800 hover:underline dark:text-shu-300">
                さらに {overdueRest.length} 件を表示
              </summary>
              <ul className="mt-3 space-y-3">
                {overdueRest.map((item) => (
                  <ReviewCard
                    key={item.id}
                    item={item}
                    previews={previewsOf(item)}
                    overdue
                    overdueLabel={describeOverdue(new Date(item.review_states!.due))}
                  />
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      {/* ---------- 今日の復習 ---------- */}
      <section className="mb-8">
        <SectionHeading title="今日の復習" count={due.today.length} tone="ink" />

        {due.today.length === 0 ? (
          <p className="rounded-lg border border-dashed border-ink-300 p-6 text-center text-sm text-ink-600 dark:border-ink-700 dark:text-ink-300">
            {tag
              ? `「${tag}」で今日が期日の項目はありません。`
              : due.overdue.length > 0
                ? "今日が期日の項目はありません。上の期限切れから片付けましょう。"
                : "今日やるべき復習はありません。おつかれさまです。"}
          </p>
        ) : (
          <ul className="space-y-3">
            {due.today.map((item) => (
              <ReviewCard key={item.id} item={item} previews={previewsOf(item)} />
            ))}
          </ul>
        )}
      </section>

      {/* ---------- 登録済みの全項目 ---------- */}
      <details className="rounded-lg border border-ink-200 bg-white dark:border-ink-800 dark:bg-ink-950">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink-800 hover:bg-ink-50 dark:text-ink-200 dark:hover:bg-ink-900">
          すべての項目
          <span className="ml-2 text-xs font-normal text-ink-500 dark:text-ink-400">
            {scheduled.length} 件
          </span>
        </summary>

        {/* 科目で絞り込んでいるときだけ、まとめて停止できるようにする */}
        {tag && scheduled.length > 0 && (
          <div className="border-t border-ink-100 px-4 py-3 dark:border-ink-900">
            <TagBulkButton tag={tag} count={scheduled.length} action="suspend" />
            <p className="mt-1.5 text-xs text-ink-500 dark:text-ink-400">
              試験が終わった科目をまとめて復習から外します。履歴は残ります。
            </p>
          </div>
        )}

        {scheduled.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-ink-500 dark:text-ink-400">
            {tag ? `「${tag}」の項目はありません。` : "まだ項目がありません。"}
          </p>
        ) : (
          <ul className="divide-y divide-ink-100 border-t border-ink-100 dark:divide-ink-900 dark:border-ink-900">
            {scheduled.map((item) => (
              <ItemRow
                key={item.id}
                tags={tags}
                item={{
                  id: item.id,
                  title: item.title,
                  tag: item.tag,
                  due: item.review_states!.due,
                  reviewCount: reviewCountOf(item),
                }}
              />
            ))}
          </ul>
        )}
      </details>

      {/* ---------- 停止中 ---------- */}
      {suspended.length > 0 && (
        <details className="mt-4 rounded-lg border border-ink-200 bg-white dark:border-ink-800 dark:bg-ink-950">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink-600 hover:bg-ink-50 dark:text-ink-400 dark:hover:bg-ink-900">
            停止中
            <span className="ml-2 text-xs font-normal text-ink-500 dark:text-ink-400">
              {suspended.length} 件
            </span>
          </summary>

          {suspendedTags.length > 0 && (
            <div className="flex flex-wrap gap-2 border-t border-ink-100 px-4 py-3 dark:border-ink-900">
              {suspendedTags.map(({ name, count }) => (
                <TagBulkButton key={name} tag={name} count={count} action="resume" />
              ))}
            </div>
          )}

          <ul className="divide-y divide-ink-100 border-t border-ink-100 dark:divide-ink-900 dark:border-ink-900">
            {suspended.map((item) => (
              <ItemRow
                key={item.id}
                tags={tags}
                suspended
                item={{
                  id: item.id,
                  title: item.title,
                  tag: item.tag,
                  due: item.review_states?.due ?? new Date().toISOString(),
                  reviewCount: reviewCountOf(item),
                }}
              />
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}
