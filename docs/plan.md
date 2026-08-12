---
name: ToDoガントチャートアプリ
overview: 手書きのToDoガントチャートを、Next.js + Tailwind CSS + Supabaseで構築するダークテーマのWebアプリとして実装する。今日+明日(48時間・30分刻み)のタイムライン上でToDoの時間帯をクリックで割り当て、完了したら論理削除(soft delete)する運用をPC/スマホ/タブレットで共有できるようにする。書き込み系操作はNext.jsのRoute Handler経由でCookie検証を行ってからSupabaseを操作し、パスコートゲートを実効性のあるものにする。
todos:
  - id: scaffold-project
    content: Next.js(TypeScript, App Router) + Tailwind CSSの雛形を作成し、ダークテーマの基本スタイルを設定する
    status: done
  - id: supabase-setup
    content: Supabaseプロジェクトを作成し、todos(completed_at含む)/time_slotsテーブル・インデックス・RLSポリシー・環境変数を設定する。スキーマはSupabase CLIのmigrationとしてリポジトリにコミットする
    status: in_progress
  - id: auth-gate
    content: パスコードログインページ、HMAC署名付きCookieの発行・検証、ログインAPIへの簡易レート制限、middlewareによるアクセスゲートを実装する
    status: pending
  - id: time-utils
    content: タイムゾーンをAsia/Tokyoに固定したタイムライン計算ユーティリティ(96スロット生成、現在スロット判定、過ぎたスロット判定)を実装し、日付境界のユニットテストを書く
    status: pending
  - id: api-routes
    content: todos/time_slotsのCRUD(並べ替え結果の`sort_order`更新、ブロックスライドによる`time_slots.slot_start`の一括更新を含む)をNext.jsのRoute Handlerとして実装し、サーバー側でCookieを検証してからSupabase(service role)を操作する構成にする(Realtime購読のみanon keyでブラウザから直接行う)
    status: pending
  - id: gantt-board
    content: GanttBoardの基本グリッド(sticky header/column、横スクロール)、現在時刻への自動スクロールと「現在時刻に戻る」ボタンを実装する
    status: done
  - id: todo-row-slot-toggle
    content: TodoRow/SlotCellのクリックON/OFFトグル、タグの固定パレットからの色分け表示、過ぎたスロットの警告表示(背景色+枠線パターンなど色以外の視覚属性も併用)を実装する
    status: done
  - id: block-slide
    content: タイムライン上で連続する塗りマス(ブロック)を長押しし、そのままドラッグしてまとめて横スライドできるようにする(UI側はPhase1で実装済み)。永続化のため、ブロック内の各`time_slots`行の`slot_start`を一括更新するRoute Handlerを用意する
    status: in_progress
  - id: todo-reorder
    content: GanttBoard上のToDo行を`@dnd-kit`でドラッグ&ドロップ並べ替えできるようにする(UI側はPhase1で実装済み)。永続化のため`todos`テーブルに並び順カラム(`sort_order`)を追加し、並べ替え時にRoute Handler経由で更新する
    status: in_progress
  - id: add-todo-form
    content: タイトル+タグ入力フォーム(既存タグのサジェスト付き)を、タイムラインの下部に配置して実装する(新規追加時にタイムライン内へ行が足されていく流れと自然につながるようレイアウトを決定)
    status: done
  - id: now-panel
    content: 現在スロットのToDo一覧+直接完了操作ができるNowPanelを実装する(PC/モバイルで表示項目を統一、0件時の空状態ガイダンスを含む)
    status: done
  - id: complete-undo
    content: 完了操作(`completed_at`更新による論理削除、チェックボックスとは視覚的に区別したUI)とUndoトースト(7〜10秒程度)機能を実装する
    status: in_progress
  - id: realtime-sync
    content: データ取得・Realtime購読・楽観的更新を`useTodos`カスタムフックに一元化し、Supabase Realtime購読によるデバイス間の即時データ同期と、タブのフォーカス/可視化復帰時の再フェッチフォールバックを実装する
    status: pending
  - id: midnight-rollover
    content: 深夜0時の日付変更検知による「今日+明日」ウィンドウの再計算・新しい日付分のデータ再フェッチと、現在時刻インジケーターの定期更新を実装する
    status: pending
  - id: responsive-polish
    content: モバイル/タブレットのレスポンシブ調整(タップ領域44px以上の確保、ToDo追加直後の自動スクロール/ハイライトを含む)を行い、Vercelにデプロイする
    status: pending
isProject: false
---


# ToDoガントチャートアプリ 実装計画

> この計画は、UI/UXデザイナー視点とエンジニア視点のレビューを踏まえた修正版です。主な変更点は「完了操作の論理削除(soft delete)化」「書き込みをRoute Handler経由にしてパスコートゲートを実効化」「タイムゾーン/深夜ロールオーバー処理の明確化」「警告色とタグ色の衝突回避」「96スロットのナビゲーション支援」です。
>
> 追記: Phase1(画面土台)の実機確認フィードバックを踏まえ、AddTodoFormをタイムライン下部へ配置し、ToDo行を`@dnd-kit`でドラッグ&ドロップ並べ替えできるようにする変更を追加しました(`todos`テーブルへの`sort_order`列追加が必要)。
>
> 追記2: タイムライン上で連続する塗りマス(ブロック)を長押しでまとめて横スライドできる機能を追加しました。個別スロットのON/OFFトグルに加え、すでに割り当て済みのブロックを丸ごと別の時間帯へ移動する操作をサポートします。
>
> 追記3: Phase1の追加ToDo後ハイライト/現在時刻への自動スクロールと`sortOrder`対応を完了しました。Supabase CLI設定・初回migration・環境変数テンプレートは作成済みで、ローカルDBへの適用確認(Docker/Podman)とリモートプロジェクトへの反映を残しています。

## 全体アーキテクチャ

```mermaid
flowchart LR
    subgraph devices [PC / \u30b9\u30de\u30db / \u30bf\u30d6\u30ec\u30c3\u30c8]
        Browser
    end
    Browser -->|"HTTPS (ページ取得 + CRUD API)"| NextApp["Next.js App (Vercel)"]
    NextApp -->|"passcode cookie検証(HMAC署名)"| Middleware[Middleware]
    NextApp -->|"検証済みリクエストのみ書き込み"| Supabase["Supabase (PostgreSQL)"]
    Browser -->|"Realtime購読(anon key, 読み取りのみ)"| Supabase
```

- **フロントエンド**: Next.js (App Router) + TypeScript + Tailwind CSS、ダークモード基調+アクセントカラーのSaaS風デザイン。ToDo行の並べ替えUIには`@dnd-kit`(core/sortable/utilities)を使用し、マウス・タッチ双方に対応する
- **データ**: Supabase (PostgreSQL) にToDoと時間スロットを保存、Supabase Realtimeでデバイス間の即時反映
- **アクセス制御**: 固定パスコードによるゲート(Supabase Authは使わない)。ログイン成功時にHMAC署名付きCookie(`httpOnly`/`secure`/`sameSite=strict`)を発行し、以降はNext.js middlewareでCookieを検証。**書き込み系操作(insert/update/delete)は必ずRoute Handlerを経由し、サーバー側で再度Cookieを検証してからSupabaseを操作する**(ブラウザからのanon key直書き込みは行わない)。Realtime購読(読み取り専用)のみブラウザから直接anon keyで行う
- **デプロイ**: Vercelにホスティングし、1つのURLをPC/スマホ/タブレットからブックマークして使う。Supabase無料プランは一定期間アクセスが無いと自動一時停止するため、READMEにその旨を明記する(必要なら軽量なヘルスチェックpingの追加を検討)

## データモデル (Supabase)

- `todos`
  - `id` uuid (pk)
  - `title` text not null
  - `tags` text[] default `{}`
  - `completed_at` timestamptz null — 完了は論理削除(このカラムを更新するだけ)。一覧表示は`completed_at is null`でフィルタし、Undoは`null`に戻すだけで済む
  - `created_at` timestamptz default now()
  - `sort_order` double precision not null — GanttBoard上でのドラッグ&ドロップ並べ替え結果を保持する。新規作成時は採番(既存の最大値+1)し、並べ替え時は移動先の前後2件の中間値を採番することで、並べ替えのたびに全件を振り直さずに済むようにする
  - `sort_order`に単独インデックスを追加(一覧表示時の並び替えクエリを高速化)
- `time_slots`
  - `id` uuid (pk)
  - `todo_id` uuid references `todos(id)` on delete cascade
  - `slot_start` timestamptz not null (30分単位の開始時刻)
  - unique制約 `(todo_id, slot_start)` — 同じToDoの同一スロット重複トグルを防止。**別のToDo**なら同じ`slot_start`を持てる(重複割り当て許可の要件を満たす)
  - `slot_start`に単独インデックスを追加(「今日+明日ウィンドウの全スロット取得」という主要クエリの範囲検索を高速化)
- RLS: 読み取り(Realtime含む)はanon roleに許可するが、書き込み(insert/update/delete)はanon roleには許可せず、service roleを使うRoute Handler経由のみに限定する。これによりパスコートゲートの実効性を確保する
- スキーマ変更はSupabase CLIの`supabase/migrations`としてリポジトリにコミットし、再現性を担保する

