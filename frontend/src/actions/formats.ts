"use server";

import { adminApi } from "@/features/admin/adminApi";
import { assert, run } from "./adminRun";

const CODE = /^[A-Z0-9]{2,8}$/;

export async function addFormatAction(code: string) {
  return run(async () => {
    assert(CODE.test(code));
    return adminApi<{ code: string }>("/v1/admin/formats", { method: "POST", body: { code } });
  });
}

export async function renameFormatAction(from: string, to: string) {
  return run(async () => {
    assert(CODE.test(from) && CODE.test(to));
    return adminApi<{ code: string }>(`/v1/admin/formats/${from}`, { method: "PUT", body: { code: to } });
  });
}

/** `confirmed` also takes the label off designs that still use it. */
export async function removeFormatAction(code: string, confirmed: boolean) {
  return run(async () => {
    assert(CODE.test(code));
    await adminApi(`/v1/admin/formats/${code}${confirmed ? "?confirmed=1" : ""}`, { method: "DELETE" });
  });
}
