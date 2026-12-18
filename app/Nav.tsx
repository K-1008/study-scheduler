import { createClient } from "@/lib/supabase/server";
import { logout } from "@/app/login/actions";
import { NavLinks } from "@/app/NavLinks";

export async function Nav() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  return (
    <header className="border-b border-ink-200 dark:border-ink-800">
      <nav className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 pb-2 pt-3">
        <div className="flex min-w-0 items-center gap-5">
          <span className="hidden shrink-0 font-hand text-lg text-ink-900 sm:block dark:text-ink-50">
            復習帳
          </span>
          <NavLinks />
        </div>
        <form action={logout}>
          <button className="shrink-0 text-xs text-ink-500 hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-50">
            ログアウト
          </button>
        </form>
      </nav>
    </header>
  );
}
