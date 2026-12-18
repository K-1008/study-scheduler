"use client";

import { useState } from "react";

export interface CurveSeries {
  label: string;
  values: number[];
  daysToTarget: number;
}

const HEIGHT = 192; // 描画領域の高さ(px)。端のラベルの重なりを避ける計算に使う
const LABEL_GAP = 14; // 端のラベル同士の最小間隔(px)

const pct = (r: number) => `${Math.round(r * 100)}%`;

/** 端のラベルの縦位置(px)を、上から順に最小間隔ぶん離して重ならないようにする */
function spreadLabels(ys: number[]): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < order.length; k++) {
    order[k].y = Math.max(order[k].y, order[k - 1].y + LABEL_GAP);
  }
  const out = new Array<number>(ys.length);
  for (const o of order) out[o.i] = o.y;
  return out;
}

/**
 * 忘却曲線(初めて解いた後)。
 *
 * 線は SVG で描き、縦横比を画面幅に合わせて伸ばす(vector-effect で線の太さは保つ)。
 * 文字は HTML で重ねる。SVG ごと伸縮させると、スマホで文字が潰れるため。
 * 色は評価の分布グラフと同じ順序ランプ(--ord-1〜4、解けない→余裕)。
 * 指を置く(マウスを乗せる)と、その日の値をグラフの下に出す。←→キーでも動かせる。
 */
