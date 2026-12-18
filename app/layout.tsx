import type { Metadata, Viewport } from "next";
import { BIZ_UDPGothic, Klee_One } from "next/font/google";
import "./globals.css";
import { Nav } from "@/app/Nav";
import { FreshnessRefresher } from "@/app/FreshnessRefresher";
import { ServiceWorker } from "@/app/ServiceWorker";
import { todayKey } from "@/lib/date";
import { THEME_COLORS, THEME_SCRIPT } from "@/lib/theme";
import { InlineScript } from "@/app/InlineScript";

// 本文: 教材にも使われるUD書体。小さい文字や数字の読み間違いが少ない
const body = BIZ_UDPGothic({
  variable: "--font-body",
  weight: ["400", "700"],
  display: "swap",
  subsets: ["latin"],
  preload: false,
});

// 見出し・採点記号・件数: 教科書体。ペンで書いた答案らしさを出す
const hand = Klee_One({
  variable: "--font-hand-face",
  weight: ["600"],
  display: "swap",
  subsets: ["latin"],
  preload: false,
});

// iPhone のホーム画面から開いたときの起動画面(白い画面の代わり)。public/splash/ に機種の画面サイズごと・ライト/ダーク別に置く
// [CSSの幅, 高さ, 倍率]。画像は app/icon.svg の花丸を罫線ノート(ダークは黒板)の下地に置いたもの
const SPLASH_SIZES: [number, number, number][] = [
  [440, 956, 3], [430, 932, 3], [420, 912, 3], [402, 874, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3],
  [414, 896, 3], [414, 896, 2], [375, 812, 3], [414, 736, 3], [375, 667, 2],
];
const splashMedia = (w: number, h: number, r: number) =>
  `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`;
const startupImage = SPLASH_SIZES.flatMap(([w, h, r]) => [
  ...(["light", "dark"] as const).map((theme) => ({
    url: `/splash/${theme}-${w * r}x${h * r}.png`,
    media: `${splashMedia(w, h, r)} and (prefers-color-scheme: ${theme})`,
  })),
  // ライト/ダークの指定を読まない iOS 向けの予備(ライトの画像)
  { url: `/splash/light-${w * r}x${h * r}.png`, media: splashMedia(w, h, r) },
]);

export const metadata: Metadata = {
  title: "復習スケジュール管理",
  description: "FSRSアルゴリズムによる復習日管理アプリ",
  // ホーム画面に追加したときにブラウザUIを隠して全画面表示する(iOS)
  appleWebApp: { capable: true, title: "復習", statusBarStyle: "default", startupImage },
  // Next.js は新しい名前(mobile-web-app-capable)だけを出すが、iPhone の起動画面は
  // 古い名前(apple-mobile-web-app-capable)が無いと使われないことがあるので、両方出す
  other: { "apple-mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  // 上の時計の帯を画面の下地と同じ色にする(globals.css の --paper)。
  // 実際には THEME_SCRIPT が head の先頭に置く色が優先される。これはスクリプトが動かないときの予備
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // サーバーで描画した時刻。リクエストごとに1回だけ描画するサーバーコンポーネントなので、
  // 再描画で値が揺れる心配はない(FreshnessRefresher が画面の古さを測るのに使う)
  // eslint-disable-next-line react-hooks/purity
  const renderedAt = Date.now();

  return (
    // data-theme は THEME_SCRIPT が描画前に付けるので、サーバーの HTML とずれるのは想定どおり
    <html
      lang="ja"
      className={`${body.variable} ${hand.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* 端末に保存したライト/ダークの選択を、画面を描く前に当てる(lib/theme.ts) */}
        <InlineScript html={THEME_SCRIPT} />
      </head>
      <body className="flex min-h-full flex-col">
        <FreshnessRefresher renderedAt={renderedAt} renderedOn={todayKey()} />
        <Nav />
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
