"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isDayKey } from "@/lib/date";
import { safeSiteUrl } from "@/lib/links";
import { fetchAll } from "@/lib/fetch-all";
import { getUserSettingsRow, SUBJECT_MAX } from "@/lib/settings";
import { optimizeParameters, MIN_TRAINABLE_ITEMS, type RawLog } from "@/lib/optimizer";

function tableHint(message: string) {
  if (message.includes("subjects")) {
    return "科目の一覧を保存する列がまだありません。supabase/migrations/0007_subjects.sql を Supabase の SQL Editor で実行してください。";
  }
  if (message.includes("tag_links")) {
    return "演習サイトを保存する列がまだありません。supabase/migrations/0006_tag_links.sql を Supabase の SQL Editor で実行してください。";
  }
  if (message.includes("tag_exam_dates")) {
    return "試験日を保存する列がまだありません。supabase/migrations/0005_undo_and_exam_dates.sql を Supabase の SQL Editor で実行してください。";
  }
  return message.includes("study_settings")
    ? "study_settings テーブルがまだ作られていません。supabase/migrations/0004_shared_project.sql を Supabase の SQL Editor で実行してください。"
    : message;
}

export async function saveRetention(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("認証されていません");

  const value = Number(formData.get("request_retention"));
  if (!Number.isFinite(value) || value <= 0.7 || value > 0.99) {
    redirect(`/settings?error=${encodeURIComponent("保持率は0.71〜0.99の範囲で指定してください")}`);
  }

  const { error } = await supabase.from("study_settings").upsert(
    { user_id: user.id, request_retention: value, updated_at: new Date().toISOString() },
    { onConflict: "user_id" },
  );
  if (error) redirect(`/settings?error=${encodeURIComponent(tableHint(error.message))}`);

  revalidatePath("/settings");
  revalidatePath("/");
  redirect(
    `/settings?saved=${encodeURIComponent(`目標保持率を ${value} に変更しました。次回以降の復習から適用されます。`)}`,
  );
}

