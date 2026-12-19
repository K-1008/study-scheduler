"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * ブラウザの confirm() の代わりの確認ダイアログ。
 * confirm() は見た目をアプリに合わせられず、スマホでは画面の上に小さく出て読みにくいため。
 *
 *   const [confirm, dialog] = useConfirm();
 *   if (!(await confirm({ title: "削除しますか?", confirmLabel: "削除する", danger: true }))) return;
 *   ...
 *   return <>{...}{dialog}</>;
 */
export interface ConfirmOptions {
  title: string;
  /** 補足。改行はそのまま表示する */
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** 消すなど取り返しのつかない操作。実行ボタンを朱にする */
  danger?: boolean;
}

export function useConfirm(): [(opts: ConfirmOptions) => Promise<boolean>, ReactNode] {
  const [request, setRequest] = useState<{ opts: ConfirmOptions; resolve: (ok: boolean) => void } | null>(null);

  const confirm = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setRequest({ opts, resolve })),
    [],
  );

  const dialog = request ? (
    <ConfirmDialog
      {...request.opts}
      onClose={(ok) => {
        request.resolve(ok);
        setRequest(null);
      }}
    />
  ) : null;

  return [confirm, dialog];
}

function ConfirmDialog({
  title,
  message,
  confirmLabel = "OK",
  cancelLabel = "やめる",
  danger = false,
  onClose,
}: ConfirmOptions & { onClose: (ok: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  // showModal で開くと、背景を操作できなくなり、Esc で閉じられ、フォーカスも中に閉じ込められる
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose(false);
      }}
      // 外側(暗い所)を押したらやめる。中身は内側の div が受けるので、ここに来るのは外側だけ
      onClick={(e) => e.target === ref.current && onClose(false)}
      // 開いている画面が持つ Esc の処理(閉じるなど)まで動かないようにする
      onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-lg border border-ink-200 bg-white p-0 text-ink-900 shadow-xl backdrop:bg-ink-950/40 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-50 dark:backdrop:bg-black/60"
    >
      <div className="p-5">
        <p id="confirm-title" className="font-bold">
          {title}
        </p>
        {message && (
          <p className="mt-2 whitespace-pre-line text-sm text-ink-600 dark:text-ink-300">{message}</p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          {/* 誤って実行しないよう、最初は「やめる」にフォーカスを置く */}
          <button
            type="button"
            autoFocus
            onClick={() => onClose(false)}
            className="min-h-11 rounded-md border border-ink-300 px-4 text-sm text-ink-700 hover:bg-ink-50 sm:min-h-9 dark:border-ink-600 dark:text-ink-200 dark:hover:bg-ink-800"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => onClose(true)}
            className={`min-h-11 rounded-md px-4 text-sm font-medium text-white sm:min-h-9 ${
              danger
                ? "bg-shu-600 hover:bg-shu-700"
                : "bg-ink-900 hover:bg-ink-700 dark:bg-ink-50 dark:text-ink-900 dark:hover:bg-ink-300"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
