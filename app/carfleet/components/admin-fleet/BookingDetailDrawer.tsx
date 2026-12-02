"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { fleetApi } from "@/app/carfleet/lib/fleet-api";
import type { BookingTimelineResponse } from "@/app/carfleet/types/admin-fleet";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BookingStatusBadge,
  formatDateTime,
  formatKm,
  formatRupiah,
} from "./FleetBadges";

interface BookingDetailDrawerProps {
  bookingId: string | null;
  onClose: () => void;
}

export function BookingDetailDrawer({
  bookingId,
  onClose,
}: BookingDetailDrawerProps) {
  const [data, setData] = useState<BookingTimelineResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!bookingId) {
      setData(null);
      return;
    }
    let active = true;
    setLoading(true);
    fleetApi
      .getBookingTimeline(bookingId)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        toast.error(
          err instanceof Error ? err.message : "Gagal memuat timeline.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bookingId]);

  return (
    <Sheet
      open={Boolean(bookingId)}
      onOpenChange={(open) => !open && onClose()}
    >
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b pb-4">
          <SheetTitle className="text-base font-bold">
            Timeline {bookingId || ""}
          </SheetTitle>
          <SheetDescription className="text-xs">
            {data?.booking.destination ||
              "Detail aktivitas & riwayat perpanjangan"}
          </SheetDescription>
        </SheetHeader>

        {loading || !data ? (
          <div className="mt-5 space-y-4">
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-48 rounded-2xl" />
          </div>
        ) : (
          <div className="mt-5 space-y-5 text-xs">
            {/* Ringkasan Booking */}
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">
                  {data.booking.id}
                </span>
                <BookingStatusBadge status={data.booking.status} />
              </div>
              <p className="text-slate-600">
                <strong>Pemohon / PIC:</strong> {data.booking.picName} (
                {data.booking.passengers} org)
              </p>
              <p className="text-slate-600">
                <strong>Armada:</strong>{" "}
                {data.booking.vehicle
                  ? `${data.booking.vehicle.name} (${data.booking.vehicle.plateNumber})`
                  : "Menunggu Alokasi GA"}
              </p>
              <p className="text-slate-600">
                <strong>Driver:</strong>{" "}
                {data.booking.driver?.name ||
                  data.booking.driverName ||
                  "Self-Drive"}
              </p>
              <p className="text-slate-600">
                <strong>Jadwal:</strong> {formatDateTime(data.booking.startAt)}{" "}
                → {formatDateTime(data.booking.endAt)}
              </p>
              {data.booking.originalEndAt && (
                <p className="text-amber-700">
                  <strong>Jadwal Awal:</strong>{" "}
                  {formatDateTime(data.booking.originalEndAt)}
                </p>
              )}

              {data.booking.endKm !== null && (
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-200 pt-2">
                  <div>
                    <span className="block text-slate-400">
                      KM Awal → Akhir
                    </span>
                    <strong>
                      {formatKm(data.booking.startKm)} →{" "}
                      {formatKm(data.booking.endKm)}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-slate-400">
                      Biaya BBM / E-Toll
                    </span>
                    <strong>
                      {formatRupiah(data.booking.fuelCost)} /{" "}
                      {formatRupiah(data.booking.etollCost)}
                    </strong>
                  </div>
                  <div className="col-span-2">
                    <span className="block text-slate-400">
                      Kondisi Pengembalian
                    </span>
                    <strong>{data.booking.returnCondition || "-"}</strong>
                  </div>
                </div>
              )}
            </div>

            {/* Riwayat Perpanjangan */}
            {data.extensions.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Riwayat Perpanjangan Durasi
                </h4>
                {data.extensions.map((ext) => (
                  <div
                    key={ext.id}
                    className="space-y-1 rounded-xl border border-amber-200 bg-amber-50/70 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-900">
                        {ext.isAdminOverride
                          ? "Admin Override"
                          : "Pengajuan Peminjam"}
                      </span>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        {ext.status}
                      </span>
                    </div>
                    <p className="text-amber-800">
                      {formatDateTime(ext.previousEndAt)} →{" "}
                      <strong>{formatDateTime(ext.newEndAt)}</strong>
                    </p>
                    <p className="text-slate-600">
                      Alasan: {ext.reason || "-"}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Log Aktivitas */}
            <div className="space-y-3">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Log Aktivitas (BookingActivityLog)
              </h4>
              <div className="relative ml-2 space-y-4 border-l-2 border-slate-200 pl-4">
                {data.activityLogs.length === 0 ? (
                  <p className="text-slate-400">Belum ada log aktivitas.</p>
                ) : (
                  data.activityLogs.map((log) => (
                    <div key={log.id} className="relative">
                      <span className="absolute -left-[22px] top-1 h-2.5 w-2.5 rounded-full bg-indigo-500 ring-4 ring-white" />
                      <p className="text-[11px] font-bold text-slate-800">
                        {log.action}
                      </p>
                      <p className="mt-0.5 text-slate-600">{log.description}</p>
                      <p className="mt-1 text-[10px] text-slate-400">
                        {formatDateTime(log.createdAt)} •{" "}
                        {log.actor?.name || "Sistem / Magic Link"}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
