import { NextResponse, type NextRequest } from "next/server";
import { requestIp } from "@/lib/api.server";
import { serverEnv } from "@/lib/env.server";

/** The browser sends a picture shrunk to about 1024 px, so anything larger is not from our page. */
const MAX_BYTES = 3 * 1024 * 1024;

/** Passes the visitor's picture to the backend, which compares it with the designs and does not keep it. */
export async function POST(request: NextRequest) {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (!Number.isFinite(length) || length <= 0 || length > MAX_BYTES) {
    return NextResponse.json({ title: "Picture is too large" }, { status: 413 });
  }
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.startsWith("multipart/form-data") || request.body === null) {
    return NextResponse.json({ title: "Invalid upload" }, { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${serverEnv.backendUrl}/v1/search/picture`, {
      method: "POST",
      headers: {
        "content-type": contentType,
        "content-length": String(length),
        "x-internal-key": serverEnv.internalKey,
        "x-client-ip": await requestIp(),
      },
      body: request.body,
      // Required by Node fetch when streaming a request body.
      duplex: "half",
      signal: AbortSignal.timeout(20_000),
    } as RequestInit & { duplex: "half" });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ title: "Search is not available right now" }, { status: 503 });
  }

  const body = await upstream.text();
  return new NextResponse(body, { status: upstream.status, headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" } });
}
