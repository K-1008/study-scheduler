import { createClient } from "@/lib/supabase/server";
import { NavLinks } from "@/app/NavLinks";

export async function Nav() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  return (
    <header className="border-b border-ink-200 dark:border-ink-800">
      <nav className="mx-auto flex max-w-3xl items-center gap-4 px-4">
        <div className="flex min-w-0 items-center gap-5">
          <span className="hidden shrink-0 font-hand text-lg text-ink-900 sm:block dark:text-ink-50">
            復習帳
          </span>
          <NavLinks />
        </div>
      </nav>
    </header>
  );
}
