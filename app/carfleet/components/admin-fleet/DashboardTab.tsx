"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Car,
  CheckCircle2,
  Clock,
  KeyRound,
  Wrench,
} from "lucide-react";
import type {
  Booking,
  KeyHandoverLog,
  MaintenanceLog,
  Vehicle,
} from "@/app/carfleet/types/admin-fleet";
import type { AdminTabKey } from "./AdminFleetShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  BookingStatusBadge,
  VehicleDualBadges,
  formatDateTime,
  formatKm,
  formatRupiah,
  getOverdueMinutes,
  isBookingOverdue,
} from "./FleetBadges";
import { ExtendBookingDialog, ReturnVehicleDialog } from "./AdminFleetModals";

interface DashboardTabProps {
  vehicles: Vehicle[];
  bookings: Booking[];
  keyLogs: KeyHandoverLog[];
  maintenances: MaintenanceLog[];
  onOpenTab: (tab: AdminTabKey) => void;
  onOpenTimeline: (bookingId: string) => void;
  onDataChanged: () => void;
}

export function DashboardTab({
  vehicles,
  bookings,
  keyLogs,
  maintenances,
  onOpenTab,
  onOpenTimeline,
  onDataChanged,
}: DashboardTabProps) {
  const [returnTarget, setReturnTarget] = useState<Booking | null>(null);
  const [extendTarget, setExtendTarget] = useState<Booking | null>(null);

  const overdueBookings = bookings.filter(isBookingOverdue);
  const pendingBookings = bookings.filter((b) => b.status === "PENDING");
  const activeTrips = bookings.filter((b) =>
    ["ON_TRIP", "KEY_HANDED_OVER"].includes(b.status),
  );
  const availableVehicles = vehicles.filter(
    (v) => v.activeStatus === "ACTIVE" && v.activityStatus === "AVAILABLE",
  );
  const activeMaintenances = maintenances.filter((m) =>
    ["ONGOING", "SCHEDULED"].includes(m.status),
  );
  const keysOut = keyLogs.filter((k) => !k.returnedAt);

  return (
    <div className="space-y-6">
      {/* Alert Overdue */}
      {overdueBookings.length > 0 && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 space-y-3">
          <div className="flex items-center gap-2 text-rose-900 font-bold text-sm">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            <span>
              {overdueBookings.length} Pemakaian Kendaraan Melewati Jadwal
              (Overdue)
            </span>
          </div>
          <div className="space-y-2">
            {overdueBookings.map((b) => {
              const vehicle =
                b.vehicle || vehicles.find((v) => v.id === b.vehicleId);
              return (
                <div
                  key={b.id}
                  className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-slate-900">
                        {b.id}
                      </span>
                      <BookingStatusBadge status={b.status} />
                      <span className="font-bold text-rose-600">
                        Telat {getOverdueMinutes(b)} menit
                      </span>
                    </div>
                    <p className="font-semibold text-slate-800">
                      {b.destination} •{" "}
                      {vehicle
                        ? `${vehicle.name} (${vehicle.plateNumber})`
                        : "-"}
                    </p>
                    <p className="text-slate-500">
                      PIC: {b.picName} ({b.contactNumber}) • Batas:{" "}
                      {formatDateTime(b.endAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onOpenTimeline(b.id)}
                      className="text-xs"
                    >
                      Timeline
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setExtendTarget(b)}
                      className="text-xs bg-amber-100 text-amber-900 hover:bg-amber-200"
                    >
                      Override Perpanjang
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => setReturnTarget(b)}
                      className="text-xs bg-emerald-600 hover:bg-emerald-700"
                    >
                      Catat Pengembalian
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl border-slate-200 shadow-xs">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Armada Siap Pakai
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {availableVehicles.length}{" "}
                <span className="text-sm font-medium text-slate-400">
                  / {vehicles.length}
                </span>
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Car className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 shadow-xs">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Menunggu Approval
              </p>
              <p className="mt-1 text-2xl font-extrabold text-amber-600">
                {pendingBookings.length}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 shadow-xs">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Sedang Jalan / Kunci Di Luar
              </p>
              <p className="mt-1 text-2xl font-extrabold text-indigo-700">
                {activeTrips.length}{" "}
                <span className="text-xs font-semibold text-slate-500">
                  ({keysOut.length} kunci)
                </span>
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <KeyRound className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 shadow-xs">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Maintenance Aktif
              </p>
              <p className="mt-1 text-2xl font-extrabold text-rose-600">
                {activeMaintenances.length}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
              <Wrench className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Ringkasan 2 Kolom: Antrean Pending & Kondisi Armada */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="rounded-2xl border-slate-200 shadow-xs lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm font-bold">
              Pengajuan Menunggu Approval ({pendingBookings.length})
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-indigo-600"
              onClick={() => onOpenTab("bookings")}
            >
              Kelola Semua <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingBookings.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-8 text-xs text-slate-400">
                <CheckCircle2 className="mb-2 h-6 w-6 text-emerald-500" />
                Semua pengajuan booking sudah diproses.
              </div>
            ) : (
              pendingBookings.slice(0, 5).map((b) => {
                const vehicle =
                  b.vehicle || vehicles.find((v) => v.id === b.vehicleId);
                return (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{b.id}</span>
                        <span className="text-slate-500">{b.picName}</span>
                      </div>
                      <p className="font-semibold text-slate-800">
                        {b.destination}
                      </p>
                      <p className="text-slate-500">
                        {formatDateTime(b.startAt)} •{" "}
                        {vehicle ? vehicle.name : "Alokasi GA"} ({b.passengers}{" "}
                        org)
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onOpenTab("bookings")}
                      className="shrink-0 text-xs"
                    >
                      Tinjau
                    </Button>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 shadow-xs lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm font-bold">
              Status Armada Real-Time ({vehicles.length})
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-indigo-600"
              onClick={() => onOpenTab("fleet")}
            >
              Kelola Armada <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {vehicles.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                Belum ada data armada terdaftar.
              </p>
            ) : (
              vehicles.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {v.name}{" "}
                      <span className="font-medium text-slate-500">
                        ({v.plateNumber})
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatKm(v.currentKm)} • BBM {v.currentFuelBar}/8 bar •
                      E-Toll {formatRupiah(v.etollBalance)}
                    </p>
                  </div>
                  <VehicleDualBadges vehicle={v} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Modal Aksi dari Alert Overdue */}
      <ReturnVehicleDialog
        booking={returnTarget}
        vehicles={vehicles}
        onClose={() => setReturnTarget(null)}
        onSuccess={onDataChanged}
      />
      <ExtendBookingDialog
        booking={extendTarget}
        onClose={() => setExtendTarget(null)}
        onSuccess={onDataChanged}
      />
    </div>
  );
}
