import type { Order } from "../../orders/orders.repo.ts";
import type { PaymentMethod } from "../methods.repo.ts";

/** Browser must POST these fields to `action` (the provider's hosted page). */
export type RedirectForm = { action: string; method: "POST"; fields: Record<string, string> };

export type InquiryResult = {
  status: "paid" | "pending" | "failed" | "unknown";
  amountMinor: number | null;
  txnId: string | null;
  message: string;
  raw: unknown;
};

export type TestResult = { ok: boolean; message: string };

export type Provider = {
  start(order: Order, method: PaymentMethod, reference: string): Promise<RedirectForm>;
  /** Server-to-server status check, used on return and by admin "Re-check". */
  inquire(order: Order, method: PaymentMethod): Promise<InquiryResult>;
  test(method: PaymentMethod): Promise<TestResult>;
};

const TIMEOUT_MS = 15_000;

/** Connection-level failures worth one retry (gateways often drop the first socket). */
const RETRYABLE = new Set(["ECONNRESET", "ECONNREFUSED", "EPIPE", "UND_ERR_SOCKET", "UND_ERR_CONNECT_TIMEOUT"]);

/** Low-level code behind Node's generic "fetch failed" (e.g. ECONNRESET, ENOTFOUND). */
export function networkErrorCode(error: unknown): string {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && typeof current === "object" && current !== null; depth += 1) {
    const { code, name } = current as { code?: unknown; name?: unknown };
    if (typeof code === "string" && code.length > 0) return code;
    if (name === "TimeoutError" || name === "AbortError") return "ETIMEDOUT";
    current = (current as { cause?: unknown }).cause;
  }
  return "";
}

/** Plain-language reason for a failed gateway call, shown to the admin. */
export function describeNetworkError(error: unknown, gateway: string): string {
  const code = networkErrorCode(error);
  switch (code) {
    case "ECONNRESET":
    case "EPIPE":
    case "UND_ERR_SOCKET":
      return `${gateway} closed the connection from this server (${code}). Gateways do this when the server's IP address is not on their allowlist.`;
    case "ECONNREFUSED":
      return `${gateway} refused the connection (${code}). The gateway may be down, or this server's IP is blocked.`;
    case "ENOTFOUND":
    case "EAI_AGAIN":
      return `This server could not look up ${gateway}'s address (${code}). Check the server's DNS or internet connection.`;
    case "ETIMEDOUT":
    case "UND_ERR_CONNECT_TIMEOUT":
      return `${gateway} did not answer within ${TIMEOUT_MS / 1000} seconds (${code}). Its firewall may be silently dropping this server's IP.`;
    case "CERT_HAS_EXPIRED":
    case "UNABLE_TO_VERIFY_LEAF_SIGNATURE":
    case "SELF_SIGNED_CERT_IN_CHAIN":
    case "DEPTH_ZERO_SELF_SIGNED_CERT":
    case "ERR_TLS_CERT_ALTNAME_INVALID":
      return `${gateway}'s HTTPS certificate was rejected (${code}).`;
    default: {
      const message = error instanceof Error ? error.message : String(error);
      return code.length > 0 ? `${message} (${code})` : message;
    }
  }
}

/** Best-effort public outbound IP of this server, so the admin can give it to the gateway. */
export async function publicIp(): Promise<string | null> {
  try {
    const response = await fetch("https://api.ipify.org", { signal: AbortSignal.timeout(4_000) });
    const text = (await response.text()).trim();
    return /^[0-9a-f.:]{3,45}$/i.test(text) ? text : null;
  } catch {
    return null;
  }
}

/** Full admin message for an unreachable gateway, including this server's IP when known. */
export async function unreachableMessage(error: unknown, gateway: string): Promise<string> {
  const reason = describeNetworkError(error, gateway);
  const code = networkErrorCode(error);
  const blocked = ["ECONNRESET", "EPIPE", "UND_ERR_SOCKET", "ECONNREFUSED", "ETIMEDOUT", "UND_ERR_CONNECT_TIMEOUT"].includes(code);
  if (!blocked) return `Could not reach ${gateway}: ${reason}`;
  const ip = await publicIp();
  const ask = ip === null
    ? `Ask ${gateway} merchant support to allowlist this server's public IP address.`
    : `Ask ${gateway} merchant support to allowlist this server's IP: ${ip}.`;
  return `Could not reach ${gateway}: ${reason} ${ask}`;
}

/** fetch with a deadline; returns status + raw text, never throws on HTTP errors. */
export async function postWithTimeout(
  url: string,
  init: { headers: Record<string, string>; body: string },
): Promise<{ status: number; text: string }> {
  const attempt = async () => {
    const response = await fetch(url, {
      method: "POST",
      headers: { "user-agent": "EmbroideryStore/1.0", ...init.headers },
      body: init.body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: "error",
    });
    return { status: response.status, text: (await response.text()).slice(0, 20_000) };
  };
  try {
    return await attempt();
  } catch (error) {
    if (!RETRYABLE.has(networkErrorCode(error))) throw error;
    await new Promise((resolve) => setTimeout(resolve, 750));
    return attempt();
  }
}

export function safeJson(text: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function str(value: unknown): string {
  return typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
}

/** Pakistan time parts (providers expect local PKT timestamps). */
export function pktParts(date: Date): Record<"y" | "m" | "d" | "h" | "i" | "s", string> {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), i: get("minute"), s: get("second") };
}
