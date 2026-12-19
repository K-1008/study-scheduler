"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteItem, updateItem, suspendItem, resumeItem } from "@/app/items/actions";
import { describeInterval } from "@/lib/ratings";
import { toDayKey } from "@/lib/date";
import { TagCombobox } from "@/app/TagCombobox";
import { useConfirm } from "@/app/ConfirmDialog";

export interface ItemRowData {
  id: string;
  title: string;
  tag: string | null;
  due: string;
  reviewCount: number;
}

export function ItemRow({
  item,
  tags,
  suspended = false,
}: {
  item: ItemRowData;
  tags: string[];
  /** 停止中の一覧で使う場合。「停止」の代わりに「再開」を出す */
  suspended?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();

  /** Server Action を実行して一覧を作り直す。実行中は操作を止める */
  async function run(action: () => Promise<unknown>) {
    setPending(true);
    try {
      await action();
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleSave(formData: FormData) {
    await run(async () => {
      await updateItem(item.id, formData);
      setEditing(false);
    });
  }

  async function handleDelete() {
    const ok = await confirm({
      title: `「${item.title}」を削除しますか?`,
      message:
        item.reviewCount > 0
          ? `復習履歴 ${item.reviewCount}件も一緒に消え、元に戻せません。`
          : "元に戻せません。",
      confirmLabel: "削除する",
      danger: true,
    });
    if (!ok) return;
    await run(() => deleteItem(item.id));
  }

  if (editing) {
    return (
      <li className="px-4 py-3">
        <form action={handleSave} className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              name="title"
              defaultValue={item.title}
              required
              aria-label="タイトル"
              className="flex-1 rounded-md border border-ink-300 px-2 py-1.5 text-sm dark:border-ink-700 dark:bg-ink-900"
            />
            <div className="sm:w-36">
              <TagCombobox
                tags={tags}
                defaultValue={item.tag ?? ""}
                placeholder="科目"
                ariaLabel="科目"
                className="px-2 py-1.5"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-ink-500 dark:text-ink-400">
              次回
              <input
                type="date"
                name="due"
                defaultValue={toDayKey(new Date(item.due))}
                className="rounded-md border border-ink-300 px-2 py-1 text-sm dark:border-ink-700 dark:bg-ink-900"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={pending}
                className="rounded-md border border-ink-300 px-3 py-2 text-xs text-ink-600 hover:bg-ink-50 disabled:opacity-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-900"
              >
                キャンセル
              </button>
              <button
                type="submit"
                disabled={pending}
                className="rounded-md bg-ink-900 px-3 py-2 text-xs font-medium text-white hover:bg-ink-700 disabled:opacity-50 dark:bg-ink-50 dark:text-ink-900 dark:hover:bg-ink-300"
              >
                保存
              </button>
            </div>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center justify-between gap-3 px-4 py-2.5">
      {confirmDialog}
      <div className="min-w-0 flex-1">
        <Link
          href={`/items/${item.id}`}
          className="block truncate text-sm text-ink-900 hover:underline dark:text-ink-50"
        >
          {item.title}
        </Link>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          {item.tag && <span className="mr-2">{item.tag}</span>}
          次回 {describeInterval(new Date(item.due))}
        </p>
      </div>

      <div className="-my-2 flex shrink-0 gap-1 text-xs">
        <button
          type="button"
          onClick={() => setEditing(true)}
          disabled={pending}
          className="px-2 py-3 text-ink-500 hover:text-ink-900 disabled:opacity-50 dark:text-ink-400 dark:hover:text-white"
        >
          編集
        </button>
        {/* 停止も再開も取り消せるので確認ダイアログは出さない */}
        {suspended ? (
          <button
            type="button"
            onClick={() => run(() => resumeItem(item.id))}
            disabled={pending}
            title="復習に戻します。次回復習日は停止前のまま"
            className="px-2 py-3 font-medium text-shu-700 hover:text-shu-900 disabled:opacity-50 dark:text-shu-400 dark:hover:text-shu-200"
          >
            再開
          </button>
        ) : (
          <button
            type="button"
            onClick={() => run(() => suspendItem(item.id))}
            disabled={pending}
            title="復習に出なくなります。履歴は残り、いつでも再開できます"
            className="px-2 py-3 text-ink-500 hover:text-shu-700 disabled:opacity-50 dark:text-ink-400 dark:hover:text-shu-400"
          >
            停止
          </button>
        )}
        <button
          type="button"
          onClick={handleDelete}
          disabled={pending}
          className="px-2 py-3 text-ink-400 hover:text-shu-600 disabled:opacity-50 dark:hover:text-shu-300"
        >
          削除
        </button>
      </div>
    </li>
  );
}
