-- 科目ごとの演習サイト
-- schedule-app の Supabase の SQL Editor で実行する(何度実行しても同じ結果になる)。
--
-- {"E資格": "https://...", "paiza": "https://..."} の形。
-- URLを入れた科目だけ、ホームの登録欄の上と復習カードの科目名から、そのサイトを開ける。
-- 保持率(0003)や試験日(0005)と同じく study_settings の jsonb 列にし、RLSもそのまま効く。

alter table public.study_settings add column if not exists tag_links jsonb not null default '{}'::jsonb;
