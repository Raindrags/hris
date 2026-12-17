"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle,
  ClipboardCheck,
  Clock,
  Copy,
  History,
  KeyRound,
  Loader2,
  Search,
  Share2,
  Users,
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
type RideShareStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

interface RideShareEntry {
  id: string;
  picName: string;
  picPhone: string | null;
  seats: number;
  status: RideShareStatus;
  createdAt: string | null;
}

interface BookingRideShareSummary {
  allowRideshare: boolean;
  basePassengers: number;
  joinedSeats: number;
  approvedCount: number;
  pendingSeats: number;
  pendingCount: number;
  totalPassengers: number;
  capacity: number;
  remainingSeats: number;
  entries: RideShareEntry[];
}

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

const RIDESHARE_TOGGLEABLE_STATUSES: BookingStatus[] = [
  "PENDING",
  "APPROVED",
  "CONFIRMED",
  "KEY_HANDED_OVER",
  "ON_TRIP",
];

const RIDESHARE_BADGE_META: Record<
  RideShareStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "Menunggu",
    className: "bg-amber-100 text-amber-800 border-amber-200",
  },
  APPROVED: {
    label: "Bergabung",
    className: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  REJECTED: {
    label: "Ditolak",
    className: "bg-rose-100 text-rose-700 border-rose-200",
  },
  CANCELLED: {
    label: "Dibatalkan",
    className: "bg-slate-100 text-slate-500 border-slate-200",
  },
};

function toNonNegativeInt(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.floor(num);
}

function getTimestampMs(value?: unknown): number {
  if (typeof value !== "string" && !(value instanceof Date)) return 0;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function formatShortDateTime(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })} • ${d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  })} WIB`;
}

function normalizeStatusKey(status?: unknown): string {
  return String(status ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
}

function normalizeRideShareStatus(status?: unknown): RideShareStatus {
  const key = normalizeStatusKey(status);
  if (
    key === "APPROVED" ||
    key === "ACCEPTED" ||
    key === "CONFIRMED" ||
    key === "JOINED" ||
    key === "ACTIVE" ||
    key === "REGISTERED" ||
    key === "SUCCESS" ||
    key === "DISETUJUI"
  ) {
    return "APPROVED";
  }
  if (key === "REJECTED" || key === "DECLINED" || key === "DITOLAK") {
    return "REJECTED";
  }
  if (key === "CANCELLED" || key === "CANCELED" || key === "DIBATALKAN") {
    return "CANCELLED";
  }
  return "PENDING";
}

function getClientAuthHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const directUserId =
      window.localStorage.getItem("userId") ||
      window.localStorage.getItem("carfleet_user_id");
    if (directUserId) return { "x-user-id": directUserId };

    const rawUser =
      window.localStorage.getItem("carfleet_user") ||
      window.localStorage.getItem("user");
    if (rawUser) {
      const parsed = JSON.parse(rawUser) as { id?: string | number };
      if (parsed?.id) return { "x-user-id": String(parsed.id) };
    }
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
  return {};
}

function extractApiErrorMessage(json: unknown, fallback: string): string {
  if (json && typeof json === "object") {
    const obj = json as { message?: unknown; error?: unknown };
    if (typeof obj.message === "string" && obj.message.trim()) {
      return obj.message;
    }
    if (Array.isArray(obj.message)) {
      const joined = obj.message
        .filter(
          (item): item is string =>
            typeof item === "string" && item.trim().length > 0,
        )
        .join(", ");
      if (joined) return joined;
    }
    if (typeof obj.error === "string" && obj.error.trim()) {
      return obj.error;
    }
  }
  return fallback;
}

function getBookingTimestampMs(b: Booking): number {
  const rec = b as unknown as Record<string, unknown>;
  return (
    getTimestampMs(rec.createdAt) ||
    getTimestampMs(rec.updatedAt) ||
    getTimestampMs(b.startAt)
  );
}

function getBookingRideShareSummary(
  b: Booking,
  vehicle?: Vehicle,
): BookingRideShareSummary {
  const rec = b as unknown as Record<string, unknown>;
  const vRec = vehicle as unknown as Record<string, unknown> | undefined;

  const allowRideshare = Boolean(
    rec.allowRideshare ?? rec.allowRideShare ?? false,
  );

  const rawBase = rec.passengerCount ?? b.passengers;
  const basePassengers =
    rawBase !== undefined && rawBase !== null ? toNonNegativeInt(rawBase) : 0;

  const rawList =
    rec.rideShares ??
    rec.rideshares ??
    rec.rideShareRequests ??
    rec.rideshareRequests ??
    rec.bookingPassengers ??
    rec.rideSharePassengers ??
    rec.ridesharePassengers ??
    rec.joinedPassengers ??
    rec.sharedPassengers ??
    rec.carpoolRequests;

  const entries: RideShareEntry[] = [];
  const seenIds = new Set<string>();

  if (Array.isArray(rawList)) {
    rawList.forEach((rawEntry, idx) => {
      if (!rawEntry || typeof rawEntry !== "object") return;
      const item = rawEntry as Record<string, unknown>;
      const id = String(item.id || `${b.id}-rs-${idx}`);
      if (seenIds.has(id)) return;
      seenIds.add(id);

      const userObj =
        item.user && typeof item.user === "object"
          ? (item.user as Record<string, unknown>)
          : null;

      const picName = String(
        item.picName ||
          userObj?.name ||
          item.passengerName ||
          item.requesterName ||
          item.name ||
          `Penebeng #${idx + 1}`,
      ).trim();

      const rawPhone =
        item.contactNumber ||
        item.picPhone ||
        item.phone ||
        userObj?.phone ||
        null;

      const seats = Math.max(
        1,
        toNonNegativeInt(
          item.seats ?? item.passengerCount ?? item.passengers ?? 1,
        ) || 1,
      );

      entries.push({
        id,
        picName,
        picPhone: rawPhone ? String(rawPhone).trim() : null,
        seats,
        status: normalizeRideShareStatus(item.status),
        createdAt: item.createdAt ? String(item.createdAt) : null,
      });
    });
  }

  // Urutkan descending (terbaru di posisi paling atas)
  entries.sort(
    (a, c) => getTimestampMs(c.createdAt) - getTimestampMs(a.createdAt),
  );

  const approvedEntries = entries.filter((e) => e.status === "APPROVED");
  const pendingEntries = entries.filter((e) => e.status === "PENDING");

  const approvedSeatsFromEntries = approvedEntries.reduce(
    (sum, e) => sum + e.seats,
    0,
  );
  const rawJoinedCount =
    rec.rideshareJoinedCount ??
    rec.rideShareJoinedCount ??
    rec.ridesharePassengerCount ??
    rec.rideSharePassengerCount;
  const parsedJoinedCount =
    rawJoinedCount !== undefined && rawJoinedCount !== null
      ? toNonNegativeInt(rawJoinedCount)
      : 0;

  const joinedSeats = Math.max(parsedJoinedCount, approvedSeatsFromEntries);
  const pendingSeats = pendingEntries.reduce((sum, e) => sum + e.seats, 0);
  const totalPassengers = basePassengers + joinedSeats;
  const capacity = toNonNegativeInt(vRec?.capacity ?? rec.seatCapacity ?? 0);
  const remainingSeats =
    capacity > 0 ? Math.max(0, capacity - totalPassengers) : 0;

  return {
    allowRideshare,
    basePassengers,
    joinedSeats,
    approvedCount: approvedEntries.length,
    pendingSeats,
    pendingCount: pendingEntries.length,
    totalPassengers,
    capacity,
    remainingSeats,
    entries,
  };
}

