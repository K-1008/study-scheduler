import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // FSRSオプティマイザはRust製のネイティブモジュール。バンドルせず
  // そのまま require させないと実行時に読み込めない。
  serverExternalPackages: ["@open-spaced-repetition/binding"],
  async headers() {
    return [
      {
        // Service Worker は毎回取り直させる(古いまま残ると直した内容が届かない)
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
