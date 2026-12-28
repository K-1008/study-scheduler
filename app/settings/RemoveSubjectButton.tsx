"use client";

import { useState } from "react";
import { useConfirm } from "@/app/ConfirmDialog";
import { removeSubject } from "./actions";

/**
 * 科目を一覧から外すボタン。問題そのものは消さないが、科目名と科目ごとの設定が外れるので確認を取る。
 */
export function RemoveSubjectButton({ subject, count }: { subject: string; count: number }) {
  const [pending, setPending] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  async function handleClick() {
    const ok = await confirm({
      title: `「${subject}」を一覧から外しますか?`,
      message:
        (count > 0 ? `${count}件の問題から科目名が外れます(問題と復習の記録は残ります)。\n` : "") +
        "この科目の目標保持率・試験日・演習サイトの設定も消えます。",
      confirmLabel: "外す",
      danger: true,
    });
    if (!ok) return;
    setPending(true);
    try {
      await removeSubject(subject);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="shrink-0 rounded-md px-2 py-1 text-xs text-shu-700 hover:bg-shu-50 disabled:opacity-40 dark:text-shu-300 dark:hover:bg-shu-950/40"
      >
        外す
      </button>
      {confirmDialog}
    </>
  );
}
