import { NextRequest, NextResponse } from "next/server";

const BACKEND_BASE_URL = (
  process.env.BACKEND_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:3001"
).replace(/\/+$/, "");

function buildBackendCandidates(token: string): string[] {
  const encoded = encodeURIComponent(token);
  return [
    `${BACKEND_BASE_URL}/carfleet/bookings/magic-link/${encoded}`,
    `${BACKEND_BASE_URL}/carfleet/magic-link/${encoded}`,
    `${BACKEND_BASE_URL}/bookings/magic-link/${encoded}`,
    `${BACKEND_BASE_URL}/api/carfleet/bookings/magic-link/${encoded}`,
  ];
}

async function forwardWithFallback(
  candidates: string[],
  init: RequestInit
): Promise<Response> {
  let lastResponse: Response | null = null;

  for (const url of candidates) {
    const res = await fetch(url, {
      ...init,
      cache: "no-store",
    });

    if (res.status !== 404) {
      return res;
    }
    lastResponse = res;
  }

  return (
    lastResponse ??
    new Response(
      JSON.stringify({ message: "Endpoint magic link backend tidak ditemukan." }),
      { status: 404, headers: { "Content-Type": "application/json" } }
    )
  );
}

function buildForwardHeaders(req: NextRequest): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  const authHeader = req.headers.get("authorization");
  if (authHeader) headers["Authorization"] = authHeader;

  const cookieHeader = req.headers.get("cookie");
  if (cookieHeader) headers["Cookie"] = cookieHeader;

  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) headers["X-Forwarded-For"] = forwardedFor;

  return headers;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    if (!token?.trim()) {
      return NextResponse.json(
        { valid: false, isUsed: false, message: "Token magic link tidak valid." },
        { status: 400 }
      );
    }

    const backendRes = await forwardWithFallback(
      buildBackendCandidates(token),
      {
        method: "GET",
        headers: buildForwardHeaders(req),
      }
    );

    const rawText = await backendRes.text();
    let payload: Record<string, unknown> = {};
    try {
      payload = rawText ? JSON.parse(rawText) : {};
    } catch {
      payload = { message: rawText || "Respons backend tidak valid." };
    }

    if (!backendRes.ok) {
      return NextResponse.json(
        {
          valid: false,
          isUsed: Boolean(payload.isUsed),
          isExpired: Boolean(payload.isExpired),
          message:
            (payload.message as string) ||
            "Tautan persetujuan tidak ditemukan atau sudah kedaluwarsa.",
          booking: payload.booking ?? null,
        },
        { status: backendRes.status }
      );
    }

    // Normalisasi struktur respons agar konsisten di frontend
    const booking = (payload.booking ?? payload.data ?? payload) as Record<
      string,
      unknown
    >;
    const status = String(booking?.status ?? "PENDING");
    const isUsed =
      typeof payload.isUsed === "boolean"
        ? payload.isUsed
        : status !== "PENDING";

    return NextResponse.json({
      valid: payload.valid !== false,
      isUsed,
      isExpired: Boolean(payload.isExpired),
      message: payload.message ?? null,
      booking,
      approver: payload.approver ?? null,
      availableVehicles: payload.availableVehicles ?? [],
      availableDrivers: payload.availableDrivers ?? [],
    });
  } catch (error) {
    console.error("[MagicLink Proxy GET Error]:", error);
    return NextResponse.json(
      {
        valid: false,
        isUsed: false,
        message: "Gagal terhubung ke server backend. Silakan coba beberapa saat lagi.",
      },
      { status: 502 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    if (!token?.trim()) {
      return NextResponse.json(
        { success: false, message: "Token magic link tidak valid." },
        { status: 400 }
      );
    }

    const body = await req.json();

    if (body.decision !== "APPROVED" && body.decision !== "REJECTED") {
      return NextResponse.json(
        { success: false, message: "Keputusan harus APPROVED atau REJECTED." },
        { status: 400 }
      );
    }

    if (
      body.decision === "REJECTED" &&
      (!body.rejectionReason || !String(body.rejectionReason).trim())
    ) {
      return NextResponse.json(
        { success: false, message: "Alasan penolakan wajib diisi." },
        { status: 400 }
      );
    }

    const backendRes = await forwardWithFallback(
      buildBackendCandidates(token),
      {
        method: "POST",
        headers: buildForwardHeaders(req),
        body: JSON.stringify(body),
      }
    );

    const rawText = await backendRes.text();
    let payload: Record<string, unknown> = {};
    try {
      payload = rawText ? JSON.parse(rawText) : {};
    } catch {
      payload = { message: rawText || "Respons backend tidak valid." };
    }

    if (!backendRes.ok) {
      return NextResponse.json(
        {
          success: false,
          message:
            (payload.message as string) ||
            "Gagal memproses persetujuan booking.",
        },
        { status: backendRes.status }
      );
    }

    const updatedBooking = payload.booking ?? payload.data ?? payload;

    return NextResponse.json({
      success: true,
      message:
        (payload.message as string) ||
        (body.decision === "APPROVED"
          ? "Booking berhasil disetujui."
          : "Booking berhasil ditolak."),
      booking: updatedBooking,
    });
  } catch (error) {
    console.error("[MagicLink Proxy POST Error]:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Terjadi gangguan jaringan saat mengirim keputusan ke server.",
      },
      { status: 502 }
    );
  }
}