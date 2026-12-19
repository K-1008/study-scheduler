"use client";

import { useState } from "react";
import { suspendTag, resumeTag } from "@/app/items/actions";
import { useConfirm } from "@/app/ConfirmDialog";

/**
 * 科目まるごとを停止・再開するボタン。
 *
 * 一度に多くの項目が動くので、件数を示して確認を取る。
 * 実行後はサーバー側が絞り込みを外して / に戻す。
 */
export function TagBulkButton({
  tag,
  count,
  action,
}: {
  tag: string;
  count: number;
  action: "suspend" | "resume";
}) {
  const [pending, setPending] = useState(false);
  const isSuspend = action === "suspend";
  const [confirm, confirmDialog] = useConfirm();

  async function handleClick() {
    const ok = await confirm(
      isSuspend
        ? {
            title: `「${tag}」の ${count}件 を停止しますか?`,
            message: "復習に出なくなりますが、履歴は残りいつでも再開できます。",
            confirmLabel: "停止する",
          }
        : { title: `「${tag}」の ${count}件 を再開しますか?`, confirmLabel: "再開する" },
    );
    if (!ok) return;

    setPending(true);
    try {
      await (isSuspend ? suspendTag(tag) : resumeTag(tag));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {confirmDialog}
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className={`rounded-md border px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${
          isSuspend
            ? "border-shu-300 text-shu-800 hover:bg-shu-50 dark:border-shu-800 dark:text-shu-300 dark:hover:bg-shu-950/40"
            : "border-ink-300 text-ink-700 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-900"
        }`}
      >
        {pending
          ? "処理中…"
          : isSuspend
            ? `この科目をまとめて停止(${count}件)`
            : `「${tag}」をまとめて再開(${count}件)`}
      </button>
    </>
  );
}
