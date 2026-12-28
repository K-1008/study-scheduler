-- 科目の一覧(問題がまだ無い科目も持てるように)
-- schedule-app の Supabase の SQL Editor で実行する(何度実行しても同じ結果になる)。
--
-- これまで科目は study_items.tag から集めていたので、問題を登録するときにしか作れなかった。
-- 設定画面で先に追加した科目をここに残す。問題に付いている科目は今までどおり tag から集め、
-- 画面ではこの列とあわせて出す。保持率(0003)などと同じく study_settings の列にし、RLSもそのまま効く。

alter table public.study_settings add column if not exists subjects text[] not null default '{}';
