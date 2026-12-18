"use client";

import { useSyncExternalStore } from "react";
import { readThemeChoice, saveThemeChoice, type ThemeChoice } from "@/lib/theme";

const OPTIONS: { value: ThemeChoice; label: string; note: string }[] = [
  { value: "system", label: "自動", note: "端末に合わせる" },
  { value: "light", label: "ライト", note: "罫線ノート" },
  { value: "dark", label: "ダーク", note: "黒板" },
];

// 選択は端末の localStorage にあるので、外部の値として読む。
// 同じタブでの変更は storage イベントが来ないため、ここで知らせる
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

export function ThemePicker() {
  // サーバーでは選択が分からないので null(どれも選んでいない表示)にする
  const current = useSyncExternalStore(subscribe, readThemeChoice, () => null);

  function choose(value: ThemeChoice) {
    saveThemeChoice(value);
    listeners.forEach((fn) => fn());
  }

  return (
    <div role="radiogroup" aria-label="画面の明るさ" className="mt-3 grid grid-cols-3 gap-2">
      {OPTIONS.map((o) => {
        const active = current === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => choose(o.value)}
            className={`rounded-md border px-2 py-2 text-center text-sm transition-colors ${
              active
                ? "border-ink-800 bg-ink-800 text-white dark:border-ink-100 dark:bg-ink-100 dark:text-ink-950"
                : "border-ink-200 text-ink-700 hover:border-ink-400 dark:border-ink-700 dark:text-ink-200 dark:hover:border-ink-500"
            }`}
          >
            <span className="block font-medium">{o.label}</span>
            <span
              className={`block text-[11px] ${active ? "opacity-80" : "text-ink-500 dark:text-ink-400"}`}
            >
              {o.note}
            </span>
          </button>
        );
      })}
    </div>
  );
}
