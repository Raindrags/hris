"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Navigation,
  Phone,
  RefreshCw,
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
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                          STATUS_BADGE_MAP[b.status] ||
                          "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {b.status.replace(/_/g, " ")}
                      </span>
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
                          ({b.passengers} penumpang)
                        </span>
                        {b.contactNumber && (
                          <a
                            href={`tel:${b.contactNumber}`}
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