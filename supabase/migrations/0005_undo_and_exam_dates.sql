-- 評価の取り消しと、科目ごとの試験日。
-- schedule-app の Supabase の SQL Editor で実行する(何度実行しても同じ結果になる)。
--
-- 1. study_review_logs.prev_state
--      評価する直前の復習状態(study_review_states の1行ぶん)。取り消すときにこれへ戻す。
--      列が無かった時代の記録は null で、取り消しはできない。
--      問題を追加したときの初回の記録も null(戻す先が無いので、取り消すと問題ごと消す)。
-- 2. study_review_logs の削除ポリシー
--      取り消しは記録を消して行う。今までは読み取りと追加しか許していなかった。
-- 3. study_settings.tag_exam_dates
--      科目ごとの試験日 {"SPI": "2027-01-20"}。近づくと目標保持率を自動で上げ、
--      試験の前日までに必ず1回復習が来るようにする(lib/settings.ts)。

alter table public.study_review_logs add column if not exists prev_state jsonb;

drop policy if exists "study_review_logs_delete_own" on public.study_review_logs;
create policy "study_review_logs_delete_own" on public.study_review_logs for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.study_settings add column if not exists tag_exam_dates jsonb not null default '{}'::jsonb;
