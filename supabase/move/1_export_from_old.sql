-- 【引っ越し 手順1】古いプロジェクト(K-1008's Project)の SQL Editor で実行する
--
-- 復習アプリのデータを、1つの JSON 文字列にまとめて出力する。読むだけで、何も変更しない。
-- 結果の export 列(1行1列)をクリックしてコピーし、手順2のファイルの貼り付け場所に貼る。

select jsonb_build_object(
  'items',         (select coalesce(jsonb_agg(to_jsonb(i)), '[]'::jsonb) from public.items i),
  'review_states', (select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) from public.review_states s),
  'review_logs',   (select coalesce(jsonb_agg(to_jsonb(l)), '[]'::jsonb) from public.review_logs l),
  'settings',      (select coalesce(jsonb_agg(to_jsonb(u)), '[]'::jsonb) from public.user_settings u)
)::text as export;
