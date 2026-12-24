"use client";

import { useEffect, useEffectEvent, useRef, useState, type PointerEvent, type RefObject } from "react";

type View = { scale: number; x: number; y: number };
type Point = { x: number; y: number };

const REST: View = { scale: 1, x: 0, y: 0 };
const MAX_SCALE = 6;
const TAP_SCALE = 2.5;
const SWIPE_PX = 60;
const TAP_MS = 300;

/** Keeps the picture from being dragged out of sight. */
function clamp(box: HTMLDivElement | null, img: HTMLImageElement | null, { scale, x, y }: View): View {
  if (box === null || img === null || img.naturalWidth === 0 || scale <= 1) return REST;
  const fit = Math.min(box.clientWidth / img.naturalWidth, box.clientHeight / img.naturalHeight);
  const limitX = Math.max(0, (img.naturalWidth * fit * scale - box.clientWidth) / 2);
  const limitY = Math.max(0, (img.naturalHeight * fit * scale - box.clientHeight) / 2);
  return { scale, x: Math.min(limitX, Math.max(-limitX, x)), y: Math.min(limitY, Math.max(-limitY, y)) };
}

/** Wheel, drag, pinch and double-tap zoom for one picture that is fitted inside `stage`. */
export function useZoom(stage: RefObject<HTMLDivElement | null>, image: RefObject<HTMLImageElement | null>, picture: number, onSwipe: (direction: "left" | "right") => void) {
  const [view, setView] = useState<View>(REST);
  const [shown, setShown] = useState(picture);
  // Another picture always starts unzoomed.
  if (shown !== picture) {
    setShown(picture);
    setView(REST);
  }
  const [moving, setMoving] = useState(false);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef({ start: { x: 0, y: 0 }, moved: false, pinched: false, lastTap: 0 });

  /** Zooms while the spot under `at` (screen position) stays where it is. */
  const zoomBy = (factor: number, at?: Point) => {
    const box = stage.current;
    const img = image.current;
    if (box === null) return;
    const rect = box.getBoundingClientRect();
    const cx = at === undefined ? 0 : at.x - rect.left - rect.width / 2;
    const cy = at === undefined ? 0 : at.y - rect.top - rect.height / 2;
    setView((v) => {
      const scale = Math.min(MAX_SCALE, Math.max(1, v.scale * factor));
      const ratio = scale / v.scale;
      return clamp(box, img, { scale, x: cx - (cx - v.x) * ratio, y: cy - (cy - v.y) * ratio });
    });
  };

  const reset = () => setView(REST);

  const onWheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault();
    zoomBy(Math.exp(-event.deltaY * 0.0022), { x: event.clientX, y: event.clientY });
  });

  // React attaches wheel listeners as passive, which cannot stop the page from scrolling.
  useEffect(() => {
    const element = stage.current;
    if (element === null) return;
    const listener = (event: WheelEvent) => onWheel(event);
    element.addEventListener("wheel", listener, { passive: false });
    return () => element.removeEventListener("wheel", listener);
  }, [stage]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    if (pointers.current.size === 0) {
      gesture.current = { ...gesture.current, start: { x: event.clientX, y: event.clientY }, moved: false, pinched: false };
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size > 1) gesture.current.pinched = true;
    setMoving(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const before = pointers.current.get(event.pointerId);
    if (before === undefined) return;
    const now = { x: event.clientX, y: event.clientY };
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    pointers.current.set(event.pointerId, now);
    if (other !== undefined) {
      const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
      const previous = distance(before, other);
      if (previous > 0) zoomBy(distance(now, other) / previous, { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 });
      return;
    }
    const { start } = gesture.current;
    if (Math.hypot(now.x - start.x, now.y - start.y) > 8) gesture.current.moved = true;
    const box = stage.current;
    const img = image.current;
    setView((v) => (v.scale === 1 ? v : clamp(box, img, { ...v, x: v.x + now.x - before.x, y: v.y + now.y - before.y })));
  };

  const release = (event: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (!pointers.current.delete(event.pointerId) || pointers.current.size > 0) return;
    setMoving(false);
    const { start, moved, pinched, lastTap } = gesture.current;
    if (cancelled || pinched) return;
    if (!moved) {
      if (event.timeStamp - lastTap < TAP_MS) {
        gesture.current.lastTap = 0;
        if (view.scale > 1) reset();
        else zoomBy(TAP_SCALE, { x: event.clientX, y: event.clientY });
      } else gesture.current.lastTap = event.timeStamp;
      return;
    }
    const dx = event.clientX - start.x;
    if (view.scale === 1 && event.pointerType !== "mouse" && Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(event.clientY - start.y)) {
      onSwipe(dx < 0 ? "left" : "right");
    }
  };

  return {
    view,
    moving,
    zoomBy,
    reset,
    canZoomIn: view.scale < MAX_SCALE,
    canZoomOut: view.scale > 1,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (event: PointerEvent<HTMLDivElement>) => release(event, false),
      onPointerCancel: (event: PointerEvent<HTMLDivElement>) => release(event, true),
    },
  };
}
