import type { MetadataRoute } from "next";

// ホーム画面に追加したときの名前・アイコン・開き方(PWA)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "復習スケジュール管理",
    short_name: "復習",
    description: "FSRSで次の復習日を自動算出する学習スケジュール管理アプリ",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // 罫線ノートの下地の色(globals.css の --paper と同じ)
    background_color: "#eef1ee",
    theme_color: "#eef1ee",
    lang: "ja",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
