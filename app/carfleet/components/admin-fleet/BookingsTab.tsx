"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle,
  ClipboardCheck,
  Clock,
  Copy,
  History,
  KeyRound,
  Search,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  BookingStatusBadge,
  formatDateTime,
  getOverdueMinutes,
  isBookingOverdue,
} from "./FleetBadges";
import {
  ApproveBookingDialog,
  ExtendBookingDialog,
  HandoverKeyDialog,
  RejectBookingDialog,
  ReturnVehicleDialog,
} from "./AdminFleetModals";
import {
  Booking,
  BookingStatus,
  FleetUser,
  Vehicle,
} from "../../types/admin-fleet";

type ViewMode = "ACTIVE" | "COMPLETED";
type ActiveBookingStatus = Exclude<BookingStatus, "COMPLETED">;

const ACTIVE_STATUS_FILTERS: Array<{
  value: "ALL" | ActiveBookingStatus;
  label: string;
}> = [
  { value: "ALL", label: "Semua" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "KEY_HANDED_OVER", label: "Kunci Diserahkan" },
  { value: "ON_TRIP", label: "On Trip" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
];

function matchesSearch(b: Booking, query: string, vehicles: Vehicle[]) {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  const vehicle = b.vehicle || vehicles.find((v) => v.id === b.vehicleId);
  const hay = [
    b.id,
    b.destination,
    b.purpose,
    b.picName,
    b.driverName,
    vehicle?.name,
    vehicle?.plateNumber,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return hay.includes(q);
}

interface BookingsTabProps {
  bookings: Booking[];
  vehicles: Vehicle[];
  drivers: FleetUser[];
  onOpenTimeline: (bookingId: string) => void;
  onDataChanged: () => void;
}

export function BookingsTab({
  bookings,
  vehicles,
  drivers,
  onOpenTimeline,
  onDataChanged,
}: BookingsTabProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("ACTIVE");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ActiveBookingStatus>(
    "ALL",
  );
  const [search, setSearch] = useState("");

  const [approveTarget, setApproveTarget] = useState<Booking | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Booking | null>(null);
  const [handoverTarget, setHandoverTarget] = useState<Booking | null>(null);
  const [returnTarget, setReturnTarget] = useState<Booking | null>(null);
  const [extendTarget, setExtendTarget] = useState<Booking | null>(null);

  const safeBookings = useMemo(
    () => (Array.isArray(bookings) ? bookings : []),
    [bookings],
  );

  const { activeBookings, completedBookings } = useMemo(() => {
    const active: Booking[] = [];
    const completed: Booking[] = [];

    for (const b of safeBookings) {
      if (b.status === "COMPLETED") {
        completed.push(b);
      } else {
        active.push(b);
      }
    }

    return { activeBookings: active, completedBookings: completed };
  }, [safeBookings]);

  const filtered = useMemo(() => {
    const source =
      viewMode === "COMPLETED" ? completedBookings : activeBookings;

    return source.filter((b) => {
      if (
        viewMode === "ACTIVE" &&
        statusFilter !== "ALL" &&
        b.status !== statusFilter
      ) {
        return false;
      }
      return matchesSearch(b, search, vehicles);
    });
  }, [
    viewMode,
    activeBookings,
    completedBookings,
    statusFilter,
    search,
    vehicles,
  ]);

  const otherTabSearchCount = useMemo(() => {
    if (!search.trim()) return 0;
    const otherSource =
      viewMode === "COMPLETED" ? activeBookings : completedBookings;
    return otherSource.filter((b) => matchesSearch(b, search, vehicles)).length;
  }, [viewMode, activeBookings, completedBookings, search, vehicles]);

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode);
    setStatusFilter("ALL");
  };

  const handleCopyMagicLink = (token: string) => {
    const url = `${window.location.origin}/carfleet/booking-approval/${token}`;
    navigator.clipboard.writeText(url);
    toast.success("Magic Link persetujuan disalin ke clipboard.");
  };

  return (
    <div className="space-y-4">
      {/* Pemisah Utama: Belum Selesai vs Completed */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        <button
          type="button"
          onClick={() => handleViewModeChange("ACTIVE")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:flex-none ${
            viewMode === "ACTIVE"
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-slate-50 text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Clock className="h-4 w-4" />
          <span>Belum Selesai</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              viewMode === "ACTIVE"
                ? "bg-white/20 text-white"
                : "bg-slate-200 text-slate-700"
            }`}
          >
            {activeBookings.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleViewModeChange("COMPLETED")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:flex-none ${
            viewMode === "COMPLETED"
              ? "bg-emerald-600 text-white shadow-xs"
              : "bg-slate-50 text-slate-600 hover:bg-slate-100"
          }`}
        >
          <CheckCircle className="h-4 w-4" />
          <span>Selesai (Completed)</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              viewMode === "COMPLETED"
                ? "bg-white/20 text-white"
                : "bg-emerald-100 text-emerald-700"
            }`}
          >
            {completedBookings.length}
          </span>
        </button>
      </div>

      {/* Toolbar Filter */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          {viewMode === "ACTIVE" ? (
            <div className="flex flex-wrap gap-1.5">
              {ACTIVE_STATUS_FILTERS.map((f) => {
                const active = statusFilter === f.value;
                const count =
                  f.value === "ALL"
                    ? activeBookings.length
                    : activeBookings.filter((b) => b.status === f.value).length;
                return (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setStatusFilter(f.value)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {f.label} ({count})
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
              <CheckCircle className="h-4 w-4 shrink-0" />
              <span>
                Menampilkan khusus riwayat booking dengan status Completed (
                {completedBookings.length}).
              </span>
            </div>
          )}

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari ID, tujuan, PIC, plat..."
              className="rounded-xl pl-9 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Daftar Booking */}
      {filtered.length === 0 ? (
        <Card className="space-y-3 rounded-2xl border-dashed p-10 text-center text-sm text-slate-400">
          <p>
            {viewMode === "COMPLETED"
              ? search.trim()
                ? "Tidak ada data booking Completed yang sesuai pencarian."
                : "Belum ada data booking dengan status Completed."
              : search.trim() || statusFilter !== "ALL"
                ? "Tidak ada data booking belum selesai yang sesuai filter."
                : "Tidak ada data booking yang belum selesai."}
          </p>
          {otherTabSearchCount > 0 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                handleViewModeChange(
                  viewMode === "COMPLETED" ? "ACTIVE" : "COMPLETED",
                )
              }
              className="rounded-xl text-xs"
            >
              Lihat {otherTabSearchCount} hasil di tab{" "}
              {viewMode === "COMPLETED"
                ? "Belum Selesai"
                : "Selesai (Completed)"}
            </Button>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((b) => {
            const vehicle =
              b.vehicle || vehicles.find((v) => v.id === b.vehicleId);
            const overdue = isBookingOverdue(b);

            return (
              <Card
                key={b.id}
                className={`overflow-hidden rounded-2xl border shadow-xs ${
                  overdue
                    ? "border-rose-300 ring-1 ring-rose-200"
                    : "border-slate-200"
                }`}
              >
                <div className="space-y-3 p-4 sm:p-5">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">
                          {b.id}
                        </span>
                        <BookingStatusBadge status={b.status} />
                        {overdue && (
                          <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            OVERDUE +{getOverdueMinutes(b)} mnt
                          </span>
                        )}
                        {b.isPendingAlternative && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Unit Alternatif
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-slate-900">
                        {b.destination}
                      </h3>
                      {b.purpose && (
                        <p className="text-xs text-slate-500">{b.purpose}</p>
                      )}
                    </div>

                    {/* Tombol Aksi sesuai Status */}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onOpenTimeline(b.id)}
                        className="rounded-xl text-xs"
                      >
                        <History className="mr-1.5 h-3.5 w-3.5" /> Timeline
                      </Button>

                      {b.status === "PENDING" && b.magicToken && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleCopyMagicLink(b.magicToken!)}
                          className="rounded-xl text-xs"
                        >
                          <Copy className="mr-1.5 h-3.5 w-3.5" /> Magic Link
                        </Button>
                      )}

                      {b.status === "PENDING" && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => setApproveTarget(b)}
                            className="rounded-xl bg-indigo-600 text-xs hover:bg-indigo-700"
                          >
                            <CheckCircle className="mr-1.5 h-3.5 w-3.5" />{" "}
                            Setujui &amp; Alokasi
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setRejectTarget(b)}
                            className="rounded-xl text-xs"
                          >
                            <XCircle className="mr-1.5 h-3.5 w-3.5" /> Tolak
                          </Button>
                        </>
                      )}

                      {["APPROVED", "CONFIRMED"].includes(b.status) && (
                        <Button
                          size="sm"
                          onClick={() => setHandoverTarget(b)}
                          className="rounded-xl bg-purple-600 text-xs hover:bg-purple-700"
                        >
                          <KeyRound className="mr-1.5 h-3.5 w-3.5" /> Serahkan
                          Kunci
                        </Button>
                      )}

                      {["KEY_HANDED_OVER", "ON_TRIP"].includes(b.status) && (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setExtendTarget(b)}
                            className="rounded-xl bg-amber-100 text-xs text-amber-900 hover:bg-amber-200"
                          >
                            <Clock className="mr-1.5 h-3.5 w-3.5" /> Override
                            Perpanjang
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => setReturnTarget(b)}
                            className="rounded-xl bg-emerald-600 text-xs hover:bg-emerald-700"
                          >
                            <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" />{" "}
                            Catat Pengembalian
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Metadata Grid */}
                  <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <span className="block text-slate-400">
                        Pemohon / PIC
                      </span>
                      <span className="font-semibold text-slate-800">
                        {b.picName} ({b.passengers} org)
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {b.contactNumber}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-400">Armada</span>
                      <span className="font-semibold text-slate-800">
                        {vehicle
                          ? `${vehicle.name} (${vehicle.plateNumber})`
                          : "Belum dialokasikan GA"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-400">Driver</span>
                      <span className="font-semibold text-slate-800">
                        {b.driver?.name || b.driverName || "Self-Drive"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-400">
                        Jadwal Pemakaian
                      </span>
                      <span className="font-semibold text-slate-800">
                        {formatDateTime(b.startAt)} → {formatDateTime(b.endAt)}
                      </span>
                    </div>
                  </div>

                  {b.note && (
                    <p className="text-xs text-slate-600">
                      <span className="font-semibold">Catatan:</span> {b.note}
                    </p>
                  )}

                  {b.rejectionReason && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                      <strong>Alasan Penolakan:</strong> {b.rejectionReason}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialog Aksi Booking */}
      <ApproveBookingDialog
        booking={approveTarget}
        vehicles={vehicles}
        drivers={drivers}
        onClose={() => setApproveTarget(null)}
        onSuccess={onDataChanged}
      />
      <RejectBookingDialog
        booking={rejectTarget}
        onClose={() => setRejectTarget(null)}
        onSuccess={onDataChanged}
      />
      <HandoverKeyDialog
        booking={handoverTarget}
        vehicles={vehicles}
        onClose={() => setHandoverTarget(null)}
        onSuccess={onDataChanged}
      />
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