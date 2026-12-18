-- 復習アプリの表を、スケジュールアプリの Supabase プロジェクト(schedule-app)に作る
--
-- ここから先、復習アプリは schedule-app のプロジェクトを使う。0001〜0003 は
-- 以前の単独プロジェクト用の記録として残しているが、新しく実行するのはこのファイルだけでよい。
--
-- 実行する場所: schedule-app プロジェクトの SQL Editor。全文を貼り付けて Run。
-- 何度実行しても同じ結果になる。
--
-- 名前に study_ を付けているのは、スケジュールアプリの表(tasks・events・
-- user_settings など)と同じプロジェクトに並ぶため。特に user_settings は
-- 両方のアプリにあり、名前がぶつかる。
--
-- ログインも schedule-app のアカウントを共有するので、スケジュールアプリは
-- 同じログインのまま(RLSで自分の行だけ)これらの表を読める。

-- ============================================================
-- study_items: 演習項目
-- is_archived は「一時停止」の印(列名は初期スキーマの名残)
-- ============================================================
create table if not exists public.study_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null,
  tag         text,
  is_archived boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists study_items_user_id_idx on public.study_items (user_id);

-- ============================================================
-- study_review_states: FSRSの現在状態(study_items と 1:1)
-- state: 0=New, 1=Learning, 2=Review, 3=Relearning (ts-fsrs の State)
-- ============================================================
create table if not exists public.study_review_states (
  item_id        uuid primary key references public.study_items (id) on delete cascade,
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  due            timestamptz not null default now(),
  stability      double precision not null default 0,
  difficulty     double precision not null default 0,
  elapsed_days   integer not null default 0,
  scheduled_days integer not null default 0,
  learning_steps integer not null default 0,
  reps           integer not null default 0,
  lapses         integer not null default 0,
  state          smallint not null default 0,
  last_review    timestamptz,
  updated_at     timestamptz not null default now()
);
create index if not exists study_review_states_user_due_idx on public.study_review_states (user_id, due);

-- ============================================================
-- study_review_logs: 復習履歴(追記のみ)
-- rating: 1=解けない, 2=ギリギリ, 3=解けた, 4=余裕 (ts-fsrs の Rating)
-- ============================================================
create table if not exists public.study_review_logs (
  id               uuid primary key default gen_random_uuid(),
  item_id          uuid not null references public.study_items (id) on delete cascade,
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rating           smallint not null check (rating between 1 and 4),
  reviewed_at      timestamptz not null default now(),
  stability_after  double precision not null,
  difficulty_after double precision not null,
  scheduled_days   integer not null
);
create index if not exists study_review_logs_item_idx on public.study_review_logs (item_id, reviewed_at desc);
create index if not exists study_review_logs_user_idx on public.study_review_logs (user_id, reviewed_at desc);

-- ============================================================
-- study_settings: FSRSの設定(旧 user_settings)
--   request_retention      目標保持率。既定 0.9
--   fsrs_params            個人最適化した21個のパラメータ。null なら既定値
--   optimized_at           最後に最適化した日時
--   optimized_review_count そのとき学習に使ったアイテム数
--   tag_retention          科目ごとの目標保持率 {"E資格": 0.95}
-- ============================================================
create table if not exists public.study_settings (
  user_id                uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  request_retention      double precision not null default 0.9,
  fsrs_params            jsonb,
  optimized_at           timestamptz,
  optimized_review_count integer,
  tag_retention          jsonb not null default '{}'::jsonb,
  updated_at             timestamptz not null default now()
);
alter table public.study_settings drop constraint if exists study_settings_retention_range;
alter table public.study_settings add constraint study_settings_retention_range check (request_retention > 0.7 and request_retention <= 0.99);

-- ============================================================
-- 権限とRLS(ログインしている本人の行だけ読み書きできる)
-- ============================================================
grant select, insert, update, delete on public.study_items         to authenticated;
grant select, insert, update, delete on public.study_review_states to authenticated;
grant select, insert, update, delete on public.study_review_logs   to authenticated;
grant select, insert, update, delete on public.study_settings      to authenticated;

alter table public.study_items         enable row level security;
alter table public.study_review_states enable row level security;
alter table public.study_review_logs   enable row level security;
alter table public.study_settings      enable row level security;

-- 1文を1行にしている(複数行に分けると、貼り付け方によって文が切られることがあったため)
drop policy if exists "study_items_select_own" on public.study_items;
create policy "study_items_select_own" on public.study_items for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "study_items_insert_own" on public.study_items;
create policy "study_items_insert_own" on public.study_items for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "study_items_update_own" on public.study_items;
create policy "study_items_update_own" on public.study_items for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "study_items_delete_own" on public.study_items;
create policy "study_items_delete_own" on public.study_items for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "study_review_states_select_own" on public.study_review_states;
create policy "study_review_states_select_own" on public.study_review_states for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "study_review_states_insert_own" on public.study_review_states;
create policy "study_review_states_insert_own" on public.study_review_states for insert to authenticated with check ((select auth.uid()) = user_id and exists (select 1 from public.study_items i where i.id = item_id and i.user_id = (select auth.uid())));
drop policy if exists "study_review_states_update_own" on public.study_review_states;
create policy "study_review_states_update_own" on public.study_review_states for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "study_review_states_delete_own" on public.study_review_states;
create policy "study_review_states_delete_own" on public.study_review_states for delete to authenticated using ((select auth.uid()) = user_id);

-- 履歴は追記のみ(更新しない)。項目を消すと on delete cascade で一緒に消える
drop policy if exists "study_review_logs_select_own" on public.study_review_logs;
create policy "study_review_logs_select_own" on public.study_review_logs for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "study_review_logs_insert_own" on public.study_review_logs;
create policy "study_review_logs_insert_own" on public.study_review_logs for insert to authenticated with check ((select auth.uid()) = user_id and exists (select 1 from public.study_items i where i.id = item_id and i.user_id = (select auth.uid())));

drop policy if exists "study_settings_select_own" on public.study_settings;
create policy "study_settings_select_own" on public.study_settings for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "study_settings_insert_own" on public.study_settings;
create policy "study_settings_insert_own" on public.study_settings for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "study_settings_update_own" on public.study_settings;
create policy "study_settings_update_own" on public.study_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "study_settings_delete_own" on public.study_settings;
create policy "study_settings_delete_own" on public.study_settings for delete to authenticated using ((select auth.uid()) = user_id);
