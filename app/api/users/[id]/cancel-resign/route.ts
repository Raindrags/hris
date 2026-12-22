import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API_URL =
  process.env.BACKEND_API_URL || "https://hris.maitreyawirads.dpdns.org";

export async function PATCH(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;

    const cookieStore = await cookies();
    const token =
      cookieStore.get("access_token")?.value ||
      cookieStore.get("token")?.value;

    const headers: Record<string, string> = {};
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(
      `${API_URL}/users/${encodeURIComponent(id)}/cancel-resign`,
      {
        method: "PATCH",
        headers,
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
    console.error("Proxy Cancel Resign Error:", error);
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