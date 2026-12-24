import type { FastifyInstance } from "fastify";
import { badRequest } from "../../platform/errors.ts";
import { clientIp, requireInternal } from "../../platform/http.ts";
import { consume, policies } from "../../platform/rateLimit.ts";
import { removeQuietly } from "../../platform/storage.ts";
import { sniffImage } from "../media/images.ts";
import { receiveFile } from "../media/upload.ts";
import { findByPicture } from "./imageIndex.ts";

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_RESULTS = 12;

export async function imageSearchRoutes(app: FastifyInstance): Promise<void> {
  /** The visitor's picture is compared and deleted straight away; it is never stored. */
  app.post("/v1/search/picture", { preHandler: requireInternal }, async (request) => {
    await consume(`picture-search:${clientIp(request)}`, policies.pictureSearch);
    const upload = await receiveFile(request, MAX_BYTES);
    try {
      if (sniffImage(upload.head) === null) throw badRequest("invalid_image", "Choose a JPG, PNG, GIF, BMP or WebP picture");
      const matches = await findByPicture(upload.tmpPath, MAX_RESULTS);
      return { slugs: matches.map((match) => match.slug) };
    } finally {
      await removeQuietly(upload.tmpPath);
    }
  });
}