export async function runOptimization() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("認証されていません");

  // 1000件を超えても全部使う(lib/fetch-all.ts)
  const { data, error } = await fetchAll((from, to) =>
    supabase
      .from("study_review_logs")
      .select("item_id, rating, reviewed_at")
      .order("reviewed_at", { ascending: true })
      .order("id")
      .range(from, to),
  );
  if (error) redirect(`/settings?error=${encodeURIComponent(error.message)}`);

  let result;
  try {
    result = await optimizeParameters(data as RawLog[]);
  } catch (e) {
    redirect(`/settings?error=${encodeURIComponent(e instanceof Error ? e.message : String(e))}`);
  }

  if (!result) {
    redirect(
      `/settings?error=${encodeURIComponent(`学習に使えるデータが ${MIN_TRAINABLE_ITEMS} 件に足りません。`)}`,
    );
  }

  const { error: saveError } = await supabase.from("study_settings").upsert(
    {
      user_id: user.id,
      fsrs_params: result.params,
      optimized_at: new Date().toISOString(),
      optimized_review_count: result.itemCount,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (saveError) redirect(`/settings?error=${encodeURIComponent(tableHint(saveError.message))}`);

  revalidatePath("/settings");
  revalidatePath("/");

  const msg = result.changed
    ? `最適化しました。予測のずれ(logLoss)が ${result.before.logLoss.toFixed(4)} → ${result.after.logLoss.toFixed(4)} になりました。`
    : "実行しましたが、データがまだ少ないため既定値のままです。復習が増えてから再度お試しください。";
  redirect(`/settings?saved=${encodeURIComponent(msg)}`);
}

/**
 * 合成データで最適化の実行経路だけを検証する。
 *
 * ネイティブモジュールはビルドが通っても実行時に読めないことがある。
 * 実データが64件に届くまで待つと、壊れていた場合に数か月後まで
 * 気づけないので、いつでも確認できるようにしておく。
 * 結果は保存しない。
 */
export async function testOptimizer() {
  const logs: RawLog[] = [];
  const base = Date.UTC(2026, 0, 1);
  for (let card = 0; card < 40; card++) {
    let day = 0;
    for (let i = 0; i < 4; i++) {
      logs.push({
        item_id: `synthetic-${card}`,
        rating: (card + i) % 4 === 0 ? 1 : 3,
        reviewed_at: new Date(base + day * 86400000).toISOString(),
      });
      day += 2 + i * 3;
    }
  }

  const started = Date.now();
  try {
    const result = await optimizeParameters(logs);
    if (!result) {
      redirect(`/settings?error=${encodeURIComponent("自己診断: 合成データの件数が不足しました(実装の不具合)")}`);
    }
    const secs = ((Date.now() - started) / 1000).toFixed(1);
    redirect(
      `/settings?saved=${encodeURIComponent(
        `自己診断に成功しました。この環境で最適化を実行できます(合成データ${result.itemCount}件を${secs}秒で処理)。結果は保存していません。`,
      )}`,
    );
  } catch (e) {
    if (e instanceof Error && e.message.includes("NEXT_REDIRECT")) throw e;
    redirect(
      `/settings?error=${encodeURIComponent(
        `自己診断に失敗しました: ${e instanceof Error ? e.message : String(e)}`,
      )}`,
    );
  }
}

/** 個人最適化をやめて既定パラメータに戻す */
export async function resetParameters() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("認証されていません");

  const { error } = await supabase.from("study_settings").upsert(
    {
      user_id: user.id,
      fsrs_params: null,
      optimized_at: null,
      optimized_review_count: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) redirect(`/settings?error=${encodeURIComponent(tableHint(error.message))}`);

  revalidatePath("/settings");
  revalidatePath("/");
  redirect(`/settings?saved=${encodeURIComponent("既定のパラメータに戻しました。")}`);
}

const back = (kind: "saved" | "error", text: string) =>
  redirect(`/settings?${kind}=${encodeURIComponent(text)}#subjects`);

/** 科目名を整える。空や長すぎるものは null */
function cleanSubject(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const t = raw.trim().replace(/\s+/g, " ");
  return t && t.length <= SUBJECT_MAX ? t : null;
}

/** {科目: 値} の科目名を付け替える(付け替え先にすでに値があればそちらを残す) */
function renameKey<T>(map: Record<string, T> | null | undefined, from: string, to: string): Record<string, T> {
  const out = { ...(map ?? {}) };
  if (from in out) {
    if (!(to in out)) out[to] = out[from];
    delete out[from];
  }
  return out;
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("認証されていません");
  return { supabase, user };
}

/** 科目を追加する。問題がまだ無くても、登録の候補や設定の欄に出るようになる */
export async function addSubject(formData: FormData) {
  const { supabase, user } = await requireUser();
  const name = cleanSubject(formData.get("subject"));
  if (!name) back("error", `科目名は1〜${SUBJECT_MAX}文字で入れてください`);

  const row = await getUserSettingsRow();
  const subjects = row?.subjects ?? [];
  if (subjects.includes(name!)) back("error", `「${name}」はもうあります`);

  const { error } = await supabase.from("study_settings").upsert(
    { user_id: user.id, subjects: [...subjects, name!], updated_at: new Date().toISOString() },
    { onConflict: "user_id" },
  );
  if (error) back("error", tableHint(error.message));

  revalidatePath("/settings");
  revalidatePath("/");
  back("saved", `科目「${name}」を追加しました。`);
}

/**
 * 科目ごとの設定(名前・目標保持率・試験日・演習サイト)をまとめて保存する。
 *
 * フォームは科目ごとに `name:<科目>` `ret:<科目>` `exam:<科目>` `link:<科目>` を送る。
 * 保持率・試験日・サイトは空ならその科目のキーを消す(全体設定に従う・なし)。
 * 名前を変えた科目は、問題(停止中も)の科目名と各設定も新しい名前に移す。
 * 付け替え先がすでにある科目なら、問題はそちらにまとまる。
 */
export async function saveSubjects(formData: FormData) {
  const { supabase, user } = await requireUser();
  const row = await getUserSettingsRow();

  const olds = formData.getAll("subject").filter((v): v is string => typeof v === "string");
  const retention: Record<string, number> = { ...(row?.tag_retention ?? {}) };
  const exams: Record<string, string> = { ...(row?.tag_exam_dates ?? {}) };
  const links: Record<string, string> = { ...(row?.tag_links ?? {}) };
  const renames: [string, string][] = [];

  for (const t of olds) {
    const ret = formData.get(`ret:${t}`);
    const value = Number(ret);
    if (!ret || !Number.isFinite(value)) delete retention[t];
    else if (value <= 0.7 || value > 0.99) back("error", `「${t}」の保持率が範囲外です`);
    else retention[t] = value;

    const exam = formData.get(`exam:${t}`);
    if (isDayKey(exam)) exams[t] = exam;
    else delete exams[t];

    const link = formData.get(`link:${t}`);
    if (typeof link === "string" && link.trim()) {
      const url = safeSiteUrl(link);
      if (!url) back("error", `「${t}」のURLは https:// から始まる形で入れてください`);
      links[t] = url!;
    } else delete links[t];

    const rawName = formData.get(`name:${t}`);
    if (rawName === null) continue;
    const name = cleanSubject(rawName);
    if (!name) back("error", `「${t}」の新しい名前は1〜${SUBJECT_MAX}文字で入れてください`);
    if (name !== t) renames.push([t, name!]);
  }

  let r = retention, e = exams, l = links;
  let subjects = [...(row?.subjects ?? [])];
  for (const [from, to] of renames) {
    // 問題の科目名を付け替える(停止中の問題も)。RLS で自分の問題だけが変わる
    const { error } = await supabase.from("study_items").update({ tag: to }).eq("tag", from);
    if (error) back("error", error.message);
    r = renameKey(r, from, to);
    e = renameKey(e, from, to);
    l = renameKey(l, from, to);
    subjects = subjects.map((s) => (s === from ? to : s));
  }
  subjects = [...new Set(subjects)];

  const { error } = await supabase.from("study_settings").upsert(
    {
      user_id: user.id,
      tag_retention: r,
      tag_exam_dates: e,
      tag_links: l,
      // 列が無い DB(0007 前)では、名前を変えたときだけ送る
      ...(renames.length > 0 && row?.subjects !== undefined ? { subjects } : {}),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) back("error", tableHint(error.message));

  revalidatePath("/", "layout");
  back(
    "saved",
    renames.length > 0
      ? `保存しました。${renames.map(([a, b]) => `「${a}」→「${b}」`).join("、")}に名前を変えました。`
      : "科目の設定を保存しました。次回以降の復習から適用されます。",
  );
}

/**
 * 科目を一覧から消す。問題は消さず、科目名だけを外す(停止中の問題も)。
 * 保持率・試験日・演習サイトの設定も消える。
 */
export async function removeSubject(subject: string) {
  const { supabase, user } = await requireUser();
  const row = await getUserSettingsRow();

  const { error: itemError } = await supabase.from("study_items").update({ tag: null }).eq("tag", subject);
  if (itemError) back("error", itemError.message);

  const drop = <T,>(m: Record<string, T> | null | undefined) => {
    const out = { ...(m ?? {}) };
    delete out[subject];
    return out;
  };
  const { error } = await supabase.from("study_settings").upsert(
    {
      user_id: user.id,
      tag_retention: drop(row?.tag_retention),
      tag_exam_dates: drop(row?.tag_exam_dates),
      tag_links: drop(row?.tag_links),
      ...(row?.subjects !== undefined ? { subjects: (row.subjects ?? []).filter((s) => s !== subject) } : {}),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) back("error", tableHint(error.message));

  revalidatePath("/", "layout");
  back("saved", `科目「${subject}」を一覧から外しました。`);
}
