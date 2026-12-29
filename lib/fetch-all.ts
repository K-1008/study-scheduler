/**
 * Supabase(PostgREST)は1回に返す行数に上限があり(初期設定1000件)、超えた分は黙って切れる。
 * 復習の記録や問題は増え続けるので、上限ごとに区切って最後まで読む。
 *
 * page(from, to) は .range(from, to) を付けたクエリを返すこと。
 * 区切りの間で順番が揺れないよう、呼び出し側で一意な列(id)まで含めて並べておく。
 */
export const PAGE_SIZE = 1000;

export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<{ data: T[]; error: { message: string } | null }> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) return { data: out, error };
    out.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return { data: out, error: null };
  }
}
