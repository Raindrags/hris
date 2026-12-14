"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MessageCircle,
  Navigation,
  Phone,
  RefreshCw,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useDriverPortal } from "@/app/carfleet/hooks/use-driver-portal";
import type {
  DriverBookingItem,
  DriverBookingStatus,
} from "@/app/carfleet/types/driver-fleet";
import { DriverStartTripModal } from "./DriverStartTripModal";
import { DriverReturnReportModal } from "./DriverReturnReportModal";

interface DriverPortalViewProps {
  initialDriverId?: string;
}

interface ApprovedRideShareInfo {
  id: string;
  picName: string;
  picPhone: string | null;
  passengerCount: number;
  pickupLocation: string | null;
  destination: string | null;
  note: string | null;
}

const STATUS_BADGE_MAP: Record<DriverBookingStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  APPROVED: "bg-sky-100 text-sky-800 border-sky-200",
  CONFIRMED: "bg-indigo-100 text-indigo-800 border-indigo-200",
  KEY_HANDED_OVER: "bg-purple-100 text-purple-800 border-purple-200",
  ON_TRIP: "bg-blue-600 text-white border-blue-700",
  COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200",
  CANCELLED: "bg-slate-200 text-slate-700 border-slate-300",
};

function formatKm(num: number | null | undefined): string {
  if (num === null || num === undefined) return "-";
  return `${Number(num).toLocaleString("id-ID")} km`;
}

function formatRupiah(num: number | null | undefined): string {
  const val = Number(num) || 0;
  return `Rp ${val.toLocaleString("id-ID")}`;
}

