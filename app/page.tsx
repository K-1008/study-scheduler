import {
  getActiveItems,
  getDueBuckets,
  getTags,
  getSuspendedItems,
  getTodayDoneCount,
} from "@/lib/queries";
import { TagBulkButton } from "@/app/TagBulkButton";
import { TagFilter } from "@/app/TagFilter";
import { AddSolvedForm } from "@/app/AddSolvedForm";
import { ItemRow } from "@/app/ItemRow";
import { ReviewCard } from "@/app/ReviewCard";
import { siteLinks } from "@/lib/links";
import { reviewCountOf } from "@/lib/types";
import { describeOverdue } from "@/lib/ratings";
import {
  EXAM_BOOST_DAYS,
  getUserSettingsRow,
  mergeSubjects,
  settingsForTag,
  upcomingExamDay,
} from "@/lib/settings";
import { retrievabilityNow } from "@/lib/fsrs";
import { dayKeyDiff, formatDayKeyShort, todayKey } from "@/lib/date";
import { getRecentUndoable } from "@/lib/undo";
import { UndoBanner } from "@/app/UndoBanner";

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

/**
 * 今日の進み具合。済んだ数と残りの数を、帯の長さでも示す。
 * 残りは期限切れと今日の分の合計(押し直しで今日にまた出てきた問題も残りに入る)。
 */
function Progress({ done, left }: { done: number; left: number }) {
  const total = done + left;
  if (total === 0) return null;
  const ratio = Math.round((done / total) * 100);
  return (
    <div className="mb-6" role="group" aria-label="今日の進み具合">
      <div className="mb-1.5 flex items-baseline justify-between text-xs text-ink-600 dark:text-ink-300">
        <span>
          {left === 0 ? (
            <span className="font-medium text-mark-good">今日の分はすべて終わりました</span>
          ) : (
            <>
              今日の残り
              <span className="mx-1 font-hand text-xl leading-none tabular-nums text-ink-900 dark:text-ink-50">
                {left}
              </span>
              件
            </>
          )}
        </span>
        <span className="tabular-nums">
          済み {done} / {total} 件
        </span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
      >
        <div
          className="h-full rounded-full bg-mark-good transition-[width] duration-300"
          style={{ width: `${ratio}%` }}
        />
      </div>
    </div>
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
  searchParams: Promise<{ tag?: string; added?: string; error?: string; undo?: string; add?: string }>;
}) {
  const { tag, added, error, undo: undoParam, add } = await searchParams;
  const [due, allItems, tags, suspended, settingsRow, recent, doneToday] = await Promise.all([
    getDueBuckets(tag),
    getActiveItems(),
    getTags(),
    getSuspendedItems(),
    getUserSettingsRow(),
    getRecentUndoable(undoParam),
    getTodayDoneCount(tag),
  ]);

  const now = new Date();
  const links = siteLinks(settingsRow?.tag_links);
  // 入力欄の候補には、設定画面で追加しただけの科目も出す(絞り込みは問題のある科目だけ)
  const subjects = mergeSubjects(tags, settingsRow);

  // 期限切れは「いま思い出せる確率」が低い順に並べる。期日の古さだけでなく、
  // 覚えの強さ(安定性)も効くので、忘れていそうなものから手を付けられる
  const recall = new Map(
    due.overdue.map((item) => [
      item.id,
      retrievabilityNow(item.review_states!, now, settingsForTag(settingsRow, item.tag)),
    ]),
  );
  const overdue = [...due.overdue].sort((a, b) => recall.get(a.id)! - recall.get(b.id)!);
  const overduePreview = overdue.slice(0, OVERDUE_PREVIEW);
  const overdueRest = overdue.slice(OVERDUE_PREVIEW);

  // 近い試験日。試験日を設定した科目のうち、まだ来ていないもの
  const today = todayKey();
  const exams = Object.keys(settingsRow?.tag_exam_dates ?? {})
    .map((t) => ({ tag: t, day: upcomingExamDay(settingsRow, t, today) }))
    .filter((e): e is { tag: string; day: string } => e.day !== null)
    .filter((e) => !tag || e.tag === tag)
    .map((e) => ({ ...e, days: dayKeyDiff(today, e.day) }))
    .sort((a, b) => a.days - b.days);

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
      {recent && <UndoBanner undo={recent} back="/" />}

      {exams.length > 0 && (
        <ul className="mb-4 flex flex-wrap gap-2">
          {exams.map((e) => (
            <li
              key={e.tag}
              className="rounded-md bg-white px-3 py-1.5 text-xs text-ink-700 ring-1 ring-ink-200 dark:bg-ink-900 dark:text-ink-300 dark:ring-ink-700"
              title={
                e.days <= EXAM_BOOST_DAYS
                  ? "試験が近いので、復習を多めにし、前日までに必ず1回復習が来るようにしています"
                  : undefined
              }
            >
              <span className="font-semibold">{e.tag}</span> の試験(
              {formatDayKeyShort(e.day)})まで
              <span className="mx-0.5 font-hand text-base tabular-nums text-shu-700 dark:text-shu-300">
                {e.days === 0 ? "今日" : `あと${e.days}日`}
              </span>
              {e.days > 0 && e.days <= EXAM_BOOST_DAYS && (
                <span className="ml-1 text-ink-500 dark:text-ink-400">・復習多め</span>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* ?add=1 はスケジュールアプリの「解いた問題を登録」から来たとき。入力欄にすぐ書けるようにする */}
      <AddSolvedForm tags={subjects} links={links} autoFocus={add === "1"} />

      <TagFilter tags={tags} active={tag} basePath="/" />

      <Progress done={doneToday} left={due.overdue.length + due.today.length} />

      {/* ---------- 期限切れ ---------- */}
      {due.overdue.length > 0 && (
        <section className="mb-8">
          <SectionHeading
            title="期限切れ"
            count={due.overdue.length}
            tone="shu"
            note="忘れていそうな順"
          />

          <ul className="space-y-3">
            {overduePreview.map((item) => (
              <ReviewCard
                key={item.id}
                item={item}
                overdue
                overdueLabel={describeOverdue(new Date(item.review_states!.due))}
                siteUrl={item.tag ? links[item.tag] : undefined}
              />
            ))}
          </ul>

          {overdueRest.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer py-2 text-xs text-shu-800 hover:underline dark:text-shu-300">
                さらに {overdueRest.length} 件を表示
              </summary>
              <ul className="mt-3 space-y-3">
                {overdueRest.map((item) => (
                  <ReviewCard
                    key={item.id}
                    item={item}
                        overdue
                    overdueLabel={describeOverdue(new Date(item.review_states!.due))}
                    siteUrl={item.tag ? links[item.tag] : undefined}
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
              <ReviewCard key={item.id} item={item} siteUrl={item.tag ? links[item.tag] : undefined} />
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
                tags={subjects}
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
                tags={subjects}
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
