"use client";

import { ChevronLeft, ChevronRight, Minus, Plus, X } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { lockScroll } from "@/features/motion/MotionLayer";
import { cn } from "@/lib/cn";
import { mediaUrl } from "@/lib/mediaLoader";
import { useZoom } from "./useZoom";

export type LightboxLabels = { open: string; zoomIn: string; zoomOut: string; previous: string; next: string; close: string };

type Props = {
  images: string[];
  index: number;
  alt: string;
  labels: LightboxLabels;
  onIndex: (index: number) => void;
  onClose: () => void;
};

const TOOL = "icon-btn bg-white/10 text-white hover:bg-white/25 disabled:opacity-35 disabled:hover:bg-white/10";

/** Full-screen picture viewer. The native dialog keeps focus inside and gives it back on close. */
export function Lightbox({ images, index, alt, labels, onIndex, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const current = images[index];
  const many = images.length > 1;

  const go = (step: 1 | -1) => {
    if (many) onIndex((index + step + images.length) % images.length);
  };
  const rtl = () => dialog.current !== null && getComputedStyle(dialog.current).direction === "rtl";
  // Moving the picture towards the start of the line brings in the next one, in both reading directions.
  const zoom = useZoom(stage, image, index, (direction) => go((direction === "left") === rtl() ? -1 : 1));

  useEffect(() => {
    const element = dialog.current;
    if (element === null) return;
    element.showModal();
    document.body.style.overflow = "hidden";
    lockScroll(true);
    return () => {
      element.close();
      document.body.style.overflow = "";
      lockScroll(false);
    };
  }, []);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight") go(rtl() ? -1 : 1);
    else if (event.key === "ArrowLeft") go(rtl() ? 1 : -1);
    else if (event.key === "+" || event.key === "=") zoom.zoomBy(1.5);
    else if (event.key === "-") zoom.zoomBy(1 / 1.5);
    else return;
    event.preventDefault();
  };

  if (current === undefined) return null;
  const { scale, x, y } = zoom.view;

  return (
    <dialog
      ref={dialog}
      aria-label={alt}
      data-lenis-prevent
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-ink p-0 text-white backdrop:bg-ink"
    >
      <div
        ref={stage}
        {...zoom.handlers}
        className={cn("absolute inset-0 touch-none overflow-hidden select-none", scale > 1 ? (zoom.moving ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in")}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP, moved with transforms */}
        <img
          ref={image}
          key={current}
          src={mediaUrl(current, 1600)}
          alt={many ? `${alt} — ${index + 1}/${images.length}` : alt}
          draggable={false}
          decoding="async"
          className={cn("h-full w-full object-contain", !zoom.moving && "transition-transform duration-150")}
          style={{ transform: `translate(${x}px, ${y}px) scale(${scale})` }}
        />
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-3 sm:p-4">
        <p className="rounded-full bg-ink/70 px-3 py-1 text-sm font-semibold" dir="ltr" aria-live="polite">
          {many ? `${index + 1} / ${images.length}` : `${Math.round(scale * 100)}%`}
        </p>
        <div className="pointer-events-auto flex gap-2 rounded-full bg-ink/70">
          <button type="button" className={TOOL} aria-label={labels.zoomOut} title={labels.zoomOut} disabled={!zoom.canZoomOut} onClick={() => zoom.zoomBy(1 / 1.5)}>
            <Minus className="size-5" aria-hidden />
          </button>
          <button type="button" className={TOOL} aria-label={labels.zoomIn} title={labels.zoomIn} disabled={!zoom.canZoomIn} onClick={() => zoom.zoomBy(1.5)}>
            <Plus className="size-5" aria-hidden />
          </button>
          <button type="button" autoFocus className={TOOL} aria-label={labels.close} title={labels.close} onClick={onClose}>
            <X className="size-5" aria-hidden />
          </button>
        </div>
      </div>

      {many && (
        <>
          <button type="button" className={cn(TOOL, "absolute start-3 top-1/2 -translate-y-1/2 bg-ink/70 sm:start-4")} aria-label={labels.previous} title={labels.previous} onClick={() => go(-1)}>
            <ChevronLeft className="flip-rtl size-6" aria-hidden />
          </button>
          <button type="button" className={cn(TOOL, "absolute end-3 top-1/2 -translate-y-1/2 bg-ink/70 sm:end-4")} aria-label={labels.next} title={labels.next} onClick={() => go(1)}>
            <ChevronRight className="flip-rtl size-6" aria-hidden />
          </button>
        </>
      )}
    </dialog>
  );
}