function matchesSearch(b: Booking, query: string, vehicles: Vehicle[]) {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  const vehicle = b.vehicle || vehicles.find((v) => v.id === b.vehicleId);
  const rsSummary = getBookingRideShareSummary(b, vehicle);

  const hay = [
    b.id,
    b.destination,
    b.purpose,
    b.picName,
    b.driverName,
    vehicle?.name,
    vehicle?.plateNumber,
    ...rsSummary.entries.flatMap((e) => [e.picName, e.picPhone]),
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
  onToggleRideshare?: (
    booking: Booking,
    nextValue: boolean,
  ) => Promise<void> | void;
}

export function BookingsTab({
  bookings,
  vehicles,
  drivers,
  onOpenTimeline,
  onDataChanged,
  onToggleRideshare,
}: BookingsTabProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("ACTIVE");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ActiveBookingStatus>(
    "ALL",
  );
  const [search, setSearch] = useState("");
  const [togglingRideshareId, setTogglingRideshareId] = useState<string | null>(
    null,
  );

  const [approveTarget, setApproveTarget] = useState<Booking | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Booking | null>(null);
  const [handoverTarget, setHandoverTarget] = useState<Booking | null>(null);
  const [returnTarget, setReturnTarget] = useState<Booking | null>(null);
  const [extendTarget, setExtendTarget] = useState<Booking | null>(null);

  const safeBookings = useMemo(() => {
    const list = Array.isArray(bookings) ? [...bookings] : [];
    // Urutkan descending agar booking terbaru berada di paling atas
    return list.sort(
      (a, b) => getBookingTimestampMs(b) - getBookingTimestampMs(a),
    );
  }, [bookings]);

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

  const handleToggleRideshare = async (
    booking: Booking,
    currentAllowRideshare: boolean,
    rsSummary: BookingRideShareSummary,
  ) => {
    const nextValue = !currentAllowRideshare;
    setTogglingRideshareId(booking.id);

    try {
      if (onToggleRideshare) {
        await onToggleRideshare(booking, nextValue);
      } else {
        const authHeaders = getClientAuthHeaders();
        const res = await fetch(
          `/api/fleet/bookings/${encodeURIComponent(booking.id)}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              ...authHeaders,
            },
            body: JSON.stringify({
              allowRideshare: nextValue,
              allowRideShare: nextValue,
            }),
          },
        );

        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            extractApiErrorMessage(
              json,
              "Gagal memperbarui status rideshare.",
            ),
          );
        }
      }

      if (nextValue) {
        toast.success(`Rideshare booking ${booking.id} berhasil dibuka.`);
      } else if (rsSummary.joinedSeats > 0 || rsSummary.pendingCount > 0) {
        toast.success(
          `Rideshare booking ${booking.id} ditutup dari bursa. Penumpang yang sudah terdaftar tetap tercatat.`,
        );
      } else {
        toast.success(`Rideshare booking ${booking.id} berhasil ditutup.`);
      }

      onDataChanged();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Tidak dapat memperbarui status rideshare.",
      );
    } finally {
      setTogglingRideshareId(null);
    }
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
              placeholder="Cari ID, tujuan, PIC, plat, penebeng..."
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
            const rs = getBookingRideShareSummary(b, vehicle);
            const canToggleRideshare = RIDESHARE_TOGGLEABLE_STATUSES.includes(
              b.status,
            );
            const isTogglingRideshare = togglingRideshareId === b.id;

            return (
              <Card
                key={b.id}
                className={`overflow-hidden rounded-2xl border shadow-xs ${
                  overdue
                    ? "border-rose-300 ring-1 ring-rose-200"
                    : rs.pendingCount > 0 && canToggleRideshare
                      ? "border-indigo-300 ring-1 ring-indigo-100"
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
                        {rs.allowRideshare && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                            <Share2 className="h-3 w-3" />
                            Rideshare Dibuka
                            {rs.capacity > 0
                              ? ` (${rs.remainingSeats} sisa)`
                              : ""}
                          </span>
                        )}
                        {rs.joinedSeats > 0 && (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            +{rs.joinedSeats} Nebeng
                          </span>
                        )}
                        {rs.pendingCount > 0 && (
                          <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            {rs.pendingCount} Nebeng Menunggu (+
                            {rs.pendingSeats} org)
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

                      {canToggleRideshare && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isTogglingRideshare}
                          onClick={() =>
                            handleToggleRideshare(b, rs.allowRideshare, rs)
                          }
                          className={`rounded-xl text-xs ${
                            rs.allowRideshare
                              ? "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 hover:text-indigo-800"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {isTogglingRideshare ? (
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Share2 className="mr-1.5 h-3.5 w-3.5" />
                          )}
                          {rs.allowRideshare
                            ? "Tutup Rideshare"
                            : "Buka Rideshare"}
                        </Button>
                      )}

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
                        Pemohon / PIC &amp; Penumpang
                      </span>
                      <span className="font-semibold text-slate-800">
                        {b.picName} ({rs.basePassengers} org)
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] font-medium text-indigo-700">
                        <Users className="h-3 w-3 shrink-0" />
                        <span>
                          Nebeng: {rs.joinedSeats} org
                          {rs.pendingSeats > 0
                            ? ` (+${rs.pendingSeats} menunggu)`
                            : ""}
                        </span>
                        <span className="text-slate-500">
                          • Total: {rs.totalPassengers}
                          {rs.capacity > 0 ? `/${rs.capacity}` : ""} org
                        </span>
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

                  {/* Ringkasan Penumpang Nebeng / Rideshare */}
                  {rs.entries.length > 0 ? (
                    <div className="space-y-2 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-semibold text-indigo-900">
                          <Users className="h-3.5 w-3.5" />
                          Penumpang Nebeng / Rideshare ({rs.joinedSeats}{" "}
                          bergabung
                          {rs.pendingSeats > 0
                            ? ` • ${rs.pendingSeats} menunggu`
                            : ""}
                          )
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Terbaru di atas
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {rs.entries.map((entry) => {
                          const meta = RIDESHARE_BADGE_META[entry.status];
                          return (
                            <div
                              key={entry.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white bg-white/90 px-2.5 py-1.5"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-slate-800">
                                  {entry.picName}
                                </span>
                                <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                                  {entry.seats} org
                                </span>
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.className}`}
                                >
                                  {meta.label}
                                </span>
                                {entry.picPhone && (
                                  <span className="text-[11px] text-slate-500">
                                    {entry.picPhone}
                                  </span>
                                )}
                              </div>
                              {entry.createdAt && (
                                <span className="text-[10px] text-slate-400">
                                  {formatShortDateTime(entry.createdAt)}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    rs.joinedSeats > 0 && (
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800">
                        <Users className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          Terdapat <strong>{rs.joinedSeats} penumpang</strong>{" "}
                          nebeng (rideshare) yang bergabung pada booking ini.
                        </span>
                      </div>
                    )
                  )}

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