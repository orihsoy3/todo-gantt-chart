# ToDoガントチャートアプリ

手書きのToDoガントチャートをWeb上で作成・運用できるアプリ。Next.js + Tailwind CSS + Supabaseで構築し、PC・スマホ・タブレットのどの端末からも同じデータを見られるようにする。

## 現在の実装状況

Phase 1(画面土台)まで実装済み。仮データ(`lib/mock-data.ts`)を用いて、ヘッダー・ToDo追加フォーム・今やることパネル・タイムライン(GanttBoard)をPC/モバイルで確認できる。Supabaseのローカル設定と初回migrationは用意済みだが、アプリ接続・認証・Route Handler・Realtime同期は未実装で、状態はブラウザのメモリ上のみ(リロードで初期化される)。

## セットアップ

```bash
npm install
npm run dev
```

<http://localhost:3000> をブラウザで開くと画面を確認できる。

## Supabase

Supabase CLIの設定と初回migrationは`supabase/`で管理する。ローカル環境にはDocker
DesktopまたはPodmanが必要。

```bash
npm run db:start
npm run db:reset
npm run db:status
```

`npm run db:status`に表示されたURL・anon key・service role keyを`.env.example`にならって
`.env.local`へ設定する。service role keyはサーバー専用で、ブラウザへ公開しない。

リモートプロジェクトへ反映する場合は、Supabaseでプロジェクトを作成したあとに次を実行する。

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
```

本番の環境変数にはリモートプロジェクトの値を設定する。Supabase無料プランは未使用期間が
続くとプロジェクトが一時停止する場合があるため、再開直後は接続可能になるまで待つ。

## ドキュメント

- 図解(グループワーク共有用): [docs/explainer/index.html](docs/explainer/index.html)
- 実装計画: [docs/plan.md](docs/plan.md)
- ワイヤーフレーム(低解像度UI設計図):
  - [PC・タブレット向け](docs/wireframes/wireframe-desktop.png)
  - [スマホ向け](docs/wireframes/wireframe-mobile.png)
