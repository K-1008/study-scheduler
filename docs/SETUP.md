# 自分で動かす場合

[← READMEに戻る](../README.md)

以下は自分の環境で動かすための手順。アプリを見るだけなら [README](../README.md) の公開URLで足りる。

## Supabaseとは

このアプリの「クラウド側」を担当するサービス。以下を無料枠でまとめて提供してくれる。

- **PostgreSQLデータベース** — 演習項目と復習履歴の保存先
- **認証(Auth)** — メール+パスワードのログイン機能
- **Row Level Security (RLS)** — 「自分のデータしか見えない」制御をDB側で強制する仕組み

サーバーを自分で立てる必要がなく、PCからもスマホからも同じデータにアクセスできる。

---

## セットアップ手順

#### ステップ1: Supabaseアカウントとプロジェクトの作成

1. https://supabase.com/dashboard にアクセスし、GitHubアカウントかメールアドレスでサインアップ
2. `New project` をクリック
3. 以下を入力する
   - **Name**: 任意(例: `study-scheduler`)
   - **Database Password**: 自動生成でOK。**パスワードマネージャーに保存しておく**
     - これはDBに直接SQLで接続する時のパスワード。このアプリの通常利用では使わないが、紛失すると再発行が必要になる
   - **Region**: `Northeast Asia (Tokyo)` を選ぶ(日本から使うので一番速い)
   - **Plan**: Free
4. `Create new project` を押す。プロビジョニングに1〜2分かかる

> **無料枠の注意**: 7日間まったくアクセスがないとプロジェクトが自動的に一時停止(pause)される。ダッシュボードから手動で復帰できるが、毎日使うアプリなら基本的に止まらない。

#### ステップ2: テーブルとセキュリティポリシーを作成

`supabase/migrations/0004_shared_project.sql` を実行する。

1. 左サイドバーの **SQL Editor**(アイコンは `>_`)を開く
2. `New query` をクリック
3. `0004_shared_project.sql` の中身を**全部コピーして貼り付ける**
4. 右下の `Run` を押す(またはCtrl+Enter)
5. `Success. No rows returned` と表示されれば成功

続けて `supabase/migrations/0005_undo_and_exam_dates.sql` も同じ手順で実行する(評価の取り消しと試験日のための列・ポリシーを足す)。
さらに `supabase/migrations/0006_tag_links.sql` も実行する(科目ごとの演習サイトの列を足す)。続けて `supabase/migrations/0007_subjects.sql` も実行する(問題の無い科目を設定画面で先に追加できるようにする列を足す)。

何度実行しても同じ結果になるので、途中で失敗したら流し直してよい。`0001`〜`0003` は、スケジュール管理アプリとプロジェクトをまとめる前の記録として残しているもので、新しく実行する必要はない。

> `drop policy if exists` を含むため「破壊的な操作」と警告が出ることがあるが、消しているのはポリシー(アクセス制御のルール)だけで、テーブルやデータには影響しない。2回目以降の実行でエラーにならないようにするための記述。

これで以下が作られる。名前に `study_` が付いているのは、スケジュール管理アプリ(自作の別アプリ)と同じプロジェクトに表を並べているため。

| テーブル | 中身 |
|---|---|
| `study_items` | 演習項目(タイトル、タグ) |
| `study_review_states` | 各項目の現在のFSRS状態(次回復習日、安定度、難易度など) |
| `study_review_logs` | 復習履歴(いつ・どの評価をつけたか。取り消し用に評価する前の状態も残す) |
| `study_settings` | 設定(目標保持率、科目ごとの保持率・試験日・演習サイト、個人最適化パラメータ) |

同時に**RLSポリシー**も設定される。これは「ログインしているユーザー本人の行しか読み書きできない」というルールをDB自体に持たせるもの。仮にAPIキーが漏れても他人のデータは読めない。

確認するには左サイドバーの **Table Editor** を開き、4つのテーブルが並んでいて、それぞれに緑の `RLS enabled` バッジが付いていればOK。SQLで確かめるなら `supabase/check_rls.sql` を実行する。

#### 別のプロジェクトからデータを移す場合

以前は復習アプリ専用のプロジェクトを使っていた。そこからデータを移す手順は次のとおり(`supabase/move/`)。

1. **古いプロジェクト**の SQL Editor で `1_export_from_old.sql` を実行し、結果の1セルをコピーする(読むだけで何も変えない)
2. **新しいプロジェクト**で `0004_shared_project.sql` ・`0005_undo_and_exam_dates.sql`・`0006_tag_links.sql`・`0007_subjects.sql` を実行して表を作る
3. 新しいプロジェクトの SQL Editor に `2_import_to_shared.sql` を貼り、メールアドレスと、手順1でコピーした結果の2か所を書き換えて実行する
4. 最後に出る件数が、古いプロジェクトの件数と同じなら完了

プロジェクトが変わるとユーザーIDも変わるので、取り込むときに新しいプロジェクトのアカウントのIDへ付け替えている。2回実行しても重複しない。

#### ステップ3: APIキーを取得して .env.local に設定

1. 左サイドバー下部の **Settings**(歯車) > **API Keys** を開く
2. 以下2つをコピーする
   - **Project URL** — `https://xxxxxxxxxxxx.supabase.co` の形式
     - `Settings > General` または `Settings > API` にある
   - **Publishable key** — `sb_publishable_...` で始まる文字列
     - `API Keys` タブにある。まだ無ければ `Create new API keys` を押して作成する

3. プロジェクトフォルダで `.env.local` を作る

```bash
git clone https://github.com/K-1008/study-scheduler.git
cd study-scheduler
cp .env.local.example .env.local
```

4. `.env.local` をエディタで開き、値を貼り付ける

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxxxxxxxxx
```

> **キーの種類について**: Supabaseには `publishable`(公開可)と `secret`(秘密)の2種類のキーがある。
> - **publishable key** は`NEXT_PUBLIC_`付きでブラウザに配信されるが、それで問題ない。RLSがすべてのクエリを本人のデータに制限するため。
> - **secret key**(`sb_secret_...`)はRLSを**素通り**して全ユーザーのデータを読めてしまうので、**絶対に`NEXT_PUBLIC_`を付けたり、コードにコミットしたりしない**。このアプリでは使わない。
>
> 古い記事では `anon key` / `service_role key` という名前で説明されていることが多い。これらは上の2つのそれぞれの旧称で、2026年末に廃止予定。新規なら新しい方を使う。

`.env.local` は `.gitignore` 済みなのでGitには含まれない。

#### ステップ4: メール確認の設定(任意だが推奨)

デフォルトではサインアップ時に確認メールが飛び、リンクを踏むまでログインできない。自分ひとりで使うなら省略した方が楽。

1. **Authentication** > **Sign In / Providers** > **Email** を開く
2. `Confirm email` を **オフ** にする

オンのままにする場合は、メール内のリンクが `/auth/confirm` に届くよう、**Authentication** > **URL Configuration** で `Site URL` に `http://localhost:3000` を設定しておく。

> 無料枠の組み込みメール送信は1時間あたり数通の制限がある。自分用なのでオフにするのが実用的。

#### ステップ5: 起動

```bash
npm install
npm run dev
```

http://localhost:3000 を開く。`/login` にリダイレクトされるので、`新規登録` でアカウントを作る。

---

## 動作確認の流れ

1. `新規登録` でメールアドレスとパスワードを登録 → ログイン
2. ホーム上部の「今日解いた問題を追加」にタイトルを入れ、出来を選ぶ
3. 「次回は3日後です」と表示され、「すべての項目」に並ぶ
4. 項目名をタップすると復習履歴と、算出された安定度・難易度が見える

Supabase側でも確認できる。**Table Editor** > `study_review_logs` を開くと、いま記録した行が入っているはず。

## トラブルシューティング

| 症状 | 原因と対処 |
|---|---|
| `Invalid API key` | `.env.local` のキーが間違っている。コピー漏れがないか確認し、`npm run dev` を再起動 |
| ログインできるが項目が保存されない | ステップ2のSQLを実行し忘れている。Table Editorでテーブルの有無を確認 |
| 項目を登録しても一覧に出てこない | RLSポリシーが作られていない可能性。SQLを最初から流し直す |
| サインアップ後ログインできない | メール確認が有効なまま。ステップ4で `Confirm email` をオフにするか、確認メールのリンクを踏む |
| `.env.local` を変えても反映されない | 環境変数は起動時に読まれる。devサーバーを一度止めて再起動する |

---

## デプロイは必要か

**必須ではない。** Supabase(DB・認証)は最初からクラウド上にあるので、データはどのみち手元のPCの外に保存される。デプロイするかどうかは「画面をどこから開けるようにするか」だけの違い。

| 使い方 | やること | どこから使えるか | PCの電源 |
|---|---|---|---|
| ローカルのみ | `npm run dev` | そのPCのブラウザだけ | 必要 |
| 同じWi-Fi内のスマホ | `npm run dev -- -H 0.0.0.0` → スマホで `http://<PCのIP>:3000` | 自宅のWi-Fi内だけ | 必要 |
| デプロイ | Vercelにデプロイ | どこからでも(外出先・iPad含む) | 不要 |

PCだけで使うなら`npm run dev`のままでよい。外出先やベッドの中からスマホで復習したくなった時点でデプロイすればいい。あとから移行できるのでいま決める必要はない。

デプロイする場合は、Vercelの環境変数に同じ `NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` を設定し、Supabaseの `Authentication > URL Configuration > Site URL` をVercelのURLに変更する。

## 料金について

このアプリを個人で使う限り、**勝手に課金されることはない**。SupabaseもVercelも、無料枠を超えたら請求が来るのではなく機能が止まる仕組みで、有料化にはカード登録とアップグレード操作が明示的に必要。

**Supabase Free**

| 項目 | 上限 | 個人利用での実際 |
|---|---|---|
| DB容量 | 500 MB | 演習項目と履歴はテキストだけなので、数万件でも数MB程度 |
| 月間アクティブユーザー | 50,000 | 1人 |
| 帯域(egress) | 5 GB/月 | ほぼ影響なし |
| アクティブなプロジェクト数 | 2個 | 別のアプリも作るなら注意 |

**Vercel Hobby** — 非商用の個人利用に限り無料。関数実行100万回/月など、個人の勉強アプリでは到達しない水準。超過時は課金ではなく、30日間その機能が使えなくなる。

**唯一の実務的な注意点**: Supabaseの無料プロジェクトは**1週間まったくアクセスがないと自動的に一時停止**される。試験明けや長期休みで放置すると起きる。データが消えるわけではなく、ダッシュボードから復帰ボタンを押せば戻る。


## デモ用アカウント

README に載せているデモ用アカウントのデータは、`supabase/demo/reset_demo.sql` で入れている。

1. Supabase の **Authentication > Users > Add user** で `demo@example.com` を作る(**Auto Confirm User** にチェック。パスワードは何でもよい)
2. SQL Editor で `supabase/demo/reset_demo.sql` を全文貼り付けて Run する

これでサンプルデータが入り、毎朝4時5分(日本時間)に pg_cron で元に戻るようになる。パスワードを変えられていても、そのときに戻る。データを作り直したいときは `node supabase/demo/generate.mjs > supabase/demo/reset_demo.sql` で生成し直す。
