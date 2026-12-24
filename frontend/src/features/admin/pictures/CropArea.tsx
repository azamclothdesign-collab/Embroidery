"use client";

import { useRef, type ReactNode, type RefObject } from "react";
import type { Box, Size } from "@/lib/pictures";
import { cn } from "@/lib/cn";
import { dragBox, type Grip } from "./cropBox";

const GRIPS: Array<{ grip: Exclude<Grip, "move">; name: string; place: string; mark: string }> = [
  { grip: "nw", name: "top left corner", place: "start-0 top-0 cursor-nwse-resize", mark: "size-5 border-s-4 border-t-4 translate-x-[calc(50%-2px)] translate-y-[calc(50%-2px)]" },
  { grip: "ne", name: "top right corner", place: "start-full top-0 cursor-nesw-resize", mark: "size-5 border-e-4 border-t-4 translate-x-[calc(-50%+2px)] translate-y-[calc(50%-2px)]" },
  { grip: "se", name: "bottom right corner", place: "start-full top-full cursor-nwse-resize", mark: "size-5 border-e-4 border-b-4 translate-x-[calc(-50%+2px)] translate-y-[calc(-50%+2px)]" },
  { grip: "sw", name: "bottom left corner", place: "start-0 top-full cursor-nesw-resize", mark: "size-5 border-s-4 border-b-4 translate-x-[calc(50%-2px)] translate-y-[calc(-50%+2px)]" },
  { grip: "n", name: "top edge", place: "start-1/2 top-0 cursor-ns-resize", mark: "h-1 w-6 bg-white" },
  { grip: "s", name: "bottom edge", place: "start-1/2 top-full cursor-ns-resize", mark: "h-1 w-6 bg-white" },
  { grip: "e", name: "right edge", place: "start-full top-1/2 cursor-ew-resize", mark: "h-6 w-1 bg-white" },
  { grip: "w", name: "left edge", place: "start-0 top-1/2 cursor-ew-resize", mark: "h-6 w-1 bg-white" },
];

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

type Props = {
  canvas: RefObject<HTMLCanvasElement | null>;
  size: Size;
  box: Box;
  ratio: number | null;
  onBox: (box: Box) => void;
};

function GripButton({ grip, label, className, children, canvas, size, box, ratio, onBox }: Props & { grip: Grip; label: string; className: string; children?: ReactNode }) {
  const drag = useRef<{ x: number; y: number; start: Box } | null>(null);
  const move = (start: Box, dx: number, dy: number) => onBox(dragBox(start, grip, dx, dy, size, ratio));
  return (
    <button
      type="button"
      aria-label={label}
      className={cn("absolute", className)}
      onPointerDown={(event) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, start: box };
      }}
      onPointerMove={(event) => {
        const from = drag.current;
        const shown = canvas.current?.getBoundingClientRect().width ?? 0;
        if (from === null || shown === 0) return;
        const perPixel = size.width / shown;
        move(from.start, (event.clientX - from.x) * perPixel, (event.clientY - from.y) * perPixel);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(event) => {
        const direction = ARROWS[event.key];
        if (direction === undefined) return;
        event.preventDefault();
        const step = (Math.max(size.width, size.height) / 100) * (event.shiftKey ? 5 : 1);
        move(box, direction[0] * step, direction[1] * step);
      }}
    >
      {children}
    </button>
  );
}

/** The picture with the selected area on top. Every grip works with mouse, touch and the arrow keys. */
export function CropArea(props: Props) {
  const { canvas, size, box, ratio } = props;
  const place = {
    left: `${(box.x / size.width) * 100}%`,
    top: `${(box.y / size.height) * 100}%`,
    width: `${(box.width / size.width) * 100}%`,
    height: `${(box.height / size.height) * 100}%`,
  };

  return (
    <div className="relative mx-auto w-fit touch-none select-none" dir="ltr">
      <canvas ref={canvas} className="block max-h-[52dvh] w-auto max-w-full bg-white" />
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute shadow-[0_0_0_9999px_rgb(23_23_28/0.6)]" style={place} />
      </div>
      <div className="absolute outline-1 outline-white" style={place}>
        <GripButton {...props} grip="move" label="Move the selected area. Use the arrow keys." className="inset-0 size-full cursor-move" />
        {GRIPS.filter(({ grip }) => ratio === null || grip.length === 2).map(({ grip, name, place: position, mark }) => (
          <GripButton
            key={grip}
            {...props}
            grip={grip}
            label={`Move the ${name}. Use the arrow keys.`}
            className={cn("flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center", position)}
          >
            <span className={cn("border-white drop-shadow-[0_0_2px_rgb(23_23_28/0.9)]", mark)} />
          </GripButton>
        ))}
      </div>
    </div>
  );
}
