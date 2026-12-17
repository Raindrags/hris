"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type {
  DriverBookingItem,
  DriverDashboardResponse,
  DriverProfile,
  ReturnReportPayload,
  StartTripPayload,
} from "@/app/carfleet/types/driver-fleet";

export interface DriverPortalActor {
  id: string;
  name?: string;
  role?: string;
}

export interface UseDriverPortalOptions {
  currentUser?: DriverPortalActor | null;
  /** Set false selama data user login masih dimuat di sisi client */
  ready?: boolean;
}

const ADMIN_ROLES = new Set([
  "ADMIN",
  "ADMIN_GA",
  "SUPER_ADMIN",
  "SUPERADMIN",
]);

function getBookingDriverId(booking: DriverBookingItem): string | undefined {
  const rec = booking as unknown as Record<string, unknown>;
  if (typeof rec.driverId === "string" && rec.driverId.trim()) {
    return rec.driverId.trim();
  }
  if (rec.driver && typeof rec.driver === "object") {
    const id = (rec.driver as Record<string, unknown>).id;
    if (typeof id === "string" && id.trim()) return id.trim();
  }
  return undefined;
}

function getBookingUserId(booking: DriverBookingItem): string | undefined {
  const rec = booking as unknown as Record<string, unknown>;
  if (typeof rec.userId === "string" && rec.userId.trim()) {
    return rec.userId.trim();
  }
  if (booking.user?.id) {
    return booking.user.id;
  }
  return undefined;
}

function resolveActionUserId(
  booking: DriverBookingItem | null,
  options: {
    effectiveDriverId: string;
    driverId?: string;
    currentUserId?: string;
  },
): string | undefined {
  if (booking) {
    const bookingDriverId = getBookingDriverId(booking);
    const bookingUserId = getBookingUserId(booking);
    const isSelfDrive =
      !bookingDriverId ||
      (Boolean(bookingUserId) && bookingDriverId === bookingUserId);

    if (isSelfDrive) {
      if (
        options.currentUserId &&
        (!bookingUserId || options.currentUserId === bookingUserId)
      ) {
        return options.currentUserId;
      }
      return (
        options.effectiveDriverId ||
        bookingUserId ||
        options.currentUserId ||
        options.driverId
      );
    }

    return (
      options.effectiveDriverId ||
      bookingDriverId ||
      options.driverId ||
      options.currentUserId
    );
  }

  return options.effectiveDriverId || options.driverId || options.currentUserId;
}

async function safeParseJson(
  res: Response,
): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await res.json();
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function extractErrorMessage(
  data: Record<string, unknown> | null,
  fallback: string,
): string {
  const msg = data?.message;
  if (typeof msg === "string" && msg.trim()) return msg;
  if (Array.isArray(msg)) {
    const joined = msg
      .filter(
        (item): item is string =>
          typeof item === "string" && item.trim().length > 0,
      )
      .join(", ");
    if (joined) return joined;
  }
  return fallback;
}

