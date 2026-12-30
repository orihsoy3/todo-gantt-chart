# ToDoガントチャートアプリ

手書きのToDoガントチャートをWeb上で作成・運用できるアプリ。Next.js + Tailwind CSS + Supabaseで構築し、PC・スマホ・タブレットのどの端末からも同じデータを見られるようにする。

## 現在の実装状況

画面土台、Supabase永続化、パスコード認証を実装済み。Todoの追加・完了/未完了・並び替えと、タイムラインのマス変更・ブロック移動はRoute Handler経由で保存される。ヘッダーの ON/OFF スイッチで仕事用とプライベート用を切り替えられ、ToDoと時間枠はモードごとに独立して保存される。同じブラウザでは最後に選んだモードを記憶する。Realtime同期は未実装（ページ読み込み時の取得で十分）。

## セットアップ

```bash
npm install
npm run dev
```

<http://localhost:3000> を開くと `/login` へ誘導される。`.env.local` の `APP_PASSCODE` を入力するとダッシュボードへ入れる。

## 環境変数

`.env.example` を参考に `.env.local`（および Vercel）へ設定する。

- `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — ブラウザ向け（Realtime読み取り専用）
- `SUPABASE_SECRET_KEY` — サーバー専用（Route Handlerからの書き込み用）。`NEXT_PUBLIC_` を付けず、ブラウザへ公開しない
- `APP_PASSCODE` — ログイン用パスコード
- `SESSION_SECRET` — Cookie署名用の長いランダム文字列

## Supabase

Supabase CLIの設定と初回migrationは`supabase/`で管理する。ローカル環境にはDocker
DesktopまたはPodmanが必要。

```bash
npm run db:start
npm run db:reset
npm run db:status
```

ローカルSupabaseを使う場合は`npm run db:status`のURLとキーを設定する。リモートプロジェクトでは
Dashboardの **Settings > API Keys** から publishable / secret キーを取得する（旧 anon / service_role は使わない）。

`todos.mode` は `'on'`（仕事用）または `'off'`（プライベート用）。既存データは migration 適用時にすべて `'on'` になる。時間枠は `todo_id` 経由でモードに属する。

リモートへスキーマを反映する場合:

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
```

本番の環境変数にはリモートプロジェクトの値を設定する。Supabase無料プランは未使用期間が
続くとプロジェクトが一時停止する場合があるため、再開直後は接続可能になるまで待つ。

書き込み用Route Handlerは`lib/supabase/server.ts`のサーバー専用クライアントだけを使用し、
`SUPABASE_SECRET_KEY`をブラウザへ渡さない。RLSではpublishable key（anon相当）にSELECTのみを
許可している。ページアクセスと CRUD API は HMAC 署名付き Cookie で保護する。

## ドキュメント

- 図解(グループワーク共有用): [docs/explainer/index.html](docs/explainer/index.html)
- 実装計画: [docs/plan.md](docs/plan.md)
- ワイヤーフレーム(低解像度UI設計図):
  - [PC・タブレット向け](docs/wireframes/wireframe-desktop.png)
  - [スマホ向け](docs/wireframes/wireframe-mobile.png)