タイムラインの「今日+明日」ウィンドウはテーブルに保存せず、表示時に現在時刻(**Asia/Tokyo固定**)から動的に計算する。

## 主要コンポーネント構成

- `middleware.ts`: Cookie未設定/署名不正時は`/login`へリダイレクト
- `app/login/page.tsx`: パスコード入力フォーム → API Route で検証・簡易レート制限を行いHMAC署名Cookieを発行
- `app/api/todos/route.ts`, `app/api/time-slots/route.ts`: todos/time_slotsのCRUDを行うRoute Handler。リクエストごとにCookieを検証してからservice roleでSupabaseを操作
- `app/page.tsx`: メインダッシュボード(サーバーで初期データ取得)
- `lib/hooks/useTodos.ts`: データ取得・Realtime購読・楽観的更新(失敗時ロールバック+トースト通知)を一元管理するカスタムフック。Realtime購読はこの1箇所のみに集約する
- `components/GanttBoard.tsx`: 横スクロールコンテナ(sticky header行+sticky左列)+「現在時刻に戻る」ボタン。`@dnd-kit`の`DndContext`/`SortableContext`でToDo行のドラッグ&ドロップ並べ替えを扱い、並べ替え確定時に新しい順序を`sort_order`更新としてRoute Handlerへ送る。状態は`useTodos`から取得する表示側に徹する
- `components/NowPanel.tsx`: 現在のスロットに割り当てられた全ToDoを一覧表示し、直接完了操作可能。0件時は空状態ガイダンスを表示。PC/モバイルで表示項目(タイトル・タグ・終了時刻)を統一
- `components/TodoRow.tsx` / `components/SlotCell.tsx`: 行ごとのToDo表示、並べ替え用ドラッグハンドル、30分スロットのクリックON/OFF、過ぎたスロットの警告表示(背景色+枠線パターン)。塗りマスを長押し(既定400ms)するとその行の連続ブロックをまとめて掴み、ドラッグで横スライドして移動先をプレビュー表示できる(移動が発生しなかった場合は通常のクリックトグルとして扱う)
- `components/AddTodoForm.tsx`: タイトル+タグ入力、既存タグのサジェスト、自由入力可。GanttBoardの直下(画面最下部)に配置し、追加成功時は該当行をハイライトし現在時刻列付近まで自動スクロール
- `lib/time.ts`: タイムライン計算(Asia/Tokyo固定、96スロット生成、現在スロット判定、過ぎたスロット判定)。ユニットテスト(Vitest等)を用意する
- `lib/colors.ts`: タグ文字列 → 色を、ダークテーマで視認性・弁別性を確認済みの固定パレット(8〜12色程度)から巡回的に割り当てる関数(ハッシュの生RGB変換はしない)
- `lib/supabase/client.ts`: ブラウザ用Supabaseクライアント(anon key、Realtime購読専用)
- `lib/supabase/server.ts`: サーバー用Supabaseクライアント(service role、Route Handler内でのみ使用)

## 主要インタラクション

- **スロットクリック**: クライアントで即座にUIへ反映(楽観的更新)→ Route Handler経由で`time_slots`へinsert/delete → 失敗時はロールバック+トースト通知。飛び離れた複数スロットも同一`todo_id`に紐付け可能
- **重複許可**: 別のToDo行が同じ`slot_start`を持てるため、Gantt上では単純に各行が独立して塗られる(特別な重ね合わせUIは不要)
- **完了**: 完了専用のボタン(通常のチェックボックスとは異なる見た目・アイコン)を押下すると`todos.completed_at`を更新(論理削除)。関連`time_slots`は残したまま一覧から除外する。7〜10秒程度のUndoトースト(例: `sonner`ライブラリ)を表示し、期間内は`completed_at`を`null`に戻すだけで復元できる
- **過ぎたスロット**: `slot_start + 30min < now()`かつToDoが未完了ならセルを警告色(赤系)+枠線パターンで表示し、タグの自動配色と混同しないようにする。自動削除はしない
- **ナビゲーション支援**: sticky headerに「現在時刻に戻る」ボタンを設置し、96スロット中どこを見ているか見失っても即座に戻れるようにする
- **ToDo行の並べ替え**: 各行の左端のドラッグハンドルを掴んでドラッグすると行の順序を入れ替えられる(`@dnd-kit`、マウス・タッチ両対応)。並べ替え確定時に新しい`sort_order`をRoute Handler経由で更新し、他デバイスにもRealtimeで反映する
- **ブロックのスライド移動**: 塗りマスを長押しすると、そこから連続する塗りマスのブロック全体を掴んで横方向にスライドできる。長押し確定前に一定距離動いた場合は横スクロールの意図とみなしキャンセルする(通常のスクロール操作を妨げない)。移動確定時は元のブロックの`time_slots`を削除し、新しい位置に一括で作り直す(=`slot_start`の一括更新)
- **モバイル**: PCと同じグリッドレイアウトを維持し、行コンテナを横スクロール可能にする。マウント時とToDo追加直後に現在時刻の列までスクロール。タップ領域は44px×44px以上を確保する
- **日付ロールオーバー**: タイムラインはstateに保存せず都度計算するため、日付が変わればウィンドウ計算自体は自動的にスライドする。ただし表示に必要な新しい日付分の`time_slots`データは未取得のため、日付変更を検知した時点で当該範囲を明示的に再フェッチする。あわせて1分ごとのインターバルで「現在時刻インジケーター」を更新する
- **Realtimeの信頼性確保**: WebSocket切断(タブのバックグラウンド化等)からの復帰を`visibilitychange`/`focus`イベントで検知し、全件再フェッチを行うフォールバックを備える(Realtimeは高速な差分反映、再フェッチは整合性担保という役割分担)

