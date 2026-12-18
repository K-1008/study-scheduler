import { login, signup } from "./actions";
import { ClearCachedPages } from "@/app/ServiceWorker";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { error, message } = await searchParams;

  return (
    <div className="flex flex-1 items-center justify-center px-4">
      <ClearCachedPages />
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- 固定サイズのSVGアイコンなので最適化は不要 */}
          <img src="/icon.svg" alt="" width={56} height={56} className="mx-auto mb-3 rounded-xl" />
          <h1 className="font-hand text-2xl text-ink-900 dark:text-ink-50">復習帳</h1>
          <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">解いた問題の復習日を自動で決めます</p>
        </div>

        {message && (
          <p className="rounded-md bg-white px-3 py-2 text-sm text-mark-good ring-1 ring-ink-200 dark:bg-ink-900 dark:ring-ink-700">
            {message}
          </p>
        )}
        {error && (
          <p className="rounded-md bg-shu-50 px-3 py-2 text-sm text-shu-800 dark:bg-shu-950/60 dark:text-shu-200">
            {error}
          </p>
        )}

        <form className="space-y-3 rounded-lg border border-ink-200 bg-white p-6 dark:border-ink-800 dark:bg-ink-950">
          <div>
            <label className="block text-sm font-medium text-ink-700 dark:text-ink-300">
              メールアドレス
            </label>
            <input
              name="email"
              type="email"
              required
              className="mt-1 w-full rounded-md border border-ink-300 px-3 py-2 text-sm dark:border-ink-700 dark:bg-ink-900"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink-700 dark:text-ink-300">
              パスワード
            </label>
            <input
              name="password"
              type="password"
              required
              minLength={6}
              className="mt-1 w-full rounded-md border border-ink-300 px-3 py-2 text-sm dark:border-ink-700 dark:bg-ink-900"
            />
          </div>
          <div className="flex gap-2 pt-2">
            <button
              formAction={login}
              className="flex-1 rounded-md bg-ink-900 px-4 py-2 text-sm font-medium text-white hover:bg-ink-700 dark:bg-ink-50 dark:text-ink-900 dark:hover:bg-ink-300"
            >
              ログイン
            </button>
            <button
              formAction={signup}
              className="flex-1 rounded-md border border-ink-300 px-4 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-900"
            >
              新規登録
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