export function useDriverPortal(
  initialDriverId?: string,
  options?: UseDriverPortalOptions,
) {
  const currentUser = options?.currentUser ?? null;
  const ready = options?.ready ?? true;

  const [selectedDriverId, setSelectedDriverId] = useState<string>(
    initialDriverId || "",
  );
  const [driver, setDriver] = useState<DriverProfile | null>(null);
  const [drivers, setDrivers] = useState<DriverProfile[]>([]);
  const [activeTasks, setActiveTasks] = useState<DriverBookingItem[]>([]);
  const [completedHistory, setCompletedHistory] = useState<DriverBookingItem[]>(
    [],
  );

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [startTripTarget, setStartTripTarget] =
    useState<DriverBookingItem | null>(null);
  const [returnTarget, setReturnTarget] = useState<DriverBookingItem | null>(
    null,
  );
  const [detailBookingId, setDetailBookingId] = useState<string | null>(null);

  const fetchSeqRef = useRef(0);
  const prevInitialDriverIdRef = useRef(initialDriverId);

  // Sinkronkan selectedDriverId hanya saat prop initialDriverId benar-benar berubah
  useEffect(() => {
    if (prevInitialDriverIdRef.current !== initialDriverId) {
      prevInitialDriverIdRef.current = initialDriverId;
      setSelectedDriverId(initialDriverId || "");
    }
  }, [initialDriverId]);

  const normalizedRole = String(currentUser?.role || "").toUpperCase();
  const isAdminUser = ADMIN_ROLES.has(normalizedRole);
  const isDriverUser = normalizedRole === "DRIVER";

  const effectiveDriverId =
    selectedDriverId || (isDriverUser && currentUser?.id ? currentUser.id : "");

  // Cegah request ke /api/carfleet/driver/bookings (yang bisa fallback ke drivers[0])
  // saat halaman dibuka oleh user non-driver dan non-admin tanpa ?driverId eksplisit
  const skipDriverFetch =
    Boolean(currentUser?.id) &&
    !isAdminUser &&
    !isDriverUser &&
    !selectedDriverId;

  const fetchDriverTasks = useCallback(async () => {
    if (!ready) return;

    if (skipDriverFetch) {
      fetchSeqRef.current += 1;
      setDriver(null);
      setDrivers([]);
      setActiveTasks([]);
      setCompletedHistory([]);
      setError(null);
      setLoading(false);
      return;
    }

    const requestId = ++fetchSeqRef.current;
    setLoading(true);
    setError(null);

    try {
      const qs = effectiveDriverId
        ? `?driverId=${encodeURIComponent(effectiveDriverId)}`
        : "";
      const res = await fetch(`/api/carfleet/driver/bookings${qs}`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          ...(effectiveDriverId ? { "x-user-id": effectiveDriverId } : {}),
        },
        cache: "no-store",
      });

      const data = await safeParseJson(res);
      if (requestId !== fetchSeqRef.current) return;

      if (!res.ok) {
        throw new Error(
          extractErrorMessage(data, "Gagal memuat tugas perjalanan driver."),
        );
      }

      const payload = (data ?? {}) as unknown as DriverDashboardResponse;
      setDriver(payload.driver || null);
      setDrivers(Array.isArray(payload.drivers) ? payload.drivers : []);
      setActiveTasks(
        Array.isArray(payload.activeTasks) ? payload.activeTasks : [],
      );
      setCompletedHistory(
        Array.isArray(payload.completedHistory) ? payload.completedHistory : [],
      );
    } catch (err) {
      if (requestId !== fetchSeqRef.current) return;
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memuat data driver.",
      );
    } finally {
      if (requestId === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [ready, skipDriverFetch, effectiveDriverId]);

  useEffect(() => {
    void fetchDriverTasks();
    return () => {
      fetchSeqRef.current += 1;
    };
  }, [fetchDriverTasks]);

  const submitStartTrip = useCallback(
    async (
      bookingId: string,
      payload: StartTripPayload,
    ): Promise<boolean> => {
      setSubmitting(true);
      try {
        const targetBooking =
          (startTripTarget?.id === bookingId ? startTripTarget : null) ||
          activeTasks.find((b) => b.id === bookingId) ||
          completedHistory.find((b) => b.id === bookingId) ||
          null;

        const actorUserId = resolveActionUserId(targetBooking, {
          effectiveDriverId,
          driverId: driver?.id,
          currentUserId: currentUser?.id,
        });

        const res = await fetch(
          `/api/carfleet/driver/bookings/${encodeURIComponent(bookingId)}/start-trip`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              ...(actorUserId ? { "x-user-id": actorUserId } : {}),
            },
            body: JSON.stringify(payload),
          },
        );

        const data = await safeParseJson(res);
        if (!res.ok) {
          throw new Error(
            extractErrorMessage(data, "Gagal memulai perjalanan."),
          );
        }

        toast.success(`Perjalanan ${bookingId} dimulai!`);
        setStartTripTarget(null);
        await fetchDriverTasks();
        return true;
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Gagal memulai perjalanan.",
        );
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [
      startTripTarget,
      activeTasks,
      completedHistory,
      effectiveDriverId,
      driver?.id,
      currentUser?.id,
      fetchDriverTasks,
    ],
  );

  const submitReturnReport = useCallback(
    async (
      bookingId: string,
      payload: ReturnReportPayload,
    ): Promise<boolean> => {
      setSubmitting(true);
      try {
        const targetBooking =
          (returnTarget?.id === bookingId ? returnTarget : null) ||
          activeTasks.find((b) => b.id === bookingId) ||
          completedHistory.find((b) => b.id === bookingId) ||
          null;

        const actorUserId = resolveActionUserId(targetBooking, {
          effectiveDriverId,
          driverId: driver?.id,
          currentUserId: currentUser?.id,
        });

        const res = await fetch(
          `/api/carfleet/driver/bookings/${encodeURIComponent(bookingId)}/return`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              ...(actorUserId ? { "x-user-id": actorUserId } : {}),
            },
            body: JSON.stringify(payload),
          },
        );

        const data = await safeParseJson(res);
        if (!res.ok) {
          throw new Error(
            extractErrorMessage(data, "Gagal menyimpan laporan pengembalian."),
          );
        }

        toast.success(
          `Booking ${bookingId} selesai! Data otomatis masuk ke Laporan Bulanan.`,
        );
        setReturnTarget(null);
        await fetchDriverTasks();
        return true;
      } catch (err) {
        toast.error(
          err instanceof Error
            ? err.message
            : "Gagal menyimpan laporan pengembalian.",
        );
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [
      returnTarget,
      activeTasks,
      completedHistory,
      effectiveDriverId,
      driver?.id,
      currentUser?.id,
      fetchDriverTasks,
    ],
  );

  return {
    driver,
    drivers,
    selectedDriverId,
    setSelectedDriverId,
    activeTasks,
    completedHistory,
    loading,
    error,
    submitting,
    startTripTarget,
    setStartTripTarget,
    returnTarget,
    setReturnTarget,
    detailBookingId,
    setDetailBookingId,
    refresh: fetchDriverTasks,
    submitStartTrip,
    submitReturnReport,
  };
}