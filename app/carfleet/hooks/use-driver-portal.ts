"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type {
  DriverBookingItem,
  DriverDashboardResponse,
  DriverProfile,
  ReturnReportPayload,
  StartTripPayload,
} from "@/app/carfleet/types/driver-fleet";

export function useDriverPortal(initialDriverId?: string) {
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

  const fetchDriverTasks = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const qs = selectedDriverId
        ? `?driverId=${encodeURIComponent(selectedDriverId)}`
        : "";
      const res = await fetch(`/api/carfleet/driver/bookings${qs}`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          ...(selectedDriverId ? { "x-user-id": selectedDriverId } : {}),
        },
        cache: "no-store",
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message || "Gagal memuat tugas perjalanan driver.");
      }

      const payload = data as DriverDashboardResponse;
      setDriver(payload.driver || null);
      setDrivers(Array.isArray(payload.drivers) ? payload.drivers : []);
      setActiveTasks(
        Array.isArray(payload.activeTasks) ? payload.activeTasks : [],
      );
      setCompletedHistory(
        Array.isArray(payload.completedHistory) ? payload.completedHistory : [],
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memuat data driver.",
      );
    } finally {
      setLoading(false);
    }
  }, [selectedDriverId]);

  useEffect(() => {
    fetchDriverTasks();
  }, [fetchDriverTasks]);

  const submitStartTrip = async (
    bookingId: string,
    payload: StartTripPayload,
  ): Promise<boolean> => {
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/carfleet/driver/bookings/${encodeURIComponent(bookingId)}/start-trip`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(driver?.id ? { "x-user-id": driver.id } : {}),
          },
          body: JSON.stringify(payload),
        },
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message || "Gagal memulai perjalanan.");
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
  };

  const submitReturnReport = async (
    bookingId: string,
    payload: ReturnReportPayload,
  ): Promise<boolean> => {
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/carfleet/driver/bookings/${encodeURIComponent(bookingId)}/return`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(driver?.id ? { "x-user-id": driver.id } : {}),
          },
          body: JSON.stringify(payload),
        },
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message || "Gagal menyimpan laporan pengembalian.");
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
  };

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