---
name: ToDoガントチャートアプリ
overview: 手書きのToDoガントチャートを、Next.js + Tailwind CSS + Supabaseで構築するダークテーマのWebアプリとして実装する。今日+明日(48時間・30分刻み)のタイムライン上でToDoの時間帯をクリックで割り当て、完了したら削除する運用をPC/スマホ/タブレットで共有できるようにする。
todos:
  - id: scaffold-project
    content: Next.js(TypeScript, App Router) + Tailwind CSSの雛形を作成し、ダークテーマの基本スタイルを設定する
    status: pending
  - id: supabase-setup
    content: Supabaseプロジェクトを作成し、todos/time_slotsテーブル・RLSポリシー・環境変数を設定する
    status: pending
  - id: auth-gate
    content: パスコードログインページとmiddlewareによるCookieベースのアクセスゲートを実装する
    status: pending
  - id: time-utils
    content: タイムライン計算ユーティリティ(96スロット生成、現在スロット判定、過ぎたスロット判定)を実装する
    status: pending
  - id: gantt-board
    content: GanttBoard(sticky header/column、横スクロール、現在時刻への自動スクロール)を実装する
    status: pending
  - id: todo-row-slot-toggle
    content: TodoRow/SlotCellのクリックON/OFFトグルとタグの自動色分け表示を実装する
    status: pending
  - id: add-todo-form
    content: タイトル+タグ入力フォーム(既存タグのサジェスト付き)を実装する
    status: pending
  - id: now-panel
    content: 現在スロットのToDo一覧+直接完了操作ができるNowPanelを実装する
    status: pending
  - id: complete-undo
    content: 完了ボタンでの即時削除とUndoトースト機能を実装する
    status: pending
  - id: realtime-sync
    content: Supabase Realtime購読によるデバイス間の即時データ同期を実装する
    status: pending
  - id: midnight-rollover
    content: 深夜0時の自動ウィンドウスライドと現在時刻インジケーターの定期更新を実装する
    status: pending
  - id: responsive-polish
    content: モバイル/タブレットのレスポンシブ調整を行い、Vercelにデプロイする
    status: pending
isProject: false
---


# ToDoガントチャートアプリ 実装計画

## 全体アーキテクチャ

```mermaid
flowchart LR
    subgraph devices [PC / \u30b9\u30de\u30db / \u30bf\u30d6\u30ec\u30c3\u30c8]
        Browser
    end
    Browser -->|"HTTPS"| NextApp["Next.js App (Vercel)"]
    NextApp -->|"passcode cookie check"| Middleware[Middleware]
    NextApp <-->|"CRUD + Realtime"| Supabase["Supabase (PostgreSQL)"]
```

- **フロントエンド**: Next.js (App Router) + TypeScript + Tailwind CSS、ダークモード基調+アクセントカラーのSaaS風デザイン
- **データ**: Supabase (PostgreSQL) にToDoと時間スロットを保存、Supabase Realtimeでデバイス間の即時反映
- **アクセス制御**: 固定パスコードによるゲート(Supabase Authは使わない)。ログイン成功時にCookieを発行し、以降はNext.js middlewareでCookieを検証
- **デプロイ**: Vercelにホスティングし、1つのURLをPC/スマホ/タブレットからブックマークして使う

## データモデル (Supabase)

- `todos`
  - `id` uuid (pk)
  - `title` text not null
  - `tags` text[] default `{}`
  - `created_at` timestamptz default now()
- `time_slots`
  - `id` uuid (pk)
  - `todo_id` uuid references `todos(id)` on delete cascade
  - `slot_start` timestamptz not null (30分単位の開始時刻)
  - unique制約 `(todo_id, slot_start)` — 同じToDoの同一スロット重複トグルを防止。**別のToDo**なら同じ`slot_start`を持てる(重複割り当て許可の要件を満たす)
- RLS: 個人用ツールのため anon roleに対してread/writeを許可するシンプルなポリシーを設定し、実際の保護はアプリ側のパスコートゲートで行う(トレードオフとして計画に明記)

タイムラインの「今日+明日」ウィンドウはテーブルに保存せず、表示時に現在時刻から動的に計算する(深夜0時の自動スライドを自然に実現)。

## 主要コンポーネント構成

- `middleware.ts`: Cookie未設定時は`/login`へリダイレクト
- `app/login/page.tsx`: パスコード入力フォーム → API Route で検証しCookie発行
- `app/page.tsx`: メインダッシュボード(サーバーで初期データ取得)
- `components/GanttBoard.tsx`: 全体のステート管理・Supabase Realtime購読・横スクロールコンテナ(sticky header行+sticky左列)
- `components/NowPanel.tsx`: 現在のスロットに割り当てられた全ToDoを一覧表示し、直接完了操作可能
- `components/TodoRow.tsx` / `components/SlotCell.tsx`: 行ごとのToDo表示、30分スロットのクリックON/OFF、過ぎたスロットの色分け
- `components/AddTodoForm.tsx`: タイトル+タグ入力、既存タグのサジェスト、自由入力可
- `lib/time.ts`: タイムライン計算(96スロット生成、現在スロット判定、過ぎたスロット判定)
- `lib/colors.ts`: タグ文字列 → 色のハッシュ関数
- `lib/supabase/client.ts`: ブラウザ用Supabaseクライアント(anon key)

## 主要インタラクション

- **スロットクリック**: `time_slots`へinsert/deleteでON/OFFトグル。飛び離れた複数スロットも同一`todo_id`に紐付け可能
- **重複許可**: 別のToDo行が同じ`slot_start`を持てるため、Gantt上では単純に各行が独立して塗られる(特別な重ね合わせUIは不要)
- **完了**: 完了ボタン押下で即時削除(todos行を削除、関連time_slotsもcascade削除)。数秒間のUndoトースト(例: `sonner`ライブラリ)を表示し、期間内は削除を取り消せる
- **過ぎたスロット**: `slot_start + 30min < now()`かつToDoが未完了ならセルを警告色(赤系)で表示。自動削除はしない
- **モバイル**: PCと同じグリッドレイアウトを維持し、行コンテナを横スクロール可能にする。マウント時に現在時刻の列までスクロール
- **日付ロールオーバー**: タイムラインはstateに保存せず都度計算するため、日付が変われば自動的に「今日+明日」がスライドする。1分ごとのインターバルで「現在時刻インジケーター」を更新

## 実装ステップ (todos参照)

1. Next.js + TypeScript + Tailwindの雛形作成、ダークテーマ基本スタイル
2. Supabaseプロジェクト作成、テーブル/RLS/環境変数の設定
3. パスコードログイン + middlewareによるアクセスゲート実装
4. タイムライン計算ユーティリティ(`lib/time.ts`)実装
5. GanttBoard(sticky header/column、横スクロール、自動スクロール)実装
6. TodoRow / SlotCellのクリックトグル、タグ色分け表示実装
7. AddTodoForm(タイトル+タグ、既存タグサジェスト)実装
8. NowPanel(現在スロットの一覧+完了操作)実装
9. 完了/削除+Undoトースト実装
10. Supabase Realtime購読によるデバイス間即時同期実装
11. 深夜ロールオーバー・現在時刻インジケーターの定期更新実装
12. レスポンシブ最終調整 + Vercelへデプロイ

## 未確定・実装時に判断する細部

- Undoトーストの具体的な表示秒数(デフォルト5秒程度を想定)
- タグの色ハッシュ関数の具体的な配色パレット(ダークテーマに映える彩度・明度に調整)
