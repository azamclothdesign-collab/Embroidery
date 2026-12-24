import type { Box, Size } from "@/lib/pictures";

/** Compass names: "n" is the top edge, "se" the bottom right corner. "move" drags the whole selection. */
export type Grip = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw" | "move";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The whole picture, or the largest centred area with the wanted width ÷ height. */
export function startBox(size: Size, ratio: number | null): Box {
  if (ratio === null) return { x: 0, y: 0, ...size };
  const width = Math.min(size.width, size.height * ratio);
  const height = width / ratio;
  return { x: (size.width - width) / 2, y: (size.height - height) / 2, width, height };
}

export function isWhole(box: Box, size: Size): boolean {
  return box.width >= size.width - 0.5 && box.height >= size.height - 0.5;
}

export function dragBox(start: Box, grip: Grip, dx: number, dy: number, size: Size, ratio: number | null): Box {
  if (grip === "move") {
    return { ...start, x: clamp(start.x + dx, 0, size.width - start.width), y: clamp(start.y + dy, 0, size.height - start.height) };
  }
  const min = Math.min(Math.max(16, Math.min(size.width, size.height) * 0.05), size.width, size.height);
  let left = start.x;
  let top = start.y;
  let right = start.x + start.width;
  let bottom = start.y + start.height;
  if (grip.includes("w")) left = clamp(left + dx, 0, right - min);
  if (grip.includes("e")) right = clamp(right + dx, left + min, size.width);
  if (grip.includes("n")) top = clamp(top + dy, 0, bottom - min);
  if (grip.includes("s")) bottom = clamp(bottom + dy, top + min, size.height);
  if (ratio === null) return { x: left, y: top, width: right - left, height: bottom - top };

  // Fixed shape: only corners are offered, and the opposite corner stays where it is.
  const fromRight = grip.includes("w");
  const fromBottom = grip.includes("n");
  const roomX = fromRight ? right : size.width - left;
  const roomY = fromBottom ? bottom : size.height - top;
  const width = Math.min(Math.max(right - left, (bottom - top) * ratio), roomX, roomY * ratio);
  const height = width / ratio;
  return { x: fromRight ? right - width : left, y: fromBottom ? bottom - height : top, width, height };
}

/** Follows the picture when it is turned a quarter clockwise. `size` is the size before the turn. */
export function turnBox(box: Box, size: Size): Box {
  return { x: size.height - box.y - box.height, y: box.x, width: box.height, height: box.width };
}
