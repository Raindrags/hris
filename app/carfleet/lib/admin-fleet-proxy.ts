import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

const BACKEND_BASE_URL = process.env.FLEET_BACKEND_URL;

export async function forwardToFleetBackend(
  req: NextRequest,
  pathSegments: string[],
): Promise<NextResponse> {
  if (!BACKEND_BASE_URL) {
    return NextResponse.json(
      {
        message:
          "FLEET_BACKEND_URL belum dikonfigurasi pada environment server.",
      },
      { status: 500 },
    );
  }

  const sanitizedPath = pathSegments
    .map((seg) => encodeURIComponent(seg))
    .join("/");

  const search = req.nextUrl.search; // termasuk '?...'
  const targetUrl = `${BACKEND_BASE_URL.replace(/\/+$/, "")}/${sanitizedPath}${search}`;

  const cookieStore = await cookies();
  const tokenFromCookie =
    cookieStore.get("access_token")?.value ||
    cookieStore.get("token")?.value ||
    cookieStore.get("session_token")?.value;

  const incomingAuth = req.headers.get("authorization");
  const incomingCookie = req.headers.get("cookie");

  const forwardHeaders = new Headers();
  forwardHeaders.set("Accept", req.headers.get("accept") || "application/json");

  const contentType = req.headers.get("content-type");
  if (contentType) {
    forwardHeaders.set("Content-Type", contentType);
  }

  if (incomingAuth) {
    forwardHeaders.set("Authorization", incomingAuth);
  } else if (tokenFromCookie) {
    forwardHeaders.set("Authorization", `Bearer ${tokenFromCookie}`);
  }

  if (incomingCookie) {
    forwardHeaders.set("Cookie", incomingCookie);
  }

  // Forward metadata client jika diperlukan audit log backend
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    forwardHeaders.set("X-Forwarded-For", forwardedFor);
  }

  const hasBody = !["GET", "HEAD"].includes(req.method.toUpperCase());
  const body = hasBody ? await req.arrayBuffer() : undefined;

  try {
    const upstreamRes = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body: body && body.byteLength > 0 ? body : undefined,
      cache: "no-store",
    });

    const upstreamContentType = upstreamRes.headers.get("content-type") || "";
    const responseHeaders = new Headers();

    if (upstreamContentType) {
      responseHeaders.set("Content-Type", upstreamContentType);
    }

    const contentDisposition = upstreamRes.headers.get("content-disposition");
    if (contentDisposition) {
      responseHeaders.set("Content-Disposition", contentDisposition);
    }

    if (upstreamRes.status === 204) {
      return new NextResponse(null, { status: 204, headers: responseHeaders });
    }

    const rawBuffer = await upstreamRes.arrayBuffer();
    return new NextResponse(rawBuffer, {
      status: upstreamRes.status,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("[Fleet Proxy Error]", { targetUrl, error });
    return NextResponse.json(
      {
        message: "Gagal menghubungi server backend Fleet Management.",
        detail: error instanceof Error ? error.message : "Unknown proxy error",
      },
      { status: 502 },
    );
  }
}
