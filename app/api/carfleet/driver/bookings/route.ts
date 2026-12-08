import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import type {
  DriverBookingItem,
  DriverProfile,
} from "@/app/carfleet/types/driver-fleet";

const BACKEND_BASE_URL = process.env.BACKEND_API_URL;

const ACTIVE_STATUSES = new Set([
  "KEY_HANDED_OVER",
  "ON_TRIP",
  "APPROVED",
  "CONFIRMED",
]);

function parseJsonSafe(raw: string): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return { message: raw };
  }
}

export async function GET(req: NextRequest) {
  if (!BACKEND_BASE_URL) {
    return NextResponse.json(
      { message: "BACKEND_API_URL belum dikonfigurasi di server." },
      { status: 500 },
    );
  }

  const cookieStore = await cookies();
  const tokenFromCookie =
    cookieStore.get("access_token")?.value ||
    cookieStore.get("token")?.value ||
    cookieStore.get("session_token")?.value;

  const userIdFromCookie =
    cookieStore.get("user_id")?.value ||
    req.headers.get("x-user-id") ||
    req.nextUrl.searchParams.get("driverId") ||
    "";

  const headers = new Headers({ Accept: "application/json" });
  const incomingAuth = req.headers.get("authorization");
  const incomingCookie = req.headers.get("cookie");

  if (incomingAuth) {
    headers.set("Authorization", incomingAuth);
  } else if (tokenFromCookie) {
    headers.set("Authorization", `Bearer ${tokenFromCookie}`);
  }
  if (incomingCookie) {
    headers.set("Cookie", incomingCookie);
  }
  if (userIdFromCookie) {
    headers.set("x-user-id", userIdFromCookie);
  }

  const baseUrl = BACKEND_BASE_URL.replace(/\/+$/, "");
  const query = new URLSearchParams();
  if (userIdFromCookie) {
    query.set("driverId", userIdFromCookie);
  }

  const bookingsUrl = `${baseUrl}/fleet/bookings${query.toString() ? `?${query.toString()}` : ""}`;

  try {
    const res = await fetch(bookingsUrl, {
      method: "GET",
      headers,
      cache: "no-store",
    });

    const rawText = await res.text();
    const parsed = parseJsonSafe(rawText);

    if (!res.ok) {
      return NextResponse.json(
        parsed || { message: "Gagal memuat daftar tugas driver." },
        { status: res.status },
      );
    }

    const allBookings: DriverBookingItem[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as { data?: unknown })?.data)
        ? ((parsed as { data: DriverBookingItem[] }).data)
        : [];

    // Kumpulkan daftar driver unik dari booking yang memiliki penugasan driver
    const driverMap = new Map<string, DriverProfile>();
    for (const b of allBookings) {
      if (b.driverId) {
        driverMap.set(b.driverId, {
          id: b.driverId,
          name: b.driverName || "Driver Operasional",
          role: "DRIVER",
          divisi: "Transportasi GA",
        });
      }
    }

    const drivers = Array.from(driverMap.values());
    const resolvedDriverId =
      userIdFromCookie || (drivers.length === 1 ? drivers[0].id : "");

    const driverBookings = resolvedDriverId
      ? allBookings.filter((b) => b.driverId === resolvedDriverId)
      : allBookings.filter((b) => Boolean(b.driverId));

    const activeTasks = driverBookings
      .filter((b) => ACTIVE_STATUSES.has(b.status))
      .sort(
        (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
      );

    const completedHistory = driverBookings
      .filter((b) => b.status === "COMPLETED")
      .sort(
        (a, b) =>
          new Date(b.actualReturnAt || b.endAt).getTime() -
          new Date(a.actualReturnAt || a.endAt).getTime(),
      );

    const activeDriver: DriverProfile | null = resolvedDriverId
      ? driverMap.get(resolvedDriverId) || {
          id: resolvedDriverId,
          name: "Driver Operasional",
          role: "DRIVER",
          divisi: "Transportasi GA",
        }
      : drivers[0] || null;

    return NextResponse.json({
      driver: activeDriver,
      drivers,
      activeTasks,
      completedHistory,
    });
  } catch (error) {
    return NextResponse.json(
      {
        message: "Gagal menghubungi server backend untuk halaman driver.",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 502 },
    );
  }
}