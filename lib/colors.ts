/**
 * タグ文字列 → 色を、ダークテーマで視認性を確認済みの固定パレットから
 * 巡回的に割り当てる。警告色(rose系)はスロットの「過ぎたのに未完了」表示専用に
 * 予約し、タグパレットからは除外して衝突を避ける。
 */

export type TagColor = {
  name: string;
  /** 凡例のドット */
  swatch: string;
  /** 塗りつぶし済みスロットの背景 */
  cell: string;
  /** 塗りつぶし済みスロットの枠線 */
  border: string;
  /** バッジ等のテキスト色 */
  text: string;
  /** バッジの背景 */
  badgeBg: string;
};

export const TAG_PALETTE: TagColor[] = [
  {
    name: "indigo",
    swatch: "bg-indigo-400",
    cell: "bg-indigo-400/25",
    border: "border-indigo-400/60",
    text: "text-indigo-200",
    badgeBg: "bg-indigo-400/15",
  },
  {
    name: "emerald",
    swatch: "bg-emerald-400",
    cell: "bg-emerald-400/25",
    border: "border-emerald-400/60",
    text: "text-emerald-200",
    badgeBg: "bg-emerald-400/15",
  },
  {
    name: "amber",
    swatch: "bg-amber-400",
    cell: "bg-amber-400/25",
    border: "border-amber-400/60",
    text: "text-amber-200",
    badgeBg: "bg-amber-400/15",
  },
  {
    name: "sky",
    swatch: "bg-sky-400",
    cell: "bg-sky-400/25",
    border: "border-sky-400/60",
    text: "text-sky-200",
    badgeBg: "bg-sky-400/15",
  },
  {
    name: "fuchsia",
    swatch: "bg-fuchsia-400",
    cell: "bg-fuchsia-400/25",
    border: "border-fuchsia-400/60",
    text: "text-fuchsia-200",
    badgeBg: "bg-fuchsia-400/15",
  },
  {
    name: "lime",
    swatch: "bg-lime-400",
    cell: "bg-lime-400/25",
    border: "border-lime-400/60",
    text: "text-lime-200",
    badgeBg: "bg-lime-400/15",
  },
  {
    name: "orange",
    swatch: "bg-orange-400",
    cell: "bg-orange-400/25",
    border: "border-orange-400/60",
    text: "text-orange-200",
    badgeBg: "bg-orange-400/15",
  },
  {
    name: "cyan",
    swatch: "bg-cyan-400",
    cell: "bg-cyan-400/25",
    border: "border-cyan-400/60",
    text: "text-cyan-200",
    badgeBg: "bg-cyan-400/15",
  },
];
