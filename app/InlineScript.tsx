"use client";

/**
 * 描画前に動かすインラインスクリプト(Next.js のガイド「preventing-flash-before-hydration」の形)。
 *
 * スクリプトが実際に動くのは最初に受け取る HTML の中だけ。ブラウザ側で React が
 * 描き直すときは type を text/plain にして、「コンポーネントの中に script がある」
 * という開発時の警告を出さないようにする。食い違いは suppressHydrationWarning で許す。
 * layout.tsx はサーバーコンポーネントでブラウザ側か区別できないので、これはクライアント側に置く。
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
