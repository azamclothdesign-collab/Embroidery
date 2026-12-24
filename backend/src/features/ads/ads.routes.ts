import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { clientIp, parse, requireInternal } from "../../platform/http.ts";
import { audit } from "../admin/audit.ts";
import { getAdmin, requireReadyAdmin } from "../admin/adminGuard.ts";
import { adInput, createAd, deleteAd, listAds, reorderAds, updateAd } from "./ads.repo.ts";

const idParam = z.object({ id: z.uuid() });

export async function adRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/ads", { preHandler: requireInternal }, async () => ({ items: await listAds({ activeOnly: true }) }));

  app.get("/v1/admin/ads", { preHandler: requireReadyAdmin }, async () => ({ items: await listAds({ activeOnly: false }) }));

  app.post("/v1/admin/ads", { preHandler: requireReadyAdmin }, async (request, reply) => {
    const input = parse(adInput, request.body);
    const id = await createAd(input);
    await audit(getAdmin(request).id, "ad.created", { id, title: input.title }, clientIp(request));
    return reply.status(201).send({ id });
  });

  app.put("/v1/admin/ads/:id", { preHandler: requireReadyAdmin }, async (request) => {
    const { id } = parse(idParam, request.params);
    const input = parse(adInput, request.body);
    await updateAd(id, input);
    await audit(getAdmin(request).id, "ad.updated", { id, title: input.title, active: input.isActive }, clientIp(request));
    return { id };
  });

  app.delete("/v1/admin/ads/:id", { preHandler: requireReadyAdmin }, async (request, reply) => {
    const { id } = parse(idParam, request.params);
    await deleteAd(id);
    await audit(getAdmin(request).id, "ad.deleted", { id }, clientIp(request));
    return reply.status(204).send();
  });

  app.post("/v1/admin/ads/reorder", { preHandler: requireReadyAdmin }, async (request, reply) => {
    const { ids } = parse(z.object({ ids: z.array(z.uuid()).min(1).max(100) }), request.body);
    await reorderAds(ids);
    return reply.status(204).send();
  });
}
