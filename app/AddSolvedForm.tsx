import { todayKey } from "@/lib/date";
import { AddRatingButtons } from "@/app/AddRatingButtons";
import { addSolvedItem, createItem } from "@/app/items/actions";
import { ExternalMark } from "@/app/ExternalMark";

/**
 * 今日解いた問題を1アクションで登録するフォーム。
 * 評価ボタン自体が送信ボタンを兼ねている。
 * タイトルを複数行にすると、1行1問としてまとめて登録する。
 */
export function AddSolvedForm({
  tags,
  links = {},
  autoFocus = false,
}: {
  tags: string[];
  /** 科目ごとの演習サイト(設定で入れたもの)。ある科目だけボタンを並べる */
  links?: Record<string, string>;
  autoFocus?: boolean;
}) {
  const today = todayKey();

  return (
    <form
      action={addSolvedItem}
      className="mb-6 rounded-lg border border-ink-200 bg-white p-4 dark:border-ink-800 dark:bg-ink-950"
    >
      <h2 className="mb-3 font-hand text-base text-ink-900 dark:text-ink-50">
        今日解いた問題を追加
      </h2>

      {/* サイトで解く → 戻ってそのまま下に登録、の流れにするため登録欄の上に置く */}
      {Object.keys(links).length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-500 dark:text-ink-400">演習サイト</span>
          {Object.entries(links).map(([t, url]) => (
            <a
              key={t}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1 rounded-full border border-ink-300 px-3.5 text-xs text-ink-700 hover:bg-ink-100 sm:min-h-9 dark:border-ink-700 dark:text-ink-200 dark:hover:bg-ink-800"
            >
              {t}
              <ExternalMark />
            </a>
          ))}
        </div>
      )}

      <div className="mb-3 flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <label htmlFor="new-title" className="sr-only">
            タイトル
          </label>
          {/* 1行1問。改行で区切ると、同じ科目・評価でまとめて登録できる */}
          <textarea
            id="new-title"
            name="title"
            required
            rows={1}
            autoFocus={autoFocus}
            placeholder="例: 積分の応用問題 第3章"
            aria-describedby="new-title-hint"
            className="block max-h-48 min-h-[2.375rem] w-full resize-none rounded-md border border-ink-300 px-3 py-2 text-sm [field-sizing:content] dark:border-ink-700 dark:bg-ink-900"
          />
          <p id="new-title-hint" className="mt-1 text-xs text-ink-400">
            改行で区切ると、まとめて登録できます(最大30問)
          </p>
        </div>
        <div className="sm:w-36">
          <label htmlFor="new-tag" className="sr-only">
            科目
          </label>
          <input
            id="new-tag"
            name="tag"
            list="tag-suggestions"
            placeholder="科目(任意)"
            className="w-full rounded-md border border-ink-300 px-3 py-2 text-sm dark:border-ink-700 dark:bg-ink-900"
          />
          <datalist id="tag-suggestions">
            {tags.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="mb-3 flex items-center gap-2">
        <label htmlFor="new-solved-on" className="shrink-0 whitespace-nowrap text-xs text-ink-500 dark:text-ink-400">
          解いた日
        </label>
        <input
          id="new-solved-on"
          type="date"
          name="solved_on"
          defaultValue={today}
          max={today}
          className="rounded-md border border-ink-300 px-2 py-1 text-sm dark:border-ink-700 dark:bg-ink-900"
        />
        <span className="text-xs text-ink-400">
          前の日の分をあとから記録するときに変更します
        </span>
      </div>

      <p className="mb-2 text-xs text-ink-500 dark:text-ink-400">
        出来はどうでしたか?(選ぶと登録されます)
      </p>
      <AddRatingButtons />

      <details className="mt-3">
        <summary className="cursor-pointer py-2 text-xs text-ink-500 hover:text-ink-700 dark:text-ink-400 dark:hover:text-ink-200">
          まだ解いていない問題を登録する
        </summary>
        <p className="mt-2 text-xs text-ink-500 dark:text-ink-400">
          評価なしで登録し、今日の復習リストに並べます。
        </p>
        <button
          type="submit"
          formAction={createItem}
          className="mt-2 rounded-md border border-ink-300 px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-900"
        >
          評価なしで登録
        </button>
      </details>
    </form>
  );
}
