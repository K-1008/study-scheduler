"use client";

import { useState } from "react";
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

export function ReviewButtons({
  itemId,
  previews,
}: {
  itemId: string;
  /** 評価 1〜4 → 次回の目安(「3日後」)。サーバーで試算したもの */
  previews?: Record<number, string>;
}) {
  const [pending, setPending] = useState<Grade | null>(null);
  const [done, setDone] = useState<{ grade: Grade; next: string } | null>(null);
  const router = useRouter();

  async function handleClick(grade: Grade) {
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
    <div className="needs-fresh grid grid-cols-4 gap-2">
      {RATING_OPTIONS.map((opt) => {
        const isClicked = pending === opt.grade;
        return (
          <button
            key={opt.grade}
            type="button"
            disabled={pending !== null}
            title={opt.hint}
            aria-label={opt.label}
            onClick={() => handleClick(opt.grade)}
            className={`${RATING_BUTTON_BASE} ${
              isClicked
                ? `${opt.fillClassName} scale-95`
                : `${RATING_BUTTON_IDLE} ${pending !== null ? "opacity-40" : ""}`
            }`}
          >
            <RatingFace opt={opt} active={isClicked} next={previews?.[opt.grade]} />
          </button>
        );
      })}
    </div>
  );
}
