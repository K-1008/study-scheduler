/** 別のタブで外のサイトを開くリンクに付ける「↗」 */
export function ExternalMark({ className = "h-3 w-3" }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 2.5h5v5M9.5 2.5 3 9" />
    </svg>
  );
}
