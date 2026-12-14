import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

function getBackendBaseUrl(): string {
  const rawUrl =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_BACKEND_API_URL ||
    "http://localhost:3434";

  return rawUrl.replace(/\/+$/, "");
}

// Endpoint yang berada di bawah @Controller('fleet') pada BookingsController
const FLEET_CONTROLLER_PREFIXES = new Set([
  "bookings",
  "key-logs",
  "notifications",
  "reports",
]);

function resolveBackendSegments(pathSegments: string[]): string[] {
  if (pathSegments.length === 0) return pathSegments;
  const firstSegment = pathSegments[0].toLowerCase();

  if (firstSegment === "fleet") {
    return pathSegments;
  }

  // Endpoint availability kendaraan berada di BookingsController (@Controller('fleet'))
  if (
    firstSegment === "vehicles" &&
    pathSegments.length >= 3 &&
    pathSegments[2]?.toLowerCase() === "availability"
  ) {
    return ["fleet", ...pathSegments];
  }

  if (FLEET_CONTROLLER_PREFIXES.has(firstSegment)) {
    return ["fleet", ...pathSegments];
  }

  return pathSegments;
}

function parseUserDataCookie(raw?: string): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    try {
      return JSON.parse(decodeURIComponent(raw)) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

export async function forwardToFleetBackend(
  req: NextRequest,
  pathSegments: string[],
): Promise<NextResponse> {
  const backendBaseUrl = getBackendBaseUrl();
  const resolvedSegments = resolveBackendSegments(pathSegments);
  const sanitizedPath = resolvedSegments
    .map((seg) => encodeURIComponent(seg))
    .join("/");

  const search = req.nextUrl.search;
  const targetUrl = `${backendBaseUrl}/${sanitizedPath}${search}`;

  const cookieStore = await cookies();
  const parsedUser = parseUserDataCookie(cookieStore.get("user_data")?.value);

  const tokenFromCookie =
    cookieStore.get("access_token")?.value ||
    cookieStore.get("token")?.value ||
    cookieStore.get("session_token")?.value ||
    (typeof parsedUser?.accessToken === "string"
      ? parsedUser.accessToken
      : undefined) ||
    (typeof parsedUser?.token === "string" ? parsedUser.token : undefined);

  const incomingAuth = req.headers.get("authorization");
  const incomingCookie = req.headers.get("cookie");

  if (!parsedUser && !incomingAuth && !tokenFromCookie) {
    return NextResponse.json(
      { message: "Sesi pengguna tidak ditemukan. Silakan login ulang." },
      { status: 401 },
    );
  }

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

  if (parsedUser?.id) {
    forwardHeaders.set("x-user-id", String(parsedUser.id));
  }
  if (parsedUser?.name) {
    // Hindari error ByteString jika nama mengandung karakter non-ASCII
    const safeName = String(parsedUser.name).replace(/[^\x20-\x7E]/g, "");
    if (safeName) {
      forwardHeaders.set("x-user-name", safeName);
    }
  }
  if (parsedUser?.role) {
    forwardHeaders.set("x-user-role", String(parsedUser.role));
  }

  if (incomingCookie) {
    forwardHeaders.set("Cookie", incomingCookie);
  }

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
    console.error("[Fleet Proxy Error]", {
      method: req.method,
      backendBaseUrl,
      targetUrl,
      error,
    });
    return NextResponse.json(
      {
        message: "Gagal menghubungi server backend Fleet Management.",
        detail: error instanceof Error ? error.message : "Unknown proxy error",
      },
      { status: 502 },
    );
  }
}