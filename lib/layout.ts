/** GanttBoardのグリッド寸法。スロット幅・行の高さは44px(タップ領域の目安)に統一する。 */
// ToDoタイトルを8文字程度まで視認できるよう、並べ替えハンドル・完了ボタンを差し引いても
// 十分な幅を確保する
export const LABEL_WIDTH_PX = 196;
export const SLOT_WIDTH_PX = 44;
export const ROW_HEIGHT_PX = 44;

/** ダッシュボード全体の最大幅(旧 max-w-5xl=1024 に、見える30分枠を1つ足す) */
export const DASHBOARD_MAX_WIDTH_PX = 1024 + SLOT_WIDTH_PX;

/**
 * ガントのスクロール領域に収める行数目安。
 * 上下の時刻軸も含むため、実際に見えるToDo行数はやや少なくなる。
 */
export const GANTT_VIEWPORT_ROWS = 17;
