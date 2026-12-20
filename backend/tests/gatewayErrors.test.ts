import assert from "node:assert/strict";
import { test } from "node:test";

const { networkErrorCode, describeNetworkError } = await import("../src/features/payments/providers/types.ts");

const fetchFailed = (code: string) => Object.assign(new TypeError("fetch failed"), { cause: Object.assign(new Error(`read ${code}`), { code }) });

test("networkErrorCode unwraps the cause behind 'fetch failed'", () => {
  assert.equal(networkErrorCode(fetchFailed("ECONNRESET")), "ECONNRESET");
  assert.equal(networkErrorCode(Object.assign(new Error("timeout"), { name: "TimeoutError" })), "ETIMEDOUT");
  assert.equal(networkErrorCode(new Error("plain")), "");
});

test("describeNetworkError explains a connection reset as an IP allowlist problem", () => {
  const message = describeNetworkError(fetchFailed("ECONNRESET"), "JazzCash");
  assert.match(message, /JazzCash closed the connection/);
  assert.match(message, /allowlist/);
  assert.doesNotMatch(message, /fetch failed/);
});

test("describeNetworkError covers DNS failures and unknown errors", () => {
  assert.match(describeNetworkError(fetchFailed("ENOTFOUND"), "PayFast"), /could not look up PayFast/);
  assert.equal(describeNetworkError(new Error("boom"), "Easypaisa"), "boom");
});