export function ForgettingCurveChart({
  days,
  series,
  standard,
  target,
}: {
  days: number[];
  series: CurveSeries[];
  /** 標準パラメータの「解けた」。個人最適化していないときは null */
  standard: CurveSeries | null;
  /** 目標保持率(0〜1) */
  target: number;
}) {
  const [hover, setHover] = useState<number | null>(null);

  const maxDay = days[days.length - 1];
  const all = [...series, ...(standard ? [standard] : [])].flatMap((s) => s.values);
  // 縦軸の下端は値に合わせて10%刻みで下げる(上端は常に100%)
  const yMin = Math.min(0.8, Math.floor(Math.min(...all, target) * 10) / 10);
  const x = (d: number) => (d / maxDay) * 100;
  const y = (r: number) => ((1 - r) / (1 - yMin)) * 100;
  const points = (values: number[]) =>
    values.map((v, i) => `${x(days[i]).toFixed(2)},${y(v).toFixed(2)}`).join(" ");

  const endYs = spreadLabels(series.map((s) => (y(s.values[s.values.length - 1]) / 100) * HEIGHT));
  const yTicks = Array.from({ length: Math.round((1 - yMin) * 10) + 1 }, (_, i) => 1 - i / 10).filter(
    (_, i, a) => a.length <= 6 || i % 2 === 0,
  );

  function moveTo(clientX: number, rect: DOMRect) {
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    setHover(Math.round(ratio * (days.length - 1)));
  }

  return (
    <div>
      {/* 凡例: 線の見本 + 評価名 */}
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-600 dark:text-ink-300">
        {series.map((s, i) => (
          <li key={s.label} className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded" style={{ background: `var(--ord-${i + 1})` }} />
            最初に「{s.label}」
          </li>
        ))}
        {standard && (
          <li className="flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dotted border-ink-400" />
            標準の「解けた」
          </li>
        )}
      </ul>

      <div className="flex gap-2">
        {/* 縦軸 */}
        <div
          className="relative w-8 shrink-0 text-right text-[11px] text-ink-500 tabular-nums dark:text-ink-400"
          style={{ height: HEIGHT }}
          aria-hidden
        >
          {yTicks.map((r) => (
            <span key={r} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(r)}%` }}>
              {pct(r)}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div
            className="relative touch-pan-y outline-offset-4"
            style={{ height: HEIGHT }}
            tabIndex={0}
            role="img"
            aria-label="忘却曲線。数値は下の表で読めます。左右キーで日を動かすと値を読み上げます"
            onPointerMove={(e) => moveTo(e.clientX, e.currentTarget.getBoundingClientRect())}
            onPointerDown={(e) => moveTo(e.clientX, e.currentTarget.getBoundingClientRect())}
            onPointerLeave={() => setHover(null)}
            onBlur={() => setHover(null)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
              e.preventDefault();
              const step = e.key === "ArrowRight" ? 2 : -2; // 1日ずつ
              setHover((h) => Math.min(days.length - 1, Math.max(0, (h ?? 0) + step)));
            }}
          >
            {/* 目盛りの横線 */}
            {yTicks.map((r) => (
              <div
                key={r}
                className="absolute inset-x-0 h-px"
                style={{ top: `${y(r)}%`, background: "var(--grid)" }}
                aria-hidden
              />
            ))}

            <svg
              className="absolute inset-0 h-full w-full overflow-visible"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden
            >
              {/* 目標保持率: ここを下回る頃が最初の復習日 */}
              <line
                x1="0"
                x2="100"
                y1={y(target)}
                y2={y(target)}
                stroke="var(--color-shu-500)"
                strokeWidth="1.5"
                strokeDasharray="5 4"
                vectorEffect="non-scaling-stroke"
              />
              {standard && (
                <polyline
                  points={points(standard.values)}
                  fill="none"
                  stroke="var(--color-ink-400)"
                  strokeWidth="2"
                  strokeDasharray="2 4"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              )}
              {series.map((s, i) => (
                <polyline
                  key={s.label}
                  points={points(s.values)}
                  fill="none"
                  stroke={`var(--ord-${i + 1})`}
                  strokeWidth="2"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {hover !== null && (
                <line
                  x1={x(days[hover])}
                  x2={x(days[hover])}
                  y1="0"
                  y2="100"
                  stroke="var(--color-ink-500)"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>

            <span
              className="absolute left-1 mt-0.5 rounded-sm bg-white/85 px-1 text-[11px] text-shu-700 dark:bg-ink-950/85 dark:text-shu-300"
              style={{ top: `${y(target)}%` }}
              aria-hidden
            >
              目標 {pct(target)}
            </span>

            {/* 線の右端に評価名を直接書く(色だけに頼らない) */}
            {series.map((s, i) => (
              <span
                key={s.label}
                className="absolute left-full ml-1.5 -translate-y-1/2 whitespace-nowrap text-[11px] text-ink-600 dark:text-ink-300"
                style={{ top: endYs[i] }}
                aria-hidden
              >
                {s.label}
              </span>
            ))}

          </div>

          {/* 横軸 */}
          <div className="relative mt-1 h-4 text-[11px] text-ink-500 tabular-nums dark:text-ink-400" aria-hidden>
            {[0, 7, 14, 21, maxDay].map((d) => (
              <span
                key={d}
                className={`absolute whitespace-nowrap ${d === 0 ? "" : d === maxDay ? "-translate-x-full" : "-translate-x-1/2"}`}
                style={{ left: `${x(d)}%` }}
              >
                {`${d}日`}
              </span>
            ))}
          </div>
        </div>

        {/* 右端のラベルの置き場 */}
        <div className="w-12 shrink-0" aria-hidden />
      </div>

      {/* 指を置いた日の値。線を隠さないようグラフの下に出し、高さを固定して画面が揺れないようにする */}
      <div className="mt-3 min-h-[3.25rem] rounded-md bg-ink-50 px-3 py-2 text-xs dark:bg-ink-900" aria-live="polite">
        {hover === null ? (
          <p className="text-ink-500 dark:text-ink-400">グラフに触れると、その日に思い出せる確率が出ます</p>
        ) : (
          <>
            <p className="mb-1 text-ink-500 dark:text-ink-400">{days[hover]}日後に思い出せる確率</p>
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {series.map((s, i) => (
                <li key={s.label} className="flex items-center gap-1.5">
                  <span className="h-0.5 w-3 rounded" style={{ background: `var(--ord-${i + 1})` }} />
                  <strong className="font-bold text-ink-900 tabular-nums dark:text-ink-50">
                    {pct(s.values[hover])}
                  </strong>
                  <span className="text-ink-500 dark:text-ink-400">{s.label}</span>
                </li>
              ))}
              {standard && (
                <li className="flex items-center gap-1.5">
                  <span className="w-3 border-t-2 border-dotted border-ink-400" />
                  <strong className="font-bold text-ink-900 tabular-nums dark:text-ink-50">
                    {pct(standard.values[hover])}
                  </strong>
                  <span className="text-ink-500 dark:text-ink-400">標準</span>
                </li>
              )}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
