import { NextRequest, NextResponse } from "next/server";

const BACKEND_BASE_URL = process.env.BACKEND_API_URL;

function parseUpstreamBody(rawText: string): Record<string, unknown> {
  if (!rawText) return {};
  try {
    return JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    return { message: rawText };
  }
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  if (!BACKEND_BASE_URL) {
    return NextResponse.json(
      { message: "BACKEND_API_URL belum dikonfigurasi di server." },
      { status: 500 },
    );
  }

  const { token } = await context.params;
  const targetUrl = `${BACKEND_BASE_URL.replace(/\/+$/, "")}/fleet/magic-link/${encodeURIComponent(token)}`;

  try {
    const res = await fetch(targetUrl, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    const rawText = await res.text();
    const data = parseUpstreamBody(rawText);

    if (!res.ok) {
      console.error("[Magic Link Proxy GET Error]", {
        targetUrl,
        status: res.status,
        response: data,
      });
    }

    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error("[Magic Link Proxy GET Exception]", { targetUrl, error });
    return NextResponse.json(
      {
        message:
          "Gagal menghubungi server backend untuk verifikasi Magic Link.",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 502 },
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  if (!BACKEND_BASE_URL) {
    return NextResponse.json(
      {
        success: false,
        message: "BACKEND_API_URL belum dikonfigurasi di server.",
      },
      { status: 500 },
    );
  }

  const { token } = await context.params;
  const targetUrl = `${BACKEND_BASE_URL.replace(/\/+$/, "")}/fleet/magic-link/${encodeURIComponent(token)}`;

  try {
    const body = await req.json();
    const res = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const rawText = await res.text();
    const data = parseUpstreamBody(rawText);

    if (!res.ok) {
      console.error("[Magic Link Proxy POST Error]", {
        targetUrl,
        status: res.status,
        response: data,
      });
    }

    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error("[Magic Link Proxy POST Exception]", { targetUrl, error });
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengirim keputusan persetujuan ke backend.",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 502 },
    );
  }
}
