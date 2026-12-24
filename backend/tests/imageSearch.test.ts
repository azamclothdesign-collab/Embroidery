import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { agreeingPoints, correlation } from "../src/features/imageSearch/compare.ts";
import { packFeatures, readFeatures, unpackFeatures } from "../src/features/imageSearch/features.ts";

/** A repeatable picture with many distinct shapes. */
async function picture(seed: number): Promise<Buffer> {
  let state = seed;
  const random = (limit: number) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % limit;
  };
  const shapes = Array.from({ length: 90 }, () => {
    const [x, y, w, h, turn] = [random(760), random(960), 12 + random(60), 12 + random(60), random(90)];
    const color = `rgb(${random(255)},${random(255)},${random(255)})`;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" transform="rotate(${turn} ${x} ${y})"/>`;
  });
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="100%" height="100%" fill="#eee"/>${shapes.join("")}</svg>`)).png().toBuffer();
}

test("picture features survive storage unchanged", async () => {
  const features = await readFeatures(await picture(11), "design");
  assert.deepEqual(unpackFeatures(packFeatures(features)).thumb, features.thumb);
  assert.deepEqual(unpackFeatures(packFeatures(features)).points.descriptors, features.points.descriptors);
  assert.throws(() => unpackFeatures(packFeatures(features).subarray(0, 400)));
});

test("the same picture is recognised after resizing, screenshot margins and cropping; another one is not", async () => {
  const source = await picture(11);
  const design = await readFeatures(source, "design");
  const other = await readFeatures(await picture(77), "design");
  const small = await sharp(source).resize(300).jpeg({ quality: 60 }).toBuffer();
  const screenshot = await sharp(source).resize(500).extend({ top: 90, bottom: 60, left: 40, right: 40, background: "#ffffff" }).jpeg().toBuffer();
  const crop = await sharp(source).extract({ left: 100, top: 250, width: 520, height: 560 }).jpeg().toBuffer();
  for (const [name, buffer] of Object.entries({ small, screenshot, crop })) {
    const query = await readFeatures(buffer, "query");
    const right = agreeingPoints(query.points, design.points, 9);
    const wrong = agreeingPoints(query.points, other.points, 9);
    assert.ok(right >= 25, `${name}: only ${right} points agree`);
    assert.ok(wrong < 14, `${name}: ${wrong} points agree with an unrelated picture`);
  }
  assert.ok(correlation(design.thumb, (await readFeatures(small, "query")).thumb) > 0.95);
});

test("a blank picture matches nothing and does not crash", async () => {
  const blank = await readFeatures(await sharp({ create: { width: 200, height: 200, channels: 3, background: "#fff" } }).png().toBuffer(), "query");
  const design = await readFeatures(await picture(11), "design");
  assert.equal(agreeingPoints(blank.points, design.points, 9), 0);
  assert.equal(correlation(blank.thumb, design.thumb), 0);
});
