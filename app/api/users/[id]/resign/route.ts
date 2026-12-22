import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API_URL =
  process.env.BACKEND_API_URL || "https://hris.maitreyawirads.dpdns.org";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const cookieStore = await cookies();
    const token =
      cookieStore.get("access_token")?.value ||
      cookieStore.get("token")?.value;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(
      `${API_URL}/users/${encodeURIComponent(id)}/resign`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify(body),
      },
    );

    const text = await res.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = {
        success: false,
        message: `Backend merespons non-JSON (Status ${res.status})`,
      };
    }

    return NextResponse.json(data, { status: res.status });
  } catch (error: any) {
    console.error("Proxy Resign Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menghubungi server backend.",
        errorDetail: error?.message,
      },
      { status: 500 },
    );
  }
}