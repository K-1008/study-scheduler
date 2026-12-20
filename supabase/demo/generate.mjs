// デモ用アカウントのサンプルデータを作る SQL(reset_demo.sql)を生成する。
//
//   node supabase/demo/generate.mjs > supabase/demo/reset_demo.sql
//
// 復習履歴は ts-fsrs で実際にシミュレーションして作る。日時は「実行した日の
// 日本時間0時から何日・何分」で持たせるので、SQL をいつ実行しても
// 「今日の復習」「期限切れ1件」が同じように並ぶ。

import { fsrs, createEmptyCard, Rating } from "ts-fsrs";

const EMAIL = "demo@example.com";
const PASSWORD = "demo-study-2026";

const TITLES = {
  "E資格": ["誤差逆伝播の計算(全結合層)", "バッチ正規化の順伝播と逆伝播", "Adamの更新式", "LSTMのゲートの役割", "Transformerの位置エンコーディング", "CNNの出力サイズ計算", "交差エントロピーの微分", "ドロップアウトの推論時の扱い", "勾配消失と活性化関数", "Attentionのスケーリング係数", "KLダイバージェンスの性質", "主成分分析の固有値分解", "VAEの再パラメータ化トリック", "GANの損失関数", "ResNetのスキップ接続"],
  "応用情報": ["午後 情報セキュリティ R5秋 問1", "SQL 副問合せと結合", "ネットワーク サブネット計算", "稼働率の計算(直列・並列)", "プロジェクトマネジメント EVM", "午後 データベース R4春 問6", "待ち行列 M/M/1", "公開鍵基盤とデジタル署名", "ページ置換アルゴリズム"],
  "SPI": ["損益算 練習問題3", "推論(順序)問題12", "集合 ベン図の問題", "速さ 旅人算", "確率 組合せの問題5", "長文読解 練習2"],
};

// 固定の乱数(毎回同じデータになる)
let seed = 7;
const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

// 基準: 日本時間の「今日0時」を UTC の Date で表す(シミュレーション用の仮の日付)
const DAY = 86400000;
const BASE = Date.UTC(2026, 0, 1) - 9 * 3600000; // 2026-01-01 00:00 JST
const NOW = BASE + 12 * 3600000; // その日の12時(JST)を「今」とする
const jst = (y) => {
  const ms = y.getTime() - BASE;
  const d = Math.floor(ms / DAY);
  return [d, Math.round((ms - d * DAY) / 60000)];
};
const at = (d, hour, min) => new Date(BASE + d * DAY + (hour * 60 + min) * 60000);

const f = fsrs({ enable_short_term: false, request_retention: 0.9 });
const items = [], states = [], logs = [];
let n = 0;

for (const [tag, titles] of Object.entries(TITLES)) {
  for (const title of titles) {
    n++;
    const start = at(-Math.floor(5 + rand() * 70), 20 + Math.floor(rand() * 3), Math.floor(rand() * 60));
    items.push([n, title, tag, ...jst(start)]);
    let card = createEmptyCard(start);
    let t = start;
    for (;;) {
      const r = rand();
      const grade = r < 0.12 ? Rating.Again : r < 0.3 ? Rating.Hard : r < 0.85 ? Rating.Good : Rating.Easy;
      const res = f.next(card, t, grade);
      logs.push([n, grade, ...jst(t), res.card.stability, res.card.difficulty, res.card.scheduled_days]);
      card = res.card;
      const [dd] = jst(card.due);
      const next = at(dd + Math.floor(rand() * 2), 19 + Math.floor(rand() * 4), Math.floor(rand() * 60));
      if (next.getTime() > NOW) break;
      t = next;
    }
    states.push({ n, card });
  }
}

// 期限切れを1件(1日遅れ)、今日の復習を7件にする
const dueOverride = new Map([[3, -1], [1, 0], [6, 0], [10, 0], [13, 0], [20, 0], [22, 0], [28, 0]]);

// 連続学習が途切れないよう、直近13日に毎日1〜3件の復習を足す
for (let d = 1; d <= 13; d++) {
  for (let k = 0; k <= d % 3; k++) {
    logs.push([1 + Math.floor(rand() * n), Rating.Good, -d, 21 * 60 + k * 7, 10, 5, 7]);
  }
}

const q = (s) => `'${s.replace(/'/g, "''")}'`;
const num = (x) => Number(x.toFixed(6));
const stateRows = states.map(({ n, card }) => {
  let [dd, dm] = dueOverride.has(n) ? [dueOverride.get(n), 13 * 60 + 30] : jst(card.due);
  if (!dueOverride.has(n) && dd <= 0) dd = 1 + (n % 3); // 指定した分以外は期限切れ・今日にしない
  const [ld, lm] = jst(card.last_review);
  return `(${n},${dd},${dm},${num(card.stability)},${num(card.difficulty)},${card.scheduled_days},${card.reps},${card.lapses},${card.state},${ld},${lm})`;
});

console.log(`-- デモ用アカウント(${EMAIL})のサンプルデータを入れ直す
--
-- このファイルは supabase/demo/generate.mjs で生成している。直接書き換えない。
--
-- 使い方(Supabase の SQL Editor で、全文を貼り付けて Run):
--   1. 先に Authentication > Users > Add user で ${EMAIL} を作る
--      (パスワードは何でもよい。この関数が ${PASSWORD} に戻す。Auto Confirm User にチェック)
--   2. このファイルを実行すると、関数を作ってすぐ1回データを入れ、
--      毎朝4時5分(日本時間)に入れ直す予約をする
--
-- 何度実行しても同じ結果になる。消えるのはデモ用アカウントのデータだけ。

create extension if not exists pg_cron;
create extension if not exists pgcrypto with schema extensions;

-- API から呼べないよう、公開していないスキーマに置く
create schema if not exists demo;
revoke all on schema demo from public, anon, authenticated;

create or replace function demo.reset_demo_data() returns void
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  uid  uuid;
  base timestamp := date_trunc('day', now() at time zone 'Asia/Tokyo');
begin
  select id into uid from auth.users where email = ${q(EMAIL)};
  if uid is null then
    raise exception 'デモ用アカウント ${EMAIL} がありません。Authentication > Users で作ってください';
  end if;

  -- 誰かに変えられていても戻す
  update auth.users
     set encrypted_password = crypt(${q(PASSWORD)}, gen_salt('bf'))
   where id = uid;

  delete from study_items where user_id = uid;   -- 状態と履歴は on delete cascade で消える
  delete from study_settings where user_id = uid;

  drop table if exists pg_temp.demo_items;
  create temp table demo_items as
    select v.n, gen_random_uuid() as id, v.title, v.tag, v.d, v.m
      from (values
${items.map(([n, title, tag, d, m]) => `        (${n},${q(title)},${q(tag)},${d},${m})`).join(",\n")}
      ) as v(n, title, tag, d, m);

  insert into study_items (id, user_id, title, tag, created_at)
  select id, uid, title, tag, (base + make_interval(days => d, mins => m)) at time zone 'Asia/Tokyo'
    from demo_items;

  insert into study_review_states
    (item_id, user_id, due, stability, difficulty, scheduled_days, reps, lapses, state, last_review)
  select i.id, uid,
         (base + make_interval(days => s.dd, mins => s.dm)) at time zone 'Asia/Tokyo',
         s.stability, s.difficulty, s.scheduled_days, s.reps, s.lapses, s.state,
         (base + make_interval(days => s.ld, mins => s.lm)) at time zone 'Asia/Tokyo'
    from (values
${stateRows.map((r) => `      ${r}`).join(",\n")}
    ) as s(n, dd, dm, stability, difficulty, scheduled_days, reps, lapses, state, ld, lm)
    join demo_items i using (n);

  insert into study_review_logs
    (item_id, user_id, rating, reviewed_at, stability_after, difficulty_after, scheduled_days)
  select i.id, uid, l.rating,
         (base + make_interval(days => l.d, mins => l.m)) at time zone 'Asia/Tokyo',
         l.stability, l.difficulty, l.scheduled_days
    from (values
${logs.map(([n, g, d, m, s, df, sd]) => `      (${n},${g},${d},${m},${num(s)},${num(df)},${sd})`).join(",\n")}
    ) as l(n, rating, d, m, stability, difficulty, scheduled_days)
    join demo_items i using (n);

  insert into study_settings (user_id, request_retention, tag_retention, tag_exam_dates, tag_links)
  values (
    uid, 0.9,
    '{"E資格": 0.95}'::jsonb,
    jsonb_build_object('E資格', to_char(base + interval '45 days', 'YYYY-MM-DD')),
    '{"SPI": "https://example.com/spi"}'::jsonb
  );

  drop table demo_items;
end;
$$;

revoke all on function demo.reset_demo_data() from public, anon, authenticated;

-- 毎朝4時5分(日本時間)= 19時5分(UTC)に入れ直す。アプリの1日の区切り(午前4時)の直後
select cron.schedule('reset-demo-data', '5 19 * * *', 'select demo.reset_demo_data()');

-- いますぐ1回入れる
select demo.reset_demo_data();`);
