import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ApiError } from "@/lib/api.server";
import type { AdminResult } from "@/actions/admin";

/** Shared by the admin action files: turns API errors into a result the form can show. */
export async function run<T>(work: () => Promise<T>): Promise<AdminResult<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    // Let Next.js redirects (expired session) propagate untouched.
    unstable_rethrow(error);
    if (error instanceof ApiError) {
      return {
        ok: false,
        code: error.problem.code,
        message: error.problem.title,
        ...(error.problem.fields === undefined ? {} : { fields: error.problem.fields }),
      };
    }
    console.error(error);
    return { ok: false, code: "unexpected", message: "Something went wrong. Please try again." };
  }
}

export const UUID = /^[0-9a-f-]{36}$/i;
export const ORDER = /^EMB-[0-9A-Z]{10}$/;
export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const assert = (ok: boolean) => {
  if (!ok) throw new ApiError({ status: 400, code: "bad_request", title: "Invalid request" });
};
