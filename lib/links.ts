/**
 * 科目ごとの演習サイトのURL。
 *
 * 保存時と表示時の両方で http/https だけを通す。javascript: などを
 * そのまま href に入れると、押したときに任意のスクリプトが動いてしまうため。
 */
export function safeSiteUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** 設定行の tag_links から、使えるURLだけを取り出す */
export function siteLinks(raw: Record<string, string> | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [tag, value] of Object.entries(raw ?? {})) {
    const url = safeSiteUrl(value);
    if (url) out[tag] = url;
  }
  return out;
}
