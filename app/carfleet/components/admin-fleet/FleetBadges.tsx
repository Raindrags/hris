"use client";

import { Badge } from "@/components/ui/badge";
import type {
  Booking,
  BookingStatus,
  MaintenanceStatus,
  Vehicle,
} from "@/types/fleet";

export function formatRupiah(value: number | null | undefined) {
  return `Rp ${(Number(value) || 0).toLocaleString("id-ID")}`;
}

export function formatKm(value: number | null | undefined) {
  if (value === null || value === undefined) return "-";
  return `${Number(value).toLocaleString("id-ID")} km`;
}

export function formatDateTime(iso: string | null | undefined) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatDateOnly(iso: string | null | undefined) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function isBookingOverdue(booking: Booking): boolean {
  if (!["ON_TRIP", "KEY_HANDED_OVER"].includes(booking.status)) return false;
  return new Date(booking.endAt).getTime() < Date.now();
}

export function getOverdueMinutes(booking: Booking): number {
  const diff = Date.now() - new Date(booking.endAt).getTime();
  return Math.max(0, Math.floor(diff / 60000));
}

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const styles: Record<BookingStatus, string> = {
    PENDING: "bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-100",
    APPROVED: "bg-sky-100 text-sky-800 border-sky-200 hover:bg-sky-100",
    CONFIRMED:
      "bg-indigo-100 text-indigo-800 border-indigo-200 hover:bg-indigo-100",
    KEY_HANDED_OVER:
      "bg-purple-100 text-purple-800 border-purple-200 hover:bg-purple-100",
    ON_TRIP: "bg-blue-600 text-white border-blue-700 hover:bg-blue-600",
    COMPLETED:
      "bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100",
    REJECTED: "bg-rose-100 text-rose-800 border-rose-200 hover:bg-rose-100",
    CANCELLED:
      "bg-slate-200 text-slate-700 border-slate-300 hover:bg-slate-200",
  };

  return (
    <Badge
      variant="outline"
      className={`text-[10px] font-bold ${styles[status]}`}
    >
      {status.replace(/_/g, " ")}
    </Badge>
  );
}

export function VehicleDualBadges({ vehicle }: { vehicle: Vehicle }) {
  const activeMap = {
    ACTIVE: "bg-emerald-100 text-emerald-800 border-emerald-200",
    MAINTENANCE: "bg-rose-100 text-rose-800 border-rose-200",
    NON_ACTIVE: "bg-slate-200 text-slate-700 border-slate-300",
  };
  const activityMap = {
    AVAILABLE: "bg-teal-50 text-teal-700 border-teal-200",
    IN_USE: "bg-indigo-50 text-indigo-700 border-indigo-200",
    SHUTTLE_BUS: "bg-amber-50 text-amber-800 border-amber-200",
  };

  return (
    <div className="flex flex-wrap gap-1">
      <Badge
        variant="outline"
        className={`text-[10px] font-bold ${activeMap[vehicle.activeStatus]}`}
      >
        {vehicle.activeStatus}
      </Badge>
      <Badge
        variant="outline"
        className={`text-[10px] font-semibold ${activityMap[vehicle.activityStatus]}`}
      >
        {vehicle.activityStatus.replace(/_/g, " ")}
      </Badge>
    </div>
  );
}

export function MaintenanceStatusBadge({
  status,
}: {
  status: MaintenanceStatus;
}) {
  const map: Record<MaintenanceStatus, string> = {
    SCHEDULED: "bg-sky-100 text-sky-800 border-sky-200",
    ONGOING: "bg-amber-100 text-amber-900 border-amber-200",
    COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  };
  return (
    <Badge variant="outline" className={`text-[10px] font-bold ${map[status]}`}>
      {status}
    </Badge>
  );
}
