"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toDayKey } from "@/lib/date";

/** 描画からこれ以上たった画面は、表示したあとで取り直す */
const STALE_AFTER_MS = 15_000;

/**
 * 古くなった画面を作り直す。
 *
 * 1. 端末に残した前回の画面(public/sw.js)を先に出したとき
 *    ホーム画面から開いたときの待ち時間を減らすため、前回の画面をすぐ出している。
 *    中身は前回のままなので、出したあとですぐに最新を取り直す。
 * 2. 開いたまま日付が変わったとき
 *    前日の「今日の復習」を見続けないようにする。判定には toDayKey を使うので、
 *    午前4時までは前日として扱われる点もサーバーと揃う。
 *
 * renderedAt・renderedOn はサーバーが描画した時刻と日付。取り直すと新しい値で
 * 描画し直されるので、この effect がもう一度走って古い扱いが解ける。
 *
 * 取り直すまでのあいだは html に data-stale を付け、評価などの操作を止める
 * (globals.css の .needs-fresh)。古い画面のまま押すと、もう済んだ復習を
 * 二重に記録してしまうため。
 */
export function FreshnessRefresher({
  renderedAt,
  renderedOn,
}: {
  renderedAt: number;
  renderedOn: string;
}) {
  const router = useRouter();

  useEffect(() => {
    const root = document.documentElement;

    function refreshIfStale() {
      if (document.visibilityState !== "visible") return;
      const now = new Date();
      if (toDayKey(now) !== renderedOn || now.getTime() - renderedAt > STALE_AFTER_MS) {
        root.dataset.stale = "1";
        router.refresh();
      }
    }

    // この描画は新しい: 操作の停止を解いてから、古いかどうかを確かめる
    delete root.dataset.stale;
    refreshIfStale();

    // 画面に戻ってきたとき(スマホでアプリを再度開いた場合を含む)
    document.addEventListener("visibilitychange", refreshIfStale);
    window.addEventListener("focus", refreshIfStale);
    // 開きっぱなしで日付をまたぐ場合に備えて定期的にも見る
    const timer = setInterval(() => {
      if (toDayKey(new Date()) !== renderedOn) refreshIfStale();
    }, 60_000);

    return () => {
      document.removeEventListener("visibilitychange", refreshIfStale);
      window.removeEventListener("focus", refreshIfStale);
      clearInterval(timer);
    };
  }, [renderedAt, renderedOn, router]);

  return null;
}
