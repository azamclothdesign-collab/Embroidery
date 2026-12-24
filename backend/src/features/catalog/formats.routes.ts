import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { clientIp, parse } from "../../platform/http.ts";
import { audit } from "../admin/audit.ts";
import { getAdmin, requireReadyAdmin } from "../admin/adminGuard.ts";
import { formatCode } from "./catalog.schemas.ts";
import { addFormat, listFormats, removeFormat, renameFormat } from "./formats.repo.ts";

const codeBody = z.object({ code: formatCode });

export async function formatRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/admin/formats", { preHandler: requireReadyAdmin }, async () => ({ items: await listFormats() }));

  app.post("/v1/admin/formats", { preHandler: requireReadyAdmin }, async (request, reply) => {
    const { code } = parse(codeBody, request.body);
    await addFormat(code);
    await audit(getAdmin(request).id, "format.created", { code }, clientIp(request));
    return reply.status(201).send({ code });
  });

  app.put("/v1/admin/formats/:code", { preHandler: requireReadyAdmin }, async (request) => {
    const { code: from } = parse(codeBody, request.params);
    const { code: to } = parse(codeBody, request.body);
    const products = await renameFormat(from, to);
    await audit(getAdmin(request).id, "format.renamed", { from, to, products }, clientIp(request));
    return { code: to, products };
  });

  app.delete("/v1/admin/formats/:code", { preHandler: requireReadyAdmin }, async (request, reply) => {
    const { code } = parse(codeBody, request.params);
    const { confirmed } = parse(z.object({ confirmed: z.enum(["1"]).optional() }), request.query);
    const products = await removeFormat(code, confirmed === "1");
    await audit(getAdmin(request).id, "format.deleted", { code, products }, clientIp(request));
    return reply.status(204).send();
  });
}
