/**
 * タグ文字列 → 色を、ライトテーマで視認性・弁別性を確認しやすい固定パレットから
 * 巡回的に割り当てる。警告色(赤系)とアクセント紫は使わず、淡めの背景+濃い文字にする。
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
    name: "blue",
    swatch: "bg-blue-500",
    cell: "bg-blue-100",
    border: "border-blue-300",
    text: "text-blue-800",
    badgeBg: "bg-blue-50",
  },
  {
    name: "teal",
    swatch: "bg-teal-500",
    cell: "bg-teal-100",
    border: "border-teal-300",
    text: "text-teal-800",
    badgeBg: "bg-teal-50",
  },
  {
    name: "green",
    swatch: "bg-green-500",
    cell: "bg-green-100",
    border: "border-green-300",
    text: "text-green-800",
    badgeBg: "bg-green-50",
  },
  {
    name: "amber",
    swatch: "bg-amber-500",
    cell: "bg-amber-100",
    border: "border-amber-300",
    text: "text-amber-900",
    badgeBg: "bg-amber-50",
  },
  {
    name: "sky",
    swatch: "bg-sky-500",
    cell: "bg-sky-100",
    border: "border-sky-300",
    text: "text-sky-800",
    badgeBg: "bg-sky-50",
  },
  {
    name: "lime",
    swatch: "bg-lime-500",
    cell: "bg-lime-100",
    border: "border-lime-300",
    text: "text-lime-900",
    badgeBg: "bg-lime-50",
  },
  {
    name: "orange",
    swatch: "bg-orange-500",
    cell: "bg-orange-100",
    border: "border-orange-300",
    text: "text-orange-900",
    badgeBg: "bg-orange-50",
  },
  {
    name: "cyan",
    swatch: "bg-cyan-500",
    cell: "bg-cyan-100",
    border: "border-cyan-300",
    text: "text-cyan-800",
    badgeBg: "bg-cyan-50",
  },
];
