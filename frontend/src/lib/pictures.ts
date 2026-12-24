/** Browser-side picture helpers: open, rotate, crop and shrink with a canvas. No upload happens here. */

export type Size = { width: number; height: number };
export type Box = { x: number; y: number; width: number; height: number };

const EXTENSION = /\.(jpe?g|jfif|png|webp|avif|gif|bmp)$/i;

export function isPicture(file: File): boolean {
  return file.type.startsWith("image/") || EXTENSION.test(file.name);
}

/** Opens a file or a same-origin address. Rejects when the browser cannot read the format (for example HEIC). */
export async function openPicture(source: Blob | string): Promise<HTMLImageElement> {
  const url = typeof source === "string" ? source : URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    if (typeof source !== "string") URL.revokeObjectURL(url);
  }
}

/** Size after quarter turns, scaled down so the longest side is at most `maxSide`. */
export function turnedSize(image: HTMLImageElement, quarterTurns: number, maxSide: number): Size {
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  return quarterTurns % 2 === 0 ? { width, height } : { width: height, height: width };
}

export function drawTurned(canvas: HTMLCanvasElement, image: HTMLImageElement, quarterTurns: number, size: Size): void {
  canvas.width = size.width;
  canvas.height = size.height;
  const context = context2d(canvas);
  const sideways = quarterTurns % 2 !== 0;
  const width = sideways ? size.height : size.width;
  const height = sideways ? size.width : size.height;
  context.translate(size.width / 2, size.height / 2);
  context.rotate((quarterTurns * Math.PI) / 2);
  context.drawImage(image, -width / 2, -height / 2, width, height);
}

export async function cutOut(source: HTMLCanvasElement, box: Box): Promise<Blob> {
  const target = document.createElement("canvas");
  target.width = Math.max(1, Math.round(box.width));
  target.height = Math.max(1, Math.round(box.height));
  context2d(target).drawImage(source, box.x, box.y, box.width, box.height, 0, 0, target.width, target.height);
  return toBlob(target, "image/webp", 0.95);
}

/** A small JPEG of the picture on white, so any format the browser can open (also BMP) can be sent. */
export async function shrinkToJpeg(source: Blob, maxSide: number): Promise<Blob> {
  const image = await openPicture(source);
  const size = turnedSize(image, 0, maxSide);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = context2d(canvas);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size.width, size.height);
  context.drawImage(image, 0, 0, size.width, size.height);
  return toBlob(canvas, "image/jpeg", 0.88);
}

function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("This browser cannot edit pictures");
  context.imageSmoothingQuality = "high";
  return context;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob === null ? reject(new Error("The picture could not be saved")) : resolve(blob)), type, quality);
  });
}
