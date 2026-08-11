# ToDoガントチャートアプリ

手書きのToDoガントチャートをWeb上で作成・運用できるアプリ。Next.js + Tailwind CSS + Supabaseで構築し、PC・スマホ・タブレットのどの端末からも同じデータを見られるようにする。

## 現在の実装状況

Phase 1(画面土台)まで実装済み。仮データ(`lib/mock-data.ts`)を用いて、ヘッダー・ToDo追加フォーム・今やることパネル・タイムライン(GanttBoard)をPC/モバイルで確認できる。Supabase接続・認証・Route Handler・Realtime同期は未実装で、状態はブラウザのメモリ上のみ(リロードで初期化される)。

## セットアップ

```bash
npm install
npm run dev
```

<http://localhost:3000> をブラウザで開くと画面を確認できる。

## ドキュメント

- 図解(グループワーク共有用): [docs/explainer/index.html](docs/explainer/index.html)
- 実装計画: [docs/plan.md](docs/plan.md)
- ワイヤーフレーム(低解像度UI設計図):
  - [PC・タブレット向け](docs/wireframes/wireframe-desktop.png)
  - [スマホ向け](docs/wireframes/wireframe-mobile.png)
