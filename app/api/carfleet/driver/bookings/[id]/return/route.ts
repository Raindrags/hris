import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

const BACKEND_BASE_URL = process.env.BACKEND_API_URL;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!BACKEND_BASE_URL) {
    return NextResponse.json(
      { message: "BACKEND_API_URL belum dikonfigurasi di server." },
      { status: 500 },
    );
  }

  const { id } = await context.params;
  const cookieStore = await cookies();
  const tokenFromCookie =
    cookieStore.get("access_token")?.value ||
    cookieStore.get("token")?.value ||
    cookieStore.get("session_token")?.value;

  const headers = new Headers({
    "Content-Type": "application/json",
    Accept: "application/json",
  });

  const incomingAuth = req.headers.get("authorization");
  const incomingCookie = req.headers.get("cookie");
  const userId = req.headers.get("x-user-id");

  if (incomingAuth) headers.set("Authorization", incomingAuth);
  else if (tokenFromCookie)
    headers.set("Authorization", `Bearer ${tokenFromCookie}`);
  if (incomingCookie) headers.set("Cookie", incomingCookie);
  if (userId) headers.set("x-user-id", userId);

  const targetUrl = `${BACKEND_BASE_URL.replace(/\/+$/, "")}/fleet/bookings/${encodeURIComponent(id)}/return`;

  try {
    const body = await req.json();
    const res = await fetch(targetUrl, {
      method: "PATCH",
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const rawText = await res.text();
    let data: unknown = {};
    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { message: rawText };
      }
    }

    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    return NextResponse.json(
      {
        message: "Gagal menyimpan laporan pengembalian kendaraan.",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 502 },
    );
  }
}