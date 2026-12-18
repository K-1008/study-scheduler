/**
 * 評価ボタンの採点記号(× △ ○ ◎)。
 * 文字で出すと線が細く見づらいので、太さをそろえた図形で描く。色は currentColor。
 */
export function RatingMark({ grade, className }: { grade: number; className?: string }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 3,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      {grade === 1 && (
        <>
          <line x1="8" y1="8" x2="24" y2="24" {...common} />
          <line x1="24" y1="8" x2="8" y2="24" {...common} />
        </>
      )}
      {grade === 2 && <path d="M16 5 L28 26 H4 Z" {...common} />}
      {grade === 3 && <circle cx="16" cy="16" r="11" {...common} />}
      {grade === 4 && (
        <>
          <circle cx="16" cy="16" r="12" {...common} strokeWidth={2.6} />
          <circle cx="16" cy="16" r="6.5" {...common} strokeWidth={2.6} />
        </>
      )}
    </svg>
  );
}
