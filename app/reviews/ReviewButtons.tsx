"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Grade } from "ts-fsrs";
import {
  RATING_OPTIONS,
  RATING_BUTTON_BASE,
  RATING_BUTTON_IDLE,
  RATING_MARK_TEXT,
  describeInterval,
  ratingOption,
} from "@/lib/ratings";
import { RatingFace } from "@/app/RatingFace";
import { submitReview } from "./actions";

export function ReviewButtons({ itemId }: { itemId: string }) {
  const [pending, setPending] = useState<Grade | null>(null);
  const [done, setDone] = useState<{ grade: Grade; next: string } | null>(null);
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const clickRef = useRef<(grade: Grade) => void>(() => {});
  useEffect(() => {
    clickRef.current = handleClick;
  });

  // PC: 1〜4 のキーで、画面でいちばん上に出ている復習に評価を付ける
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.defaultPrevented || e.repeat) return;
      const grade = Number(e.key);
      if (!(grade >= 1 && grade <= 4) || !RATING_OPTIONS.some((o) => o.grade === grade)) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || t.closest("input, textarea, select, [role=listbox]"))) return;
      if (document.querySelector('[aria-modal="true"], dialog[open]')) return;
      // いちばん上の、まだ評価していないカードだけが受け取る
      if (!rootRef.current || document.querySelector("[data-review-buttons]") !== rootRef.current) return;
      e.preventDefault();
      clickRef.current(grade as Grade);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function handleClick(grade: Grade) {
    if (pending !== null) return;
    setPending(grade);
    try {
      const result = await submitReview(itemId, grade);
      setDone({ grade, next: describeInterval(new Date(result.nextDue)) });
      router.refresh();
    } finally {
      setPending(null);
    }
  }

  if (done) {
    const opt = ratingOption(done.grade)!;
    return (
      <p className="flex items-center gap-3 rounded-md bg-ink-50 px-3 py-2 text-sm text-ink-600 dark:bg-ink-900 dark:text-ink-300">
        <span aria-hidden className={`${RATING_MARK_TEXT} ${opt.markClassName}`}>
          {opt.mark}
        </span>
        <span>
          「{opt.label}」で記録しました。次回は{done.next}です。
        </span>
      </p>
    );
  }

  return (
    <div ref={rootRef} data-review-buttons className="needs-fresh grid grid-cols-4 gap-2">
      {RATING_OPTIONS.map((opt) => {
        const isClicked = pending === opt.grade;
        return (
          <button
            key={opt.grade}
            type="button"
            disabled={pending !== null}
            title={`${opt.hint}(キー ${opt.grade})`}
            aria-label={opt.label}
            onClick={() => handleClick(opt.grade)}
            className={`relative ${RATING_BUTTON_BASE} ${
              isClicked
                ? `${opt.fillClassName} scale-95`
                : `${RATING_BUTTON_IDLE} ${pending !== null ? "opacity-40" : ""}`
            }`}
          >
            <RatingFace opt={opt} active={isClicked} />
            {/* PCだけ、押すキーを隅に薄く出す */}
            <span aria-hidden className="absolute right-1.5 top-1 hidden font-mono text-[10px] text-ink-300 md:block dark:text-ink-600">
              {opt.grade}
            </span>
          </button>
        );
      })}
    </div>
  );
}
