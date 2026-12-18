-- 【引っ越し 手順2】新しいプロジェクト(schedule-app)の SQL Editor で実行する
--
-- 先に supabase/migrations/0004_shared_project.sql を実行して表を作っておくこと。
--
-- 書き換える場所は2つ:
--   (1) あなたのメールアドレス … schedule-app にログインしているアカウントのもの
--   (2) 手順1でコピーした JSON … $json$ と $json$ のあいだに貼る(前後の $json$ は消さない)
--
-- (2) は SQL Editor の結果のセルをコピーしたものでも、「JSONで書き出し」したもの
-- ([{"export": ...}] の形)でもよい。
--
-- プロジェクトが変わるとユーザーIDも変わるので、全行の user_id を
-- (1) のアカウントのIDに付け替えて入れる。項目のIDはそのまま引き継ぐので、
-- 履歴と項目のつながりは保たれる。
-- 同じデータで2回実行しても重複しない(すでにある行は飛ばす)。

do $$
declare
  owner_email text := 'あなたのメールアドレス';   -- (1)
  d jsonb := $json$ここに手順1の結果を貼る$json$; -- (2)
  uid uuid;
  old_uid uuid;
begin
  -- 結果を「JSONで書き出し」したときの形 [{"export": "..."}] なら、中の1セルを取り出す
  if jsonb_typeof(d) = 'array' and jsonb_array_length(d) = 1 and d->0 ? 'export' then
    d := d->0->'export';
  end if;
  -- 貼り付けた結果が "{...}" のように文字列として囲まれていたら、中身を取り出して読み直す
  if jsonb_typeof(d) = 'string' then
    d := (d #>> '{}')::jsonb;
  end if;
  if jsonb_typeof(d) <> 'object' or jsonb_typeof(d->'items') <> 'array' then
    raise exception '貼り付けた内容が手順1の結果になっていません。先頭が {"items": で始まる1セル全体を貼ってください。いまの先頭: %', left(d::text, 60);
  end if;
  if jsonb_array_length(d->'items') = 0 then
    raise exception '貼り付けた結果に項目が1件もありません。手順1を古いプロジェクト(K-1008''s Project)で実行したか確かめてください';
  end if;

  select id into uid from auth.users where email = owner_email;
  if uid is null then
    raise exception 'アカウントが見つかりません: %(schedule-app にログインしているメールアドレスか確認してください)', owner_email;
  end if;

  -- 古いプロジェクトに試しに作ったアカウントがあっても、項目がいちばん多い人の分だけを引き継ぐ
  select r.user_id into old_uid
  from jsonb_populate_recordset(null::public.study_items, d->'items') r
  group by r.user_id order by count(*) desc limit 1;

  insert into public.study_items (id, user_id, title, tag, is_archived, created_at)
  select r.id, uid, r.title, r.tag, r.is_archived, r.created_at
  from jsonb_populate_recordset(null::public.study_items, d->'items') r
  where r.user_id = old_uid
  on conflict (id) do nothing;

  insert into public.study_review_states (item_id, user_id, due, stability, difficulty, elapsed_days,
    scheduled_days, learning_steps, reps, lapses, state, last_review, updated_at)
  select r.item_id, uid, r.due, r.stability, r.difficulty, r.elapsed_days,
    r.scheduled_days, r.learning_steps, r.reps, r.lapses, r.state, r.last_review, r.updated_at
  from jsonb_populate_recordset(null::public.study_review_states, d->'review_states') r
  where r.user_id = old_uid
  on conflict (item_id) do nothing;

  insert into public.study_review_logs (id, item_id, user_id, rating, reviewed_at,
    stability_after, difficulty_after, scheduled_days)
  select r.id, r.item_id, uid, r.rating, r.reviewed_at,
    r.stability_after, r.difficulty_after, r.scheduled_days
  from jsonb_populate_recordset(null::public.study_review_logs, d->'review_logs') r
  where r.user_id = old_uid
  on conflict (id) do nothing;

  -- 設定は1人1行
  insert into public.study_settings (user_id, request_retention, fsrs_params, optimized_at,
    optimized_review_count, tag_retention, updated_at)
  select uid, r.request_retention, r.fsrs_params, r.optimized_at,
    r.optimized_review_count, coalesce(r.tag_retention, '{}'::jsonb), coalesce(r.updated_at, now())
  from jsonb_populate_recordset(null::public.study_settings, d->'settings') r
  where r.user_id = old_uid
  limit 1
  on conflict (user_id) do nothing;

  raise notice '取り込みました: 項目 % 件 / 履歴 % 件',
    (select count(*) from public.study_items where user_id = uid),
    (select count(*) from public.study_review_logs where user_id = uid);
end
$$;

-- 確かめる: 件数が手順1の古いプロジェクトと同じになっていれば完了
select
  (select count(*) from public.study_items)         as items,
  (select count(*) from public.study_review_states) as review_states,
  (select count(*) from public.study_review_logs)   as review_logs,
  (select count(*) from public.study_settings)      as settings;
