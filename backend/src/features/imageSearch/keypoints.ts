/**
 * Small ORB-style feature extractor on a grayscale image, plain TypeScript.
 * Corners are found on several scales, each with an orientation and a 256-bit
 * descriptor, so a design is recognised after resizing, rotating or cropping.
 */
export type Gray = { data: Uint8Array; width: number; height: number };

export type Keypoints = {
  count: number;
  /** Position in full-size (level 0) pixels. */
  x: Float32Array;
  y: Float32Array;
  /** 8 words per keypoint. */
  descriptors: Uint32Array;
};

export const WORDS = 8;
const LEVELS = 5;
const SCALE = Math.SQRT2;
const RADIUS = 15;
const BORDER = 20;

/** Fixed pseudo-random sampling pairs. Changing this needs a new FEATURE_VERSION. */
const PATTERN = (() => {
  let seed = 20_231;
  const random = () => {
    seed = (seed * 48_271) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
  const gaussian = () => {
    for (;;) {
      const value = Math.sqrt(-2 * Math.log(random() + 1e-9)) * Math.cos(2 * Math.PI * random()) * 6;
      if (Math.abs(value) <= 13) return value;
    }
  };
  return Float32Array.from({ length: WORDS * 32 * 4 }, gaussian);
})();

export function resizeGray(source: Gray, width: number, height: number): Gray {
  const data = new Uint8Array(width * height);
  const sx = source.width / width;
  const sy = source.height / height;
  for (let y = 0; y < height; y += 1) {
    const fy = Math.min(source.height - 1.001, Math.max(0, (y + 0.5) * sy - 0.5));
    const y0 = Math.floor(fy);
    const wy = fy - y0;
    for (let x = 0; x < width; x += 1) {
      const fx = Math.min(source.width - 1.001, Math.max(0, (x + 0.5) * sx - 0.5));
      const x0 = Math.floor(fx);
      const wx = fx - x0;
      const i = y0 * source.width + x0;
      const top = source.data[i]! * (1 - wx) + source.data[i + 1]! * wx;
      const bottom = source.data[i + source.width]! * (1 - wx) + source.data[i + source.width + 1]! * wx;
      data[y * width + x] = top * (1 - wy) + bottom * wy;
    }
  }
  return { data, width, height };
}

/** Box blur through a summed-area table; keeps descriptors stable against stitches and JPEG noise. */
function blur({ data, width, height }: Gray, radius: number): Uint8Array {
  const stride = width + 1;
  const sum = new Uint32Array(stride * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let row = 0;
    for (let x = 0; x < width; x += 1) {
      row += data[y * width + x]!;
      sum[(y + 1) * stride + x + 1] = sum[y * stride + x + 1]! + row;
    }
  }
  const out = new Uint8Array(data.length);
  for (let y = 0; y < height; y += 1) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x += 1) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width, x + radius + 1);
      const total = sum[y1 * stride + x1]! - sum[y0 * stride + x1]! - sum[y1 * stride + x0]! + sum[y0 * stride + x0]!;
      out[y * width + x] = total / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
}

/** Harris corner strength on the blurred image. */
function cornerStrength(smooth: Uint8Array, width: number, height: number): Float32Array {
  const xx = new Float32Array(smooth.length);
  const yy = new Float32Array(smooth.length);
  const xy = new Float32Array(smooth.length);
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const dx = smooth[i + 1]! - smooth[i - 1]!;
      const dy = smooth[i + width]! - smooth[i - width]!;
      xx[i] = dx * dx;
      yy[i] = dy * dy;
      xy[i] = dx * dy;
    }
  }
  const strength = new Float32Array(smooth.length);
  for (let y = BORDER; y < height - BORDER; y += 1) {
    for (let x = BORDER; x < width - BORDER; x += 1) {
      let a = 0;
      let b = 0;
      let c = 0;
      for (let v = -2; v <= 2; v += 1) {
        for (let u = -2; u <= 2; u += 1) {
          const i = (y + v) * width + x + u;
          a += xx[i]!;
          b += yy[i]!;
          c += xy[i]!;
        }
      }
      strength[y * width + x] = a * b - c * c - 0.05 * (a + b) * (a + b);
    }
  }
  return strength;
}

/** Local maxima, spread over the picture so one busy area cannot take every slot. */
function pickCorners(strength: Float32Array, width: number, height: number, wanted: number): number[] {
  const cell = 24;
  const cells = new Map<number, Array<{ at: number; value: number }>>();
  for (let y = BORDER; y < height - BORDER; y += 1) {
    for (let x = BORDER; x < width - BORDER; x += 1) {
      const at = y * width + x;
      const value = strength[at]!;
      if (value < 2_000) continue;
      let isMax = true;
      for (let v = -3; v <= 3 && isMax; v += 1) {
        for (let u = -3; u <= 3; u += 1) {
          if (strength[at + v * width + u]! > value) {
            isMax = false;
            break;
          }
        }
      }
      if (!isMax) continue;
      const key = Math.floor(y / cell) * 1_000 + Math.floor(x / cell);
      const list = cells.get(key);
      if (list === undefined) cells.set(key, [{ at, value }]);
      else list.push({ at, value });
    }
  }
  const lists = [...cells.values()];
  for (const list of lists) list.sort((a, b) => b.value - a.value);
  const picked: number[] = [];
  for (let round = 0; picked.length < wanted; round += 1) {
    const layer = lists.flatMap((list) => list[round] ?? []).sort((a, b) => b.value - a.value);
    if (layer.length === 0) break;
    for (const corner of layer.slice(0, wanted - picked.length)) picked.push(corner.at);
  }
  return picked;
}

function orientation(smooth: Uint8Array, width: number, x: number, y: number): number {
  let mx = 0;
  let my = 0;
  for (let v = -RADIUS; v <= RADIUS; v += 1) {
    const half = Math.floor(Math.sqrt(RADIUS * RADIUS - v * v));
    for (let u = -half; u <= half; u += 1) {
      const value = smooth[(y + v) * width + x + u]!;
      mx += u * value;
      my += v * value;
    }
  }
  return Math.atan2(my, mx);
}

export function extractKeypoints(image: Gray, wanted: number): Keypoints {
  const xs: number[] = [];
  const ys: number[] = [];
  const words: number[] = [];
  // Fewer corners fit on the smaller levels.
  const share = Array.from({ length: LEVELS }, (_, level) => SCALE ** -level);
  const total = share.reduce((a, b) => a + b, 0);

  for (let level = 0; level < LEVELS; level += 1) {
    const factor = SCALE ** level;
    const width = Math.round(image.width / factor);
    const height = Math.round(image.height / factor);
    if (width < BORDER * 2 + 8 || height < BORDER * 2 + 8) break;
    const scaled = level === 0 ? image : resizeGray({ ...image, data: blur(image, Math.floor(factor / 2)) }, width, height);
    const smooth = blur(scaled, 2);
    const strength = cornerStrength(blur(scaled, 1), width, height);

    for (const at of pickCorners(strength, width, height, Math.round((wanted * share[level]!) / total))) {
      const x = at % width;
      const y = Math.floor(at / width);
      const angle = orientation(smooth, width, x, y);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const sample = (px: number, py: number) => smooth[(y + Math.round(px * sin + py * cos)) * width + x + Math.round(px * cos - py * sin)]!;
      for (let word = 0; word < WORDS; word += 1) {
        let bits = 0;
        for (let bit = 0; bit < 32; bit += 1) {
          const p = (word * 32 + bit) * 4;
          if (sample(PATTERN[p]!, PATTERN[p + 1]!) < sample(PATTERN[p + 2]!, PATTERN[p + 3]!)) bits |= 1 << bit;
        }
        words.push(bits >>> 0);
      }
      xs.push(((x + 0.5) * image.width) / width);
      ys.push(((y + 0.5) * image.height) / height);
    }
  }
  return { count: xs.length, x: Float32Array.from(xs), y: Float32Array.from(ys), descriptors: Uint32Array.from(words) };
}
