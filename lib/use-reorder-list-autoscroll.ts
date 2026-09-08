"use client";

import { useEffect, type RefObject } from "react";
import { ROW_HEIGHT_PX } from "@/lib/layout";

/** 画面上で見えているガント端から、この距離に入ったら自動スクロールする */
const EDGE_PX = 64;
const MIN_SPEED = 1.4;
const MAX_SPEED = 10;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function readClientY(event: Event): number | null {
  if ("clientY" in event && typeof (event as PointerEvent).clientY === "number") {
    return (event as PointerEvent).clientY;
  }
  if ("touches" in event) {
    const touch = (event as TouchEvent).touches[0] ?? (event as TouchEvent).changedTouches[0];
    if (touch) return touch.clientY;
  }
  return null;
}

/**
 * 下方向の終端。stickyな時刻軸のoffsetTopはスクロールで縮むので使わない。
 * 開始時のレイアウト高さとscrollHeightの大きい方を固定し、transformで伸びても追従しない。
 */
function getListMaxTop(container: HTMLElement) {
  const inner = container.firstElementChild as HTMLElement | null;
  const layoutMax = (inner?.offsetHeight ?? 0) - container.clientHeight;
  const nativeMax = container.scrollHeight - container.clientHeight;
  return Math.max(0, layoutMax, nativeMax);
}

/**
 * 並べ替え中、見える上下端でガント一覧を端まで自動スクロールする。
 * ガントが画面外にはみ出しているときだけ、ガントが見える範囲でページも動かす。
 * ホイールはブラウザ標準のまま使う。ページ位置は固定しない。
 */
export function useReorderListAutoScroll(
  containerRef: RefObject<HTMLElement | null>,
  active: boolean,
  pointerYRef: RefObject<number | null>,
) {
  useEffect(() => {
    if (!active) return;
    const container = containerRef.current;
    if (!container) return;

    const previousOverflowAnchor = container.style.overflowAnchor;
    container.style.overflowAnchor = "none";
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    const lockedLeft = container.scrollLeft;
    const maxTop = getListMaxTop(container);
    let rafId = 0;

    const trackPointer = (event: Event) => {
      const y = readClientY(event);
      if (y != null) pointerYRef.current = y;
    };

    const tick = () => {
      const pointerY = pointerYRef.current;
      if (pointerY != null) {
        const rect = container.getBoundingClientRect();
        const visibleTop = Math.max(rect.top, 0);
        const visibleBottom = Math.min(rect.bottom, window.innerHeight);
        const visibleHeight = visibleBottom - visibleTop;
        const edge = Math.min(EDGE_PX, Math.max(ROW_HEIGHT_PX / 2, visibleHeight / 3));

        let dy = 0;
        if (visibleHeight > edge) {
          if (pointerY <= visibleTop + edge) {
            const t = clamp((visibleTop + edge - pointerY) / edge, 0, 1);
            dy = -(MIN_SPEED + (MAX_SPEED - MIN_SPEED) * t);
          } else if (pointerY >= visibleBottom - edge) {
            const t = clamp((pointerY - (visibleBottom - edge)) / edge, 0, 1);
            dy = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * t;
          }
        }

        if (dy !== 0) {
          const canScrollList =
            (dy < 0 && container.scrollTop > 0) || (dy > 0 && container.scrollTop < maxTop);
          if (canScrollList) {
            container.scrollTop = clamp(container.scrollTop + dy, 0, maxTop);
          }

          if (dy < 0 && rect.top < 0) {
            window.scrollBy(0, Math.max(dy, rect.top));
          } else if (dy > 0 && rect.bottom > window.innerHeight) {
            window.scrollBy(0, Math.min(dy, rect.bottom - window.innerHeight));
          }
        }
      }

      if (container.scrollLeft !== lockedLeft) {
        container.scrollLeft = lockedLeft;
      }
      rafId = requestAnimationFrame(tick);
    };

    document.addEventListener("pointermove", trackPointer, { capture: true, passive: true });
    document.addEventListener("touchmove", trackPointer, { capture: true, passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      document.removeEventListener("pointermove", trackPointer, true);
      document.removeEventListener("touchmove", trackPointer, true);
      cancelAnimationFrame(rafId);
      container.style.overflowAnchor = previousOverflowAnchor;
      container.scrollLeft = lockedLeft;
    };
  }, [active, containerRef, pointerYRef]);
}