function formatFuelBarDiff(diff: number | null | undefined): string {
  if (diff === null || diff === undefined) return "-";
  const n = Number(diff);
  if (n > 0) return `+${n} bar`;
  if (n < 0) return `${n} bar`;
  return "0 bar (Tetap)";
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTimeOnly(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  return d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isBookingOverdue(b: DriverBookingItem): boolean {
  if (!["ON_TRIP", "KEY_HANDED_OVER"].includes(b.status)) return false;
  return new Date(b.endAt).getTime() < Date.now();
}

function getOverdueMinutes(b: DriverBookingItem): number {
  const diff = Date.now() - new Date(b.endAt).getTime();
  return Math.max(0, Math.floor(diff / 60000));
}

function formatTelHref(rawPhone: string): string {
  return `tel:${rawPhone.replace(/[^\d+]/g, "")}`;
}

function formatWaUrl(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
}

/**
 * Ekstrak daftar peserta ride-share yang sudah berstatus APPROVED oleh Admin GA
 * beserta jumlah penumpang dan nomor PIC masing-masing.
 */
function extractApprovedRideShares(
  booking: DriverBookingItem,
): ApprovedRideShareInfo[] {
  const rawList = (booking as unknown as Record<string, unknown>).rideShares;
  if (!Array.isArray(rawList)) return [];

  return rawList
    .filter((item): item is Record<string, unknown> => {
      if (!item || typeof item !== "object") return false;
      const status = String(item.status || "").toUpperCase();
      return status === "APPROVED";
    })
    .map((item, idx) => {
      const userObj =
        item.user && typeof item.user === "object"
          ? (item.user as Record<string, unknown>)
          : null;

      const picName = String(
        item.picName ||
          userObj?.name ||
          item.passengerName ||
          item.requesterName ||
          `Peserta Ride Share #${idx + 1}`,
      );

      const rawPhone =
        item.contactNumber ||
        item.picPhone ||
        item.phone ||
        userObj?.phone ||
        null;

      const rawCount =
        item.passengers ?? item.passengerCount ?? item.seats ?? 1;
      const passengerCount = Math.max(1, Number(rawCount) || 1);

      return {
        id: String(item.id || `${booking.id}-rs-${idx}`),
        picName,
        picPhone: rawPhone ? String(rawPhone) : null,
        passengerCount,
        pickupLocation: item.pickupLocation
          ? String(item.pickupLocation)
          : null,
        destination: item.destination ? String(item.destination) : null,
        note: item.note ? String(item.note) : null,
      };
    });
}

export function DriverPortalView({ initialDriverId }: DriverPortalViewProps) {
  const {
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
    refresh,
    submitStartTrip,
    submitReturnReport,
  } = useDriverPortal(initialDriverId);

  const selectedDetailBooking =
    activeTasks.find((b) => b.id === detailBookingId) ||
    completedHistory.find((b) => b.id === detailBookingId) ||
    null;

  const [timelineLogs, setTimelineLogs] = useState<
    Array<{
      id: string;
      action: string;
      description: string;
      createdAt: string;
      actor?: { name: string } | null;
      actorName?: string;
    }>
  >([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  // Kumpulkan semua tugas aktif yang memiliki persetujuan ride share dari Admin GA
  const activeRideShareAlerts = useMemo(() => {
    return activeTasks
      .map((booking) => {
        const approvedShares = extractApprovedRideShares(booking);
        const rideSharePassengers = approvedShares.reduce(
          (sum, item) => sum + item.passengerCount,
          0,
        );
        const mainPassengers = Math.max(1, Number(booking.passengers) || 1);

        return {
          booking,
          approvedShares,
          rideSharePassengers,
          mainPassengers,
          totalPassengersInCar: mainPassengers + rideSharePassengers,
        };
      })
      .filter((entry) => entry.approvedShares.length > 0);
  }, [activeTasks]);

  // Sinkronisasi otomatis real-time (SSE) menggunakan nama event bertitik sesuai backend
  const activeDriverId = selectedDriverId || driver?.id;
  useEffect(() => {
    if (!activeDriverId || typeof window === "undefined") return;

    const streamUrl = `/api/carfleet/fleet/stream?userId=${encodeURIComponent(activeDriverId)}&role=DRIVER`;
    const eventSource = new EventSource(streamUrl);

    const handleRealtimeUpdate = () => {
      refresh();
    };

    eventSource.addEventListener("booking.updated", handleRealtimeUpdate);
    eventSource.addEventListener("rideshare.updated", handleRealtimeUpdate);
    eventSource.addEventListener("notification.created", handleRealtimeUpdate);

    return () => {
      eventSource.removeEventListener("booking.updated", handleRealtimeUpdate);
      eventSource.removeEventListener(
        "rideshare.updated",
        handleRealtimeUpdate,
      );
      eventSource.removeEventListener(
        "notification.created",
        handleRealtimeUpdate,
      );
      eventSource.close();
    };
  }, [activeDriverId, refresh]);

  useEffect(() => {
    if (!detailBookingId) {
      setTimelineLogs([]);
      return;
    }
    let active = true;
    setLoadingTimeline(true);
    fetch(
      `/api/carfleet/fleet/bookings/${encodeURIComponent(detailBookingId)}/timeline`,
      { cache: "no-store" },
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const logs = Array.isArray(data.activityLogs)
          ? data.activityLogs
          : Array.isArray(data.timeline)
            ? data.timeline
            : [];
        setTimelineLogs(logs);
      })
      .catch(() => {
        if (active) setTimelineLogs([]);
      })
      .finally(() => {
        if (active) setLoadingTimeline(false);
      });

    return () => {
      active = false;
    };
  }, [detailBookingId]);

  const selectedDetailRideShares = useMemo(() => {
    if (!selectedDetailBooking) return [];
    return extractApprovedRideShares(selectedDetailBooking);
  }, [selectedDetailBooking]);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-3 py-6 sm:px-6">
      {/* Header Banner Mode Driver Mobile */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-slate-900 to-indigo-900 p-5 text-white shadow-md sm:flex-row sm:items-center">
        <div>
          <div className="text-xs font-semibold text-indigo-200">
            Mode Driver Mobile
          </div>
          <h1 className="mt-0.5 text-xl font-extrabold">
            Halo, {driver?.name || "Driver Operasional"}
          </h1>
          <p className="mt-1 text-xs text-slate-300">
            Odometer awal otomatis diisi dari pemakaian terakhir kendaraan.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {drivers.length > 1 && (
            <select
              value={selectedDriverId || driver?.id || ""}
              onChange={(e) => setSelectedDriverId(e.target.value)}
              aria-label="Pilih Akun Driver"
              className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white outline-none backdrop-blur-xs"
            >
              {drivers.map((d) => (
                <option key={d.id} value={d.id} className="text-slate-900">
                  {d.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => refresh()}
            title="Muat Ulang Tugas"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-indigo-200 transition hover:bg-white/20"
          >
            <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} />
          </button>

          <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 sm:flex">
            <Navigation className="h-6 w-6 text-indigo-300" />
          </div>
        </div>
      </div>

      {/* Pemberitahuan Persetujuan Ride Share oleh Admin GA */}
      {!loading && activeRideShareAlerts.length > 0 && (
        <div className="space-y-3 rounded-2xl border-2 border-sky-300 bg-gradient-to-br from-sky-50 via-white to-indigo-50/70 p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white shadow-xs">
              <UserPlus className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wide text-sky-950">
                  Pemberitahuan Ride Share Disetujui Admin
                </h2>
                <span className="rounded-full bg-sky-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  {activeRideShareAlerts.reduce(
                    (acc, item) => acc + item.rideSharePassengers,
                    0,
                  )}{" "}
                  Orang Ikut Mobil
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Admin GA telah menyetujui penumpang tambahan (ride share) pada
                perjalanan aktif Anda. Pastikan berkoordinasi dengan PIC
                sebelum berangkat.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {activeRideShareAlerts.map(
              ({
                booking,
                approvedShares,
                rideSharePassengers,
                mainPassengers,
                totalPassengersInCar,
              }) => (
                <div
                  key={`rs-alert-${booking.id}`}
                  className="rounded-xl border border-sky-200 bg-white p-3.5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <div className="text-xs font-bold text-slate-900">
                      {booking.code || booking.id} — {booking.destination}
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-extrabold text-indigo-800">
                      <Users className="h-3.5 w-3.5 text-indigo-600" />
                      <span>
                        +{rideSharePassengers} Orang Ride Share (Total{" "}
                        {totalPassengersInCar} Orang di Mobil)
                      </span>
                    </div>
                  </div>

                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Rincian kapasitas: <strong>{mainPassengers} orang</strong>{" "}
                    pemohon utama + <strong>{rideSharePassengers} orang</strong>{" "}
                    peserta ride share.
                  </p>

                  <div className="mt-2.5 space-y-2">
                    {approvedShares.map((rs) => (
                      <div
                        key={rs.id}
                        className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-extrabold text-slate-900">
                              PIC: {rs.picName}
                            </span>
                            <span className="rounded-md bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                              {rs.passengerCount} orang ikut
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-600">
                            Nomor PIC:{" "}
                            <strong className="font-mono text-slate-800">
                              {rs.picPhone || "Nomor belum tersedia"}
                            </strong>
                          </div>
                          {(rs.pickupLocation || rs.destination || rs.note) && (
                            <p className="mt-0.5 text-[10px] text-slate-500">
                              {rs.pickupLocation
                                ? `Titik Jemput: ${rs.pickupLocation}`
                                : ""}
                              {rs.pickupLocation && rs.destination ? " • " : ""}
                              {rs.destination ? `Tujuan: ${rs.destination}` : ""}
                              {rs.note ? ` (${rs.note})` : ""}
                            </p>
                          )}
                        </div>

                        {rs.picPhone && (
                          <div className="flex shrink-0 items-center gap-1.5">
                            <a
                              href={formatTelHref(rs.picPhone)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100"
                            >
                              <Phone className="h-3 w-3 text-indigo-600" />
                              Telepon
                            </a>
                            <a
                              href={formatWaUrl(rs.picPhone)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-emerald-700"
                            >
                              <MessageCircle className="h-3 w-3" />
                              WhatsApp
                            </a>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ),
            )}
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => refresh()}
            className="rounded-xl text-xs"
          >
            Coba Lagi
          </Button>
        </div>
      )}

      {/* Section 1: Tugas Perjalanan Aktif */}
      <section className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
          Tugas Perjalanan Aktif ({activeTasks.length})
        </h2>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-44 rounded-2xl" />
            <Skeleton className="h-44 rounded-2xl" />
          </div>
        ) : activeTasks.length === 0 ? (
          <Card className="rounded-2xl border-slate-200 p-8 text-center text-xs text-slate-400 shadow-xs">
            Tidak ada tugas perjalanan aktif.
          </Card>
        ) : (
          <div className="space-y-4">
            {activeTasks.map((b) => {
              const overdue = isBookingOverdue(b);
              const requesterName = b.user?.name || b.picName;
              const startKmDisplay = b.startKm ?? b.vehicle?.currentKm ?? 0;
              const approvedShares = extractApprovedRideShares(b);
              const rideSharePassengers = approvedShares.reduce(
                (sum, item) => sum + item.passengerCount,
                0,
              );
              const totalPassengersInCar =
                Math.max(1, Number(b.passengers) || 1) + rideSharePassengers;

              return (
                <Card
                  key={b.id}
                  className={`overflow-hidden rounded-2xl border shadow-xs ${
                    overdue
                      ? "border-rose-300 ring-1 ring-rose-200"
                      : "border-slate-200"
                  }`}
                >
                  {overdue && (
                    <div className="flex items-center gap-2 bg-rose-600 px-4 py-2.5 text-xs font-bold text-white">
                      <BellRing className="h-4 w-4 shrink-0" />
                      <span>
                        Waktu perjalanan telah habis ({getOverdueMinutes(b)}{" "}
                        menit lalu). Segera laporkan pengembalian setelah tiba!
                      </span>
                    </div>
                  )}

                  <div className="space-y-3 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-slate-900">
                        {b.code || b.id}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {approvedShares.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-100 px-2.5 py-0.5 text-[10px] font-bold text-sky-800">
                            <UserPlus className="h-3 w-3" />+
                            {rideSharePassengers} Ride Share
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                            STATUS_BADGE_MAP[b.status] ||
                            "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {b.status.replace(/_/g, " ")}
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="text-base font-bold text-slate-900">
                        {b.destination}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>
                          Pemohon:{" "}
                          <strong className="text-slate-700">
                            {requesterName}
                          </strong>{" "}
                          ({b.passengers} penumpang utama
                          {rideSharePassengers > 0
                            ? ` • Total ${totalPassengersInCar} org di mobil`
                            : ""}
                          )
                        </span>
                        {b.contactNumber && (
                          <a
                            href={formatTelHref(b.contactNumber)}
                            className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                          >
                            <Phone className="h-3 w-3" />
                            {b.contactNumber}
                          </a>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        <span>
                          {formatDateTime(b.startAt)} →{" "}
                          {formatTimeOnly(b.endAt)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-50 p-3 text-xs">
                      <div>
                        <span className="block text-slate-400">Kendaraan</span>
                        <span className="font-bold text-slate-800">
                          {b.vehicle
                            ? `${b.vehicle.name} (${b.vehicle.plateNumber})`
                            : "-"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400">
                          KM Awal (Auto-fill)
                        </span>
                        <span className="font-bold text-indigo-700">
                          {formatKm(startKmDisplay)}
                        </span>
                      </div>
                    </div>

                    {/* Info Peserta Ride Share Disetujui di Dalam Kartu Tugas */}
                    {approvedShares.length > 0 && (
                      <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="inline-flex items-center gap-1.5 font-extrabold text-sky-900">
                            <UserPlus className="h-3.5 w-3.5 text-sky-600" />
                            Ride Share Disetujui ({rideSharePassengers} Orang
                            Ikut ke Mobil)
                          </span>
                          <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-700 shadow-2xs">
                            Total di Mobil: {totalPassengersInCar} Orang
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {approvedShares.map((rs) => (
                            <div
                              key={rs.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-200/70 bg-white px-2.5 py-1.5 text-[11px]"
                            >
                              <div>
                                <span className="font-bold text-slate-900">
                                  {rs.picName}
                                </span>{" "}
                                <span className="font-semibold text-sky-700">
                                  ({rs.passengerCount} org)
                                </span>
                                {rs.pickupLocation && (
                                  <span className="block text-[10px] text-slate-500">
                                    Jemput: {rs.pickupLocation}
                                  </span>
                                )}
                              </div>

                              {rs.picPhone ? (
                                <div className="flex items-center gap-2">
                                  <a
                                    href={formatTelHref(rs.picPhone)}
                                    className="inline-flex items-center gap-1 font-bold text-indigo-600 hover:underline"
                                  >
                                    <Phone className="h-3 w-3" />
                                    {rs.picPhone}
                                  </a>
                                  <a
                                    href={formatWaUrl(rs.picPhone)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-200"
                                  >
                                    WA
                                  </a>
                                </div>
                              ) : (
                                <span className="text-[10px] italic text-slate-400">
                                  No. PIC tidak ada
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {b.note && (
                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-[11px] text-slate-600">
                        <strong>Catatan:</strong> {b.note}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      {b.status === "KEY_HANDED_OVER" && (
                        <Button
                          type="button"
                          onClick={() => setStartTripTarget(b)}
                          className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-xs font-bold hover:bg-indigo-700"
                        >
                          <Navigation className="mr-1.5 h-3.5 w-3.5" />
                          Mulai Perjalanan
                        </Button>
                      )}

                      {b.status === "ON_TRIP" && (
                        <Button
                          type="button"
                          onClick={() => setReturnTarget(b)}
                          className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold hover:bg-emerald-700"
                        >
                          <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" />
                          Isi Laporan Pengembalian
                        </Button>
                      )}

                      {["APPROVED", "CONFIRMED"].includes(b.status) && (
                        <div className="flex flex-1 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-[11px] font-semibold text-amber-800">
                          Menunggu serah terima kunci dari Admin GA
                        </div>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setDetailBookingId(b.id)}
                        className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-700"
                      >
                        Detail
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Riwayat Selesai */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
          Riwayat Selesai ({completedHistory.length})
        </h2>

        {loading ? (
          <Skeleton className="h-24 rounded-2xl" />
        ) : completedHistory.length === 0 ? (
          <Card className="rounded-2xl border-slate-200 p-6 text-center text-xs text-slate-400 shadow-xs">
            Belum ada riwayat perjalanan yang selesai.
          </Card>
        ) : (
          <div className="space-y-2.5">
            {completedHistory.map((b) => (
              <Card
                key={b.id}
                onClick={() => setDetailBookingId(b.id)}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border-slate-200 p-4 text-xs shadow-xs transition hover:border-indigo-200"
              >
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-900">
                    {b.code || b.id} — {b.destination}
                  </div>
                  <div className="leading-relaxed text-slate-500">
                    {b.vehicle?.name || "Kendaraan"} • KM:{" "}
                    {formatKm(b.startKm)} → {formatKm(b.endKm)} • Selisih BBM:{" "}
                    {formatFuelBarDiff(b.fuelBarDiff)} • Pengisian BBM:{" "}
                    {b.fuelCost ? formatRupiah(b.fuelCost) : "-"} • Sisa E-Tol:{" "}
                    {b.remainingEtoll !== null && b.remainingEtoll !== undefined
                      ? formatRupiah(b.remainingEtoll)
                      : "-"}
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" />
                  COMPLETED
                </span>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Modals */}
      <DriverStartTripModal
        booking={startTripTarget}
        submitting={submitting}
        onClose={() => setStartTripTarget(null)}
        onSubmit={submitStartTrip}
      />

      <DriverReturnReportModal
        booking={returnTarget}
        submitting={submitting}
        onClose={() => setReturnTarget(null)}
        onSubmit={submitReturnReport}
      />

      {/* Drawer Detail & Timeline Perjalanan */}
      <Sheet
        open={Boolean(detailBookingId)}
        onOpenChange={(open) => !open && setDetailBookingId(null)}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader className="border-b pb-4">
            <SheetTitle className="text-base font-bold">
              Detail Tugas{" "}
              {selectedDetailBooking?.code || detailBookingId || ""}
            </SheetTitle>
            <SheetDescription className="text-xs">
              {selectedDetailBooking?.destination ||
                "Informasi lengkap perjalanan & log aktivitas"}
            </SheetDescription>
          </SheetHeader>

          {selectedDetailBooking && (
            <div className="mt-5 space-y-5 text-xs">
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">
                    {selectedDetailBooking.code || selectedDetailBooking.id}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      STATUS_BADGE_MAP[selectedDetailBooking.status]
                    }`}
                  >
                    {selectedDetailBooking.status.replace(/_/g, " ")}
                  </span>
                </div>
                <p className="text-slate-600">
                  <strong>Pemohon:</strong>{" "}
                  {selectedDetailBooking.user?.name ||
                    selectedDetailBooking.picName}{" "}
                  ({selectedDetailBooking.passengers} org)
                </p>
                <p className="text-slate-600">
                  <strong>Kontak PIC:</strong>{" "}
                  {selectedDetailBooking.contactNumber || "-"}
                </p>
                <p className="text-slate-600">
                  <strong>Armada:</strong>{" "}
                  {selectedDetailBooking.vehicle
                    ? `${selectedDetailBooking.vehicle.name} (${selectedDetailBooking.vehicle.plateNumber})`
                    : "-"}
                </p>
                <p className="text-slate-600">
                  <strong>Jadwal:</strong>{" "}
                  {formatDateTime(selectedDetailBooking.startAt)} →{" "}
                  {formatDateTime(selectedDetailBooking.endAt)}
                </p>

                {selectedDetailRideShares.length > 0 && (
                  <div className="mt-2 space-y-1.5 border-t border-slate-200 pt-2">
                    <div className="font-bold text-sky-900">
                      Penumpang Ride Share Disetujui (
                      {selectedDetailRideShares.reduce(
                        (s, item) => s + item.passengerCount,
                        0,
                      )}{" "}
                      org ikut):
                    </div>
                    {selectedDetailRideShares.map((rs) => (
                      <div
                        key={rs.id}
                        className="rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-[11px]"
                      >
                        <div className="font-bold text-slate-800">
                          {rs.picName} ({rs.passengerCount} orang)
                        </div>
                        <div className="text-slate-600">
                          No. PIC: {rs.picPhone || "-"}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {selectedDetailBooking.endKm !== null && (
                  <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-200 pt-2">
                    <div>
                      <span className="block text-slate-400">
                        KM Awal → Akhir
                      </span>
                      <strong>
                        {formatKm(selectedDetailBooking.startKm)} →{" "}
                        {formatKm(selectedDetailBooking.endKm)}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-slate-400">
                        Selisih Bar BBM
                      </span>
                      <strong>
                        {formatFuelBarDiff(selectedDetailBooking.fuelBarDiff)}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-slate-400">
                        Biaya Pengisian BBM
                      </span>
                      <strong>
                        {selectedDetailBooking.fuelCost
                          ? formatRupiah(selectedDetailBooking.fuelCost)
                          : "Tidak mengisi"}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-slate-400">Sisa E-Tol</span>
                      <strong>
                        {selectedDetailBooking.remainingEtoll !== null &&
                        selectedDetailBooking.remainingEtoll !== undefined
                          ? formatRupiah(selectedDetailBooking.remainingEtoll)
                          : "-"}
                      </strong>
                    </div>
                    <div className="col-span-2">
                      <span className="block text-slate-400">
                        Kondisi Akhir
                      </span>
                      <strong>
                        {selectedDetailBooking.returnCondition || "-"}
                      </strong>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Log Aktivitas
                </h4>
                {loadingTimeline ? (
                  <Skeleton className="h-32 rounded-xl" />
                ) : timelineLogs.length === 0 ? (
                  <p className="text-slate-400">Belum ada log aktivitas.</p>
                ) : (
                  <div className="relative ml-2 space-y-4 border-l-2 border-slate-200 pl-4">
                    {timelineLogs.map((log) => (
                      <div key={log.id} className="relative">
                        <span className="absolute -left-[22px] top-1 h-2.5 w-2.5 rounded-full bg-indigo-500 ring-4 ring-white" />
                        <p className="text-[11px] font-bold text-slate-800">
                          {log.action}
                        </p>
                        <p className="mt-0.5 text-slate-600">
                          {log.description}
                        </p>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {formatDateTime(log.createdAt)} •{" "}
                          {log.actor?.name || log.actorName || "Sistem"}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}