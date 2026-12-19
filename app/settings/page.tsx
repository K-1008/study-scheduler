import { EXAM_BOOST_DAYS, EXAM_BOOST_RETENTION, getUserSettingsRow } from "@/lib/settings";
import { getTrainableItemCount, getTags } from "@/lib/queries";
import { buildScheduler, DEFAULT_SETTINGS } from "@/lib/fsrs";
import { MIN_TRAINABLE_ITEMS } from "@/lib/optimizer";
import { createEmptyCard, Rating } from "ts-fsrs";
import { ThemePicker } from "./ThemePicker";
import { logout } from "@/app/login/actions";
import {
  saveRetention,
  saveTagRetention,
  saveExamDates,
  saveTagLinks,
  runOptimization,
  resetParameters,
  testOptimizer,
} from "./actions";

const CHOICES = [
  { value: 0.85, label: "0.85", note: "復習を減らしたい" },
  { value: 0.9, label: "0.90", note: "標準" },
  { value: 0.95, label: "0.95", note: "取りこぼしを減らしたい" },
];

/**
 * 科目別に選べる値。全体設定より高い値を用意している。
 *
 * 数週間先の試験に向けて詰めたい場合、0.95では効果が小さい。試験まで
 * 23日として復習回数を計算すると 0.90 も 0.95 もどちらも3回で、
 * 差が出るのは 0.97(4回)以上から。0.99 は7回になるが復習量も跳ね上がる。
 */
const TAG_CHOICES = [
  ...CHOICES,
  { value: 0.97, label: "0.97", note: "試験が近い" },
  { value: 0.99, label: "0.99", note: "直前に詰め込む" },
];

/** その保持率で、新規項目に「解けた」を押し続けた場合の間隔 */
function previewIntervals(retention: number): number[] {
  const scheduler = buildScheduler({ requestRetention: retention, params: null });
  const t0 = new Date("2026-01-01T00:00:00Z");
  let card = createEmptyCard(t0);
  let t = t0;
  const out: number[] = [];
  for (let i = 0; i < 5; i++) {
    const { card: next } = scheduler.next(card, t, Rating.Good);
    out.push(Math.round((next.due.getTime() - t.getTime()) / 86400000));
    card = next;
    t = card.due;
  }
  return out;
}

function Notice({ text, tone }: { text: string; tone: "ok" | "error" }) {
  const cls =
    tone === "ok"
      ? "bg-white text-mark-good ring-1 ring-ink-200 dark:bg-ink-900 dark:ring-ink-700"
      : "bg-shu-50 text-shu-800 dark:bg-shu-950/60 dark:text-shu-200";
  return <p className={`mb-4 rounded-md px-3 py-2 text-sm ${cls}`}>{text}</p>;
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { saved, error } = await searchParams;
  const [row, trainable, tags] = await Promise.all([
    getUserSettingsRow(),
    getTrainableItemCount(),
    getTags(),
  ]);

  const current = row?.request_retention ?? DEFAULT_SETTINGS.requestRetention;
  const tagRetention = row?.tag_retention ?? {};
  const examDates = row?.tag_exam_dates ?? {};
  const tagLinks = row?.tag_links ?? {};
  const ready = trainable >= MIN_TRAINABLE_ITEMS;
  const progress = Math.min(100, Math.round((trainable / MIN_TRAINABLE_ITEMS) * 100));
  const optimized = Boolean(row?.fsrs_params);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <h1 className="mb-6 font-hand text-2xl text-ink-900 dark:text-ink-50">設定</h1>

      {saved && <Notice text={saved} tone="ok" />}
      {error && <Notice text={error} tone="error" />}

      {/* ---------- 目標保持率 ---------- */}
      <section className="mb-8 rounded-lg border border-ink-200 bg-white p-4 dark:border-ink-800 dark:bg-ink-950">
        <h2 className="font-hand text-base text-ink-900 dark:text-ink-50">目標保持率</h2>
        <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
          復習で出てきたとき、どれくらいの確率で思い出せる状態にしておきたいか。
          上げるほど間隔が短くなり復習量が増えます。
        </p>

        <form action={saveRetention} className="mt-4 space-y-3">
          {CHOICES.map((choice) => {
            const intervals = previewIntervals(choice.value);
            const active = Math.abs(current - choice.value) < 0.001;
            return (
              <label
                key={choice.value}
                className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 ${
                  active
                    ? "border-ink-900 bg-ink-50 dark:border-ink-100 dark:bg-ink-900"
                    : "border-ink-200 hover:bg-ink-50 dark:border-ink-800 dark:hover:bg-ink-900"
                }`}
              >
                <input
                  type="radio"
                  name="request_retention"
                  value={choice.value}
                  defaultChecked={active}
                  className="mt-1"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="text-sm font-medium text-ink-900 dark:text-ink-50">
                      {choice.label}
                    </span>
                    <span className="text-xs text-ink-500 dark:text-ink-400">{choice.note}</span>
                    <span className="text-xs text-ink-400">
                      忘れる想定 約{Math.round((1 - choice.value) * 100)}%
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-ink-500 dark:text-ink-400">
                    「解けた」を続けた場合の間隔: {intervals.join(" → ")} 日
                  </span>
                </span>
              </label>
            );
          })}

          <button
            type="submit"
            className="rounded-md bg-ink-900 px-4 py-2 text-sm font-medium text-white hover:bg-ink-700 dark:bg-ink-50 dark:text-ink-900 dark:hover:bg-ink-300"
          >
            保存
          </button>
        </form>

        <p className="mt-3 text-xs text-ink-500 dark:text-ink-400">
          変更は次回以降の復習から適用されます。既に決まっている次回復習日は変わりません。
        </p>
      </section>

      {/* ---------- 科目ごとの保持率 ---------- */}
      {tags.length > 0 && (
        <section className="mb-8 rounded-lg border border-ink-200 bg-white p-4 dark:border-ink-800 dark:bg-ink-950">
          <h2 className="font-hand text-base text-ink-900 dark:text-ink-50">
            科目ごとの目標保持率
          </h2>
          <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
            試験が近い科目だけ高くすると、その科目の復習間隔が短くなり優先的に出題されます。
            設定しない科目は上の全体設定に従います。
          </p>
          <p className="mt-2 rounded-md bg-ink-50 px-3 py-2 text-xs text-ink-600 dark:bg-ink-900 dark:text-ink-300">
            <span className="font-medium">数週間先の試験に向けて詰めるなら 0.97 以上。</span>
            試験まで23日として復習が回る回数を計算すると、0.90 と 0.95 はどちらも3回で差が出ません。
            0.97 で4回、0.99 で7回になります。下の「試験日」を入れておけば、試験の
            {EXAM_BOOST_DAYS}日前から自動で 0.97 以上になります。試験が終わったら科目ごと停止してください。
          </p>

          <form action={saveTagRetention} className="mt-4">
            <ul className="divide-y divide-ink-100 dark:divide-ink-900">
              {tags.map((t) => (
                <li key={t} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm text-ink-800 dark:text-ink-200">
                    {t}
                  </span>
                  <select
                    name={`tag:${t}`}
                    defaultValue={String(tagRetention[t] ?? "")}
                    aria-label={`${t} の目標保持率`}
                    className="shrink-0 rounded-md border border-ink-300 px-2 py-1 text-sm dark:border-ink-700 dark:bg-ink-900"
                  >
                    <option value="">全体設定に従う({current})</option>
                    {TAG_CHOICES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}({c.note})
                      </option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>

            <button
              type="submit"
              className="mt-3 rounded-md bg-ink-900 px-4 py-2 text-sm font-medium text-white hover:bg-ink-700 dark:bg-ink-50 dark:text-ink-900 dark:hover:bg-ink-300"
            >
              保存
            </button>
          </form>
        </section>
      )}

      {/* ---------- 試験日 ---------- */}
      {tags.length > 0 && (
        <section className="mb-8 rounded-lg border border-ink-200 bg-white p-4 dark:border-ink-800 dark:bg-ink-950">
          <h2 className="font-hand text-base text-ink-900 dark:text-ink-50">試験日</h2>
          <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
            試験日を入れた科目は、{EXAM_BOOST_DAYS}日前から目標保持率を自動で{" "}
            {EXAM_BOOST_RETENTION} 以上に上げ、次回の復習が試験日を越えるときは前日に寄せます。
            どの問題も試験の前日までに一度は見直せます。
          </p>

          <form action={saveExamDates} className="mt-4">
            <ul className="divide-y divide-ink-100 dark:divide-ink-900">
              {tags.map((t) => (
                <li key={t} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm text-ink-800 dark:text-ink-200">
                    {t}
                  </span>
                  <input
                    type="date"
                    name={`exam:${t}`}
                    defaultValue={examDates[t] ?? ""}
                    aria-label={`${t} の試験日`}
                    className="shrink-0 rounded-md border border-ink-300 px-2 py-1 text-sm dark:border-ink-700 dark:bg-ink-900"
                  />
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-ink-400">空にすると試験日なしに戻ります。</p>

            <button
              type="submit"
              className="mt-3 rounded-md bg-ink-900 px-4 py-2 text-sm font-medium text-white hover:bg-ink-700 dark:bg-ink-50 dark:text-ink-900 dark:hover:bg-ink-300"
            >
              保存
            </button>
          </form>
        </section>
      )}

      {/* ---------- 演習サイト ---------- */}
      {tags.length > 0 && (
        <section className="mb-8 rounded-lg border border-ink-200 bg-white p-4 dark:border-ink-800 dark:bg-ink-950">
          <h2 className="font-hand text-base text-ink-900 dark:text-ink-50">演習サイト</h2>
          <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
            いつも同じサイトで問題を解く科目は、URLを入れておくとホームから開けます。
            登録欄の上にボタンが並び、復習カードの科目名を押しても開きます。
          </p>

          <form action={saveTagLinks} className="mt-4">
            <ul className="divide-y divide-ink-100 dark:divide-ink-900">
              {tags.map((t) => (
                <li key={t} className="flex items-center gap-3 py-2">
                  <span className="w-24 shrink-0 truncate text-sm text-ink-800 dark:text-ink-200">
                    {t}
                  </span>
                  <input
                    type="url"
                    name={`link:${t}`}
                    defaultValue={tagLinks[t] ?? ""}
                    placeholder="https://"
                    aria-label={`${t} の演習サイトのURL`}
                    className="min-w-0 flex-1 rounded-md border border-ink-300 px-2 py-1 text-sm dark:border-ink-700 dark:bg-ink-900"
                  />
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-ink-400">空にするとボタンは出なくなります。</p>

            <button
              type="submit"
              className="mt-3 rounded-md bg-ink-900 px-4 py-2 text-sm font-medium text-white hover:bg-ink-700 dark:bg-ink-50 dark:text-ink-900 dark:hover:bg-ink-300"
            >
              保存
            </button>
          </form>
        </section>
      )}

      {/* ---------- 個人最適化 ---------- */}
      <section className="rounded-lg border border-ink-200 bg-white p-4 dark:border-ink-800 dark:bg-ink-950">
        <h2 className="font-hand text-base text-ink-900 dark:text-ink-50">
          パラメータの個人最適化
        </h2>
        <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
          FSRSの21個のパラメータを、あなたの復習履歴に合わせて調整します。
          大規模な公開データで学習した既定値を出発点に、そこから離れすぎないよう
          制約をかけながら微調整するので、データが少ないうちは既定値のままに近く、
          増えるほど自分向きに寄っていきます。
        </p>

        <div className="mt-4">
          <div className="mb-1 flex items-baseline justify-between text-xs">
            <span className="text-ink-600 dark:text-ink-300">
              学習に使えるデータ {trainable} / {MIN_TRAINABLE_ITEMS} 件
            </span>
            <span className="text-ink-400">{progress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
            <div
              className="h-full rounded-full bg-ink-900 dark:bg-ink-100"
              style={{ width: `${Math.max(progress, 1)}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-ink-400">
            同じ項目を2回以上、1日以上あけて復習すると増えます
          </p>
        </div>

        {row?.optimized_at && (
          <p className="mt-3 text-xs text-ink-600 dark:text-ink-300">
            最終実行: {new Date(row.optimized_at).toLocaleString("ja-JP")}
            {row.optimized_review_count != null && `(${row.optimized_review_count}件で学習)`}
            <br />
            現在 {optimized ? "個人最適化したパラメータ" : "既定のパラメータ"} を使用中
          </p>
        )}

        <p className="mt-3 rounded-md bg-shu-50 px-3 py-2 text-xs text-shu-900 dark:bg-shu-950/40 dark:text-shu-200">
          {ready
            ? "実行できます。データが増えたら再実行すると精度が上がります(月1回程度が目安)。"
            : `あと ${MIN_TRAINABLE_ITEMS - trainable} 件で実行できます。これを下回るとライブラリ側が学習を省略し、既定値がそのまま返るためです。`}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <form action={runOptimization}>
            <button
              type="submit"
              disabled={!ready}
              className="rounded-md bg-ink-900 px-4 py-2 text-sm font-medium text-white hover:bg-ink-700 disabled:cursor-not-allowed disabled:bg-ink-200 disabled:text-ink-400 dark:bg-ink-50 dark:text-ink-900 dark:hover:bg-ink-300 dark:disabled:bg-ink-800 dark:disabled:text-ink-600"
            >
              最適化を実行
            </button>
          </form>
          {optimized && (
            <form action={resetParameters}>
              <button
                type="submit"
                className="rounded-md border border-ink-300 px-4 py-2 text-sm font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-900"
              >
                既定値に戻す
              </button>
            </form>
          )}
        </div>

        <form action={testOptimizer} className="mt-4 border-t border-ink-100 pt-3 dark:border-ink-900">
          <button
            type="submit"
            className="text-xs text-ink-500 underline hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100"
          >
            この環境で最適化が動くか確認する
          </button>
          <p className="mt-1 text-xs text-ink-400">
            合成データで実行経路だけを試します。あなたのデータも設定も変わりません。
          </p>
        </form>
      </section>

      {/* ---------- 表示 ---------- */}
      <section className="mt-8 rounded-lg border border-ink-200 bg-white p-4 dark:border-ink-800 dark:bg-ink-950">
        <h2 className="font-hand text-base text-ink-900 dark:text-ink-50">画面の明るさ</h2>
        <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
          この端末だけの設定です。押すとすぐに切り替わります。
        </p>
        <ThemePicker />
      </section>

      {/* ---------- アカウント ---------- */}
      {/* 上のメニューにあると押し間違えやすいので、ここに置く */}
      <form action={logout} className="mt-8 text-center">
        <button
          type="submit"
          className="rounded-md border border-ink-300 px-5 py-2.5 text-sm text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-900"
        >
          ログアウト
        </button>
      </form>
    </main>
  );
}
