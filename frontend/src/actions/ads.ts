"use server";

import { adminApi } from "@/features/admin/adminApi";
import type { Ad } from "@/lib/types";
import { assert, run, UUID } from "./adminRun";

export type AdInput = Omit<Ad, "id" | "updatedAt">;

export async function saveAdAction(id: string | null, input: AdInput) {
  return run(async () => {
    if (id !== null) assert(UUID.test(id));
    return adminApi<{ id: string }>(id === null ? "/v1/admin/ads" : `/v1/admin/ads/${id}`, { method: id === null ? "POST" : "PUT", body: input });
  });
}

export async function deleteAdAction(id: string) {
  return run(async () => {
    assert(UUID.test(id));
    await adminApi(`/v1/admin/ads/${id}`, { method: "DELETE" });
  });
}

export async function reorderAdsAction(ids: string[]) {
  return run(async () => {
    assert(ids.length > 0 && ids.every((id) => UUID.test(id)));
    await adminApi("/v1/admin/ads/reorder", { method: "POST", body: { ids } });
  });
}
