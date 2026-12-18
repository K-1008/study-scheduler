import { undoReview } from "@/app/reviews/actions";
import { ratingOption } from "@/lib/ratings";
import type { Undoable } from "@/lib/undo";

/**
 * 「直前の記録」と取り消しボタン。押し間違いにすぐ気づいたとき用。
 * ボタンはサーバーアクションを直接呼ぶフォームなので、クライアントの JS は要らない。
 */
export function UndoBanner({ undo, back }: { undo: Undoable; back: string }) {
  const option = ratingOption(undo.rating);
  const action = undoReview.bind(null, undo.logId, back);
  return (
    <form
      action={action}
      className="mb-4 flex items-center gap-3 rounded-md bg-white px-3 py-2 text-sm ring-1 ring-ink-200 dark:bg-ink-900 dark:ring-ink-700"
    >
      <span className="min-w-0 flex-1 break-words text-ink-700 dark:text-ink-300">
        直前の記録:
        {option && (
          <span className={`mx-1 font-hand font-semibold ${option.markClassName}`}>{option.mark}</span>
        )}
        {option?.label}「{undo.title}」
      </span>
      <button
        type="submit"
        className="shrink-0 rounded-md border border-ink-300 px-2.5 py-1 text-xs font-medium text-ink-700 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-200 dark:hover:bg-ink-800"
      >
        {undo.kind === "add" ? "登録を取り消す" : "取り消す"}
      </button>
    </form>
  );
}
