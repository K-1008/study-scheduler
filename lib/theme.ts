/**
 * 画面の明るさ(ライト/ダーク)の切り替え。
 *
 * 選んだ値は端末の localStorage に "theme" として残す("system" | "light" | "dark")。
 * 実際に使う色は html の data-theme(light/dark のどちらか)で決まり、
 * globals.css の Tailwind の dark: もこれを見る。
 *
 * data-theme はサーバーでは決められない(選んだ値は端末にしか無い)ので、
 * layout.tsx の <head> に置く THEME_SCRIPT が、画面を描く前に付ける。
 * こうすると、一瞬ライトで表示されてからダークに変わる「ちらつき」が出ない。
 */

export type ThemeChoice = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "theme";

/** 上の時計の帯の色(globals.css の --paper) */
export const THEME_COLORS = { light: "#eef1ee", dark: "#141d19" } as const;

/**
 * 画面を描く前に実行するスクリプト。window.__applyTheme を用意して、
 *   - 今の選択から data-theme と時計の帯の色を決める
 *     (帯の色は head の先頭に置いた専用の theme-color で指定する。ブラウザは
 *      先に書かれたものを使うので、layout.tsx の端末設定どおりの色より優先される。
 *      画面の移動で head が書き換わっても、先頭に戻す)
 *   - 「端末に合わせる」のときは、端末の設定が変わったら追従する
 * 設定画面(ThemePicker)も、選び直したらこの __applyTheme を呼ぶ。
 */
export const THEME_SCRIPT = `(function(){
var d=document.documentElement,m=window.matchMedia("(prefers-color-scheme: dark)");
function choice(){try{return localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})||"system"}catch(e){return "system"}}
function apply(){
var c=choice(),t=c==="light"||c==="dark"?c:(m.matches?"dark":"light");
d.setAttribute("data-theme",t);d.style.colorScheme=t;
var col=t==="dark"?${JSON.stringify(THEME_COLORS.dark)}:${JSON.stringify(THEME_COLORS.light)};
meta.content=col;pin();
}
var meta=document.createElement("meta");meta.id="theme-color-choice";meta.name="theme-color";
function pin(){var h=document.head;if(h&&h.firstChild!==meta)h.insertBefore(meta,h.firstChild);}
window.__applyTheme=apply;apply();
m.addEventListener("change",apply);
new MutationObserver(pin).observe(document.head,{childList:true});
})()`;

declare global {
  interface Window {
    __applyTheme?: () => void;
  }
}

export function readThemeChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function saveThemeChoice(choice: ThemeChoice) {
  try {
    if (choice === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // 保存できない環境(プライベートブラウズなど)でも、今の画面だけは切り替える
    document.documentElement.setAttribute(
      "data-theme",
      choice === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : choice,
    );
    return;
  }
  window.__applyTheme?.();
}
