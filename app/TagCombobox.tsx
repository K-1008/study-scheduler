"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * 科目の入力欄。自由に書けて、登録済みの科目から選ぶこともできる。
 *
 * ブラウザの候補リスト(datalist)は見た目を変えられず、ブラウザごとに形も違うので、
 * 一覧をアプリの見た目で出す。値は普通の input として name で送る。
 */
export function TagCombobox({
  tags,
  name = "tag",
  id,
  defaultValue = "",
  placeholder,
  ariaLabel,
  className = "",
}: {
  tags: string[];
  name?: string;
  id?: string;
  defaultValue?: string;
  placeholder?: string;
  ariaLabel?: string;
  /** 入力欄の幅や余白 */
  className?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  // 入力中の文字を含む科目に絞る。登録済みの科目そのものが入っているときは、
  // 別の科目に変えやすいよう全部出す
  const query = value.trim().toLowerCase();
  const exact = tags.some((t) => t.toLowerCase() === query);
  const options = !query || exact ? tags : tags.filter((t) => t.toLowerCase().includes(query));
  const shown = open && options.length > 0;

  // 登録のあとフォームが空に戻るとき、こちらも空に戻す
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;
    const onReset = () => setValue(defaultValue);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [defaultValue]);

  function choose(tag: string) {
    setValue(tag);
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (options.length ? (i + step + options.length) % options.length : -1));
    } else if (e.key === "Enter" && shown && active >= 0) {
      // 一覧で選んでいるときの Enter は、送信ではなく選択にする
      e.preventDefault();
      choose(options[active]);
    } else if (e.key === "Escape" && shown) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        name={name}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label={ariaLabel}
        role="combobox"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        className={`w-full rounded-md border border-ink-300 pr-9 text-sm dark:border-ink-700 dark:bg-ink-900 ${className}`}
      />
      {tags.length > 0 && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="科目の一覧"
          // 押しても入力欄からフォーカスを外さない(外すと一覧が閉じてしまう)
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            // 入力欄に入っていなければ、入る(onFocus)と同時に開く。入っていれば開け閉めする
            const focused = document.activeElement === inputRef.current;
            inputRef.current?.focus();
            setOpen(focused ? !shown : true);
          }}
          className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-ink-400 hover:text-ink-700 dark:hover:text-ink-200"
        >
          <svg viewBox="0 0 12 12" aria-hidden="true" className={`h-3 w-3 transition-transform ${shown ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
          </svg>
        </button>
      )}
      {shown && (
        <ul
          id={listId}
          role="listbox"
          aria-label="科目の候補"
          className="absolute left-0 right-0 z-20 mt-1 max-h-60 overflow-auto rounded-md border border-ink-200 bg-white py-1 shadow-lg dark:border-ink-700 dark:bg-ink-900"
        >
          {options.map((t, i) => {
            const selected = t === value;
            return (
              <li
                key={t}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={selected}
                // mousedown で選ぶ。click だと先に入力欄の blur で一覧が閉じてしまう
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(t);
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 text-sm sm:min-h-9 ${
                  i === active ? "bg-ink-100 dark:bg-ink-800" : ""
                } ${selected ? "font-bold text-ink-900 dark:text-ink-50" : "text-ink-700 dark:text-ink-200"}`}
              >
                <span className="truncate">{t}</span>
                {selected && <CheckMark />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function CheckMark() {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className="h-3 w-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m2.5 6.5 2.5 2.5 4.5-5.5" />
    </svg>
  );
}