## 実装ステップ (todos参照)

1. Next.js + TypeScript + Tailwindの雛形作成、ダークテーマ基本スタイル
2. Supabaseプロジェクト作成、テーブル(`completed_at`含む)/インデックス/RLS/環境変数の設定、migration管理の整備
3. パスコードログイン + HMAC署名Cookie + レート制限 + middlewareによるアクセスゲート実装
4. タイムライン計算ユーティリティ(`lib/time.ts`、Asia/Tokyo固定)実装 + ユニットテスト
5. todos/time_slots用Route Handler実装(Cookie検証 + service role操作)
6. GanttBoardの基本グリッド(sticky header/column、横スクロール)、現在時刻への自動スクロール・「現在時刻に戻る」ボタン、`@dnd-kit`によるToDo行のドラッグ&ドロップ並べ替え(UI)を実装
7. TodoRow / SlotCellのクリックトグル、固定パレットによるタグ色分け、警告表示(色+枠線)実装、塗りマスの長押しによるブロックスライド(UI)実装
8. AddTodoForm(タイトル+タグ、既存タグサジェスト、追加後の自動フォーカス)をタイムライン下部に実装
9. NowPanel(現在スロットの一覧+完了操作+空状態)実装、PC/モバイルの表示統一
10. 完了(`completed_at`論理削除)+Undoトースト実装
11. `useTodos`フックへのデータ取得/楽観的更新の一元化 + Supabase Realtime購読 + フォーカス復帰時再フェッチフォールバック実装(ToDo並べ替えの`sort_order`更新、ブロックスライドの`slot_start`一括更新も含む)
12. GanttBoardの自動スクロール・「現在時刻に戻る」ボタンの細部調整(基本実装はステップ6で完了済み)
13. 深夜ロールオーバー(ウィンドウ再計算+新日付データ再フェッチ)・現在時刻インジケーター定期更新実装
14. レスポンシブ最終調整(タップ領域確保等) + Vercelへデプロイ

## 今回は採用しない・将来検討する項目(過剰設計を避けるための判断)

- **パスコードのJWT化+RLSクレーム検証**: Route Handler経由での書き込み集約で十分に安全性を確保できるため、個人〜少人数ツールの現段階ではオーバースペックと判断し採用しない
- **タイムラインのミニマップ/縮小全体図UI**: 「現在時刻に戻る」ボタンで大部分の迷子問題は解消できるため、まずはボタンのみで様子を見る
- **タグ名の表記ゆれ自動正規化(類似度チェック)**: 初期リリースでは対応せず、実運用で問題が顕在化したら追加を検討する
- **モバイルの「>>」アイコン・ハンバーガーメニュー**: 用途が未定義でありMVPの複雑化を招くため、初期実装では設けない。将来的にメニューが必要になった時点で役割を定義してから追加する

## 未確定・実装時に判断する細部

- Undoトーストの具体的な表示秒数(7〜10秒の範囲で調整)
- ブロックスライドの長押し確定時間(現在400ms)・キャンセル判定距離(現在8px)の具体的な値(実機でのタップ/クリック操作感を見ながら調整)
- タグの固定配色パレットの具体的な色数・彩度・明度(ダークテーマでの視認性を実機確認しながら調整)
- Supabase無料プランの自動一時停止への対処(READMEに明記のみとするか、Vercel Cronでの軽量ヘルスチェックpingまで実装するか)
