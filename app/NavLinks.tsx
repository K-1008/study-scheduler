"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "ホーム" },
  { href: "/calendar", label: "カレンダー" },
  { href: "/stats", label: "記録" },
  { href: "/settings", label: "設定" },
];

/** 今いる画面のリンクに赤ペンの下線を引く。開いている画面はブラウザでしか分からないのでここだけクライアント側 */
export function NavLinks() {
  const pathname = usePathname();

  return (
    <div className="flex gap-4 overflow-x-auto text-sm sm:gap-5">
      {LINKS.map((link) => {
        const active =
          link.href === "/"
            ? pathname === "/" || pathname.startsWith("/items")
            : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 py-1 ${
              active
                ? "border-shu-500 font-bold text-ink-900 dark:text-ink-50"
                : "border-transparent text-ink-600 hover:text-ink-900 dark:text-ink-300 dark:hover:text-ink-50"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </div>
  );
}
