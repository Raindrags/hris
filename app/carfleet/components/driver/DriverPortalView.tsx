"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BellRing,
  Car,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Hourglass,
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

export interface DriverPortalCurrentUser {
  id: string;
  name?: string;
  role?: string;
}

interface DriverPortalViewProps {
  initialDriverId?: string;
  currentUser?: DriverPortalCurrentUser | null;
}

interface RideShareInfo {
  id: string;
  status: string;
  isApproved: boolean;
  picName: string;
  picPhone: string | null;
  passengerCount: number;
  pickupLocation: string | null;
  dropOff: string | null;
  destination: string | null;
  note: string | null;
}

interface RideShareSummary {
  allowRideShare: boolean;
  vehicleCapacity: number | null;
  approvedShares: RideShareInfo[];
  pendingShares: RideShareInfo[];
  allShares: RideShareInfo[];
  approvedPassengers: number;
  pendingPassengers: number;
  mainPassengers: number;
  confirmedTotalInCar: number;
  potentialTotalInCar: number;
  remainingSeats: number | null;
}

interface EnhancedDriverBooking {
  booking: DriverBookingItem;
  isSelfDrive: boolean;
  rideShareSummary: RideShareSummary;
}

type TripRoleFilter = "ALL" | "ASSIGNED" | "SELF_DRIVE";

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

const ACTIVE_STATUS_ORDER: Record<string, number> = {
  ON_TRIP: 0,
  KEY_HANDED_OVER: 1,
  APPROVED: 2,
  CONFIRMED: 3,
  PENDING: 4,
};

const SELF_DRIVE_REGEX =
  /tanpa driver|lepas kunci|self[- ]?drive|kendarai sendiri/i;

function getBookingRecord(booking: DriverBookingItem): Record<string, unknown> {
  return booking as unknown as Record<string, unknown>;
}

function getBookingContactPhone(booking: DriverBookingItem): string | null {
  const rec = getBookingRecord(booking);
  const raw = booking.contactNumber ?? rec.picPhone ?? booking.user?.phone;
  return raw ? String(raw) : null;
}

function getBookingDriverName(booking: DriverBookingItem): string | null {
  const rec = getBookingRecord(booking);
  const driverObj =
    rec.driver && typeof rec.driver === "object"
      ? (rec.driver as Record<string, unknown>)
      : null;
  const raw = rec.driverName ?? driverObj?.name;
  const text = raw ? String(raw).trim() : "";
  return text || null;
}

function getBookingDriverId(booking: DriverBookingItem): string | null {
  const rec = getBookingRecord(booking);
  const driverObj =
    rec.driver && typeof rec.driver === "object"
      ? (rec.driver as Record<string, unknown>)
      : null;
  const raw = rec.driverId ?? driverObj?.id;
  return raw ? String(raw) : null;
}

function getBookingUserId(booking: DriverBookingItem): string | null {
  const rec = getBookingRecord(booking);
  const raw = rec.userId ?? booking.user?.id;
  return raw ? String(raw) : null;
}

/**
 * Deteksi apakah sebuah booking dikendarai sendiri oleh pemohon (self-drive),
 * baik saat masih PENDING dengan penanda "[Tanpa Driver / Lepas Kunci]",
 * sudah disetujui tanpa driver, maupun ketika userId === driverId.
 */
function isSelfDriveBooking(booking: DriverBookingItem): boolean {
  const status = String(booking.status || "").toUpperCase();
  if (status === "REJECTED" || status === "CANCELLED") return false;

  const driverId = getBookingDriverId(booking);
  const userId = getBookingUserId(booking);
  const driverName = getBookingDriverName(booking) || "";
  const note = String(booking.note ?? "").trim();

  if (driverId && userId && driverId === userId) {
    return true;
  }

  if (driverId && (!userId || driverId !== userId)) {
    return false;
  }

  if (SELF_DRIVE_REGEX.test(note) || SELF_DRIVE_REGEX.test(driverName)) {
    return true;
  }

  if (
    !driverName &&
    [
      "APPROVED",
      "CONFIRMED",
      "KEY_HANDED_OVER",
      "ON_TRIP",
      "COMPLETED",
    ].includes(status)
  ) {
    return true;
  }

  return false;
}

function readUserFromDocumentCookie(): DriverPortalCurrentUser | null {
  if (typeof document === "undefined") return null;
  const entry = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("user_data="));
  if (!entry) return null;

  const rawValue = entry.slice("user_data=".length);
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(decodeURIComponent(rawValue)) as Record<
      string,
      unknown
    >;
  } catch {
    try {
      parsed = JSON.parse(rawValue) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  if (!parsed || typeof parsed !== "object" || !parsed.id) return null;
  return {
    id: String(parsed.id),
    name: parsed.name ? String(parsed.name) : undefined,
    role: parsed.role ? String(parsed.role) : undefined,
  };
}

function extractBookingArray(payload: unknown): DriverBookingItem[] {
  if (Array.isArray(payload)) return payload as DriverBookingItem[];
  if (payload && typeof payload === "object") {
    const obj = payload as { data?: unknown };
    if (Array.isArray(obj.data)) return obj.data as DriverBookingItem[];
  }
  return [];
}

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
 * Ekstrak seluruh peserta ride-share (baik yang sudah APPROVED maupun yang masih
 * PENDING / ingin bergabung), membaca dropOff dari backend, serta menghitung ulang
 * kapasitas agar tidak terjadi double-counting terhadap booking.passengers.
 */
function buildRideShareSummary(booking: DriverBookingItem): RideShareSummary {
  const rec = getBookingRecord(booking);
  const rawList = rec.rideShares;

  const allowRideShare = Boolean(rec.allowRideShare ?? rec.allowRideshare);
  const vehicleRec =
    booking.vehicle && typeof booking.vehicle === "object"
      ? (booking.vehicle as unknown as Record<string, unknown>)
      : null;
  const rawCapacity = Number(vehicleRec?.capacity);
  const vehicleCapacity =
    Number.isFinite(rawCapacity) && rawCapacity > 0 ? rawCapacity : null;

  const allShares: RideShareInfo[] = Array.isArray(rawList)
    ? rawList
        .filter((item): item is Record<string, unknown> => {
          if (!item || typeof item !== "object") return false;
          const status = String(item.status || "").toUpperCase();
          return status !== "CANCELLED" && status !== "REJECTED";
        })
        .map((item, idx) => {
          const userObj =
            item.user && typeof item.user === "object"
              ? (item.user as Record<string, unknown>)
              : null;

          const status = String(item.status || "PENDING").toUpperCase();
          const isApproved = status === "APPROVED";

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
            item.seats ?? item.passengerCount ?? item.passengers ?? 1;
          const passengerCount = Math.max(1, Number(rawCount) || 1);

          const rawDropOff = item.dropOff ? String(item.dropOff).trim() : null;
          const dropOff =
            rawDropOff && rawDropOff !== booking.destination
              ? rawDropOff
              : null;

          return {
            id: String(item.id || `${booking.id}-rs-${idx}`),
            status,
            isApproved,
            picName,
            picPhone: rawPhone ? String(rawPhone) : null,
            passengerCount,
            pickupLocation: item.pickupLocation
              ? String(item.pickupLocation)
              : null,
            dropOff,
            destination: item.destination ? String(item.destination) : null,
            note: item.note ? String(item.note) : null,
          };
        })
    : [];

  const approvedShares = allShares.filter((s) => s.isApproved);
  const pendingShares = allShares.filter((s) => !s.isApproved);

  const approvedPassengers = approvedShares.reduce(
    (sum, item) => sum + item.passengerCount,
    0,
  );
  const pendingPassengers = pendingShares.reduce(
    (sum, item) => sum + item.passengerCount,
    0,
  );

  // Di backend (BookingsService.joinRideShare), booking.passengers sudah di-increment saat ride-share masuk
  const rawTotalPassengers = Math.max(1, Number(booking.passengers) || 1);
  const joinedTotal = approvedPassengers + pendingPassengers;
  const mainPassengers = Math.max(1, rawTotalPassengers - joinedTotal);
  const confirmedTotalInCar = mainPassengers + approvedPassengers;
  const potentialTotalInCar =
    mainPassengers + approvedPassengers + pendingPassengers;
  const remainingSeats =
    vehicleCapacity !== null
      ? Math.max(0, vehicleCapacity - potentialTotalInCar)
      : null;

  return {
    allowRideShare,
    vehicleCapacity,
    approvedShares,
    pendingShares,
    allShares,
    approvedPassengers,
    pendingPassengers,
    mainPassengers,
    confirmedTotalInCar,
    potentialTotalInCar,
    remainingSeats,
  };
}

function getRideShareDetailText(rs: RideShareInfo): string {
  const parts: string[] = [];
  if (rs.pickupLocation) parts.push(`Jemput: ${rs.pickupLocation}`);
  if (rs.dropOff) parts.push(`Titik Jemput/Turun: ${rs.dropOff}`);
  if (rs.destination && rs.destination !== rs.dropOff) {
    parts.push(`Tujuan: ${rs.destination}`);
  }
  if (rs.note) parts.push(`Catatan: ${rs.note}`);
  return parts.join(" • ");
}

function mergeBookingPreference(
  primary: DriverBookingItem,
  secondary: DriverBookingItem,
): DriverBookingItem {
  const primaryShares = getBookingRecord(primary).rideShares;
  const secondaryShares = getBookingRecord(secondary).rideShares;
  const primaryHasShares =
    Array.isArray(primaryShares) && primaryShares.length > 0;
  const secondaryHasShares =
    Array.isArray(secondaryShares) && secondaryShares.length > 0;

  if (!primaryHasShares && secondaryHasShares) {
    return { ...primary, ...secondary };
  }
  return primary;
}

export function DriverPortalView({
  initialDriverId,
  currentUser: currentUserProp,
}: DriverPortalViewProps) {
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

  const [cookieUser, setCookieUser] = useState<DriverPortalCurrentUser | null>(
    null,
  );
  const [selfDriveBookings, setSelfDriveBookings] = useState<
    DriverBookingItem[]
  >([]);
  const [loadingSelfDrive, setLoadingSelfDrive] = useState(true);
  const [selfDriveError, setSelfDriveError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<TripRoleFilter>("ALL");
  const hasManuallySwitchedDriverRef = useRef(false);

  useEffect(() => {
    if (!currentUserProp) {
      setCookieUser(readUserFromDocumentCookie());
    }
  }, [currentUserProp]);

  const activeCurrentUser = currentUserProp ?? cookieUser;
  const normalizedRole = String(activeCurrentUser?.role || "").toUpperCase();
  const isAdminUser =
    normalizedRole === "ADMIN" || normalizedRole === "ADMIN_GA";
  const isDriverUser = normalizedRole === "DRIVER";
  const isRegularUserSelfView =
    Boolean(activeCurrentUser?.id) &&
    !isAdminUser &&
    !isDriverUser &&
    !initialDriverId;

  const canSwitchDriver =
    drivers.length > 1 &&
    (!activeCurrentUser || isAdminUser || isDriverUser || Boolean(initialDriverId));

  // Muat catatan booking milik user login sendiri (dan milik driver terpilih bila dibuka eksplisit)
  const fetchSelfDriveBookings = useCallback(async () => {
    setLoadingSelfDrive(true);
    setSelfDriveError(null);

    try {
      const requests: Array<Promise<Response>> = [
        fetch("/api/carfleet/fleet/bookings/my", { cache: "no-store" }),
      ];

      const explicitDriverId =
        initialDriverId ||
        (hasManuallySwitchedDriverRef.current ? selectedDriverId : undefined);

      if (
        explicitDriverId &&
        explicitDriverId !== activeCurrentUser?.id
      ) {
        requests.push(
          fetch(
            `/api/carfleet/fleet/bookings?userId=${encodeURIComponent(explicitDriverId)}`,
            { cache: "no-store" },
          ),
        );
      }

      const responses = await Promise.all(requests);
      const collected = new Map<string, DriverBookingItem>();
      let hasAnyOk = false;

      for (const res of responses) {
        if (!res.ok) continue;
        hasAnyOk = true;
        const json = await res.json();
        const items = extractBookingArray(json);
        for (const item of items) {
          if (!item?.id || !isSelfDriveBooking(item)) continue;
          const existing = collected.get(item.id);
          collected.set(
            item.id,
            existing ? mergeBookingPreference(existing, item) : item,
          );
        }
      }

      if (!hasAnyOk && responses.length > 0) {
        setSelfDriveError("Gagal memuat catatan perjalanan kendarai sendiri.");
        setSelfDriveBookings([]);
      } else {
        setSelfDriveBookings(Array.from(collected.values()));
      }
    } catch {
      setSelfDriveError("Gagal memuat catatan perjalanan kendarai sendiri.");
      setSelfDriveBookings([]);
    } finally {
      setLoadingSelfDrive(false);
    }
  }, [initialDriverId, selectedDriverId, activeCurrentUser?.id]);

  useEffect(() => {
    void fetchSelfDriveBookings();
  }, [fetchSelfDriveBookings]);

  const handleRefreshAll = useCallback(() => {
    refresh();
    void fetchSelfDriveBookings();
  }, [refresh, fetchSelfDriveBookings]);

  const handleDriverChange = useCallback(
    (nextDriverId: string) => {
      hasManuallySwitchedDriverRef.current = true;
      setSelectedDriverId(nextDriverId);
    },
    [setSelectedDriverId],
  );

  // Bungkus submit modal agar daftar self-drive ikut diperbarui setelah aksi selesai
  const handleSubmitStartTrip = useCallback(
    async (...args: Parameters<typeof submitStartTrip>) => {
      const result = await submitStartTrip(...args);
      await fetchSelfDriveBookings();
      return result;
    },
    [submitStartTrip, fetchSelfDriveBookings],
  );

  const handleSubmitReturnReport = useCallback(
    async (...args: Parameters<typeof submitReturnReport>) => {
      const result = await submitReturnReport(...args);
      await fetchSelfDriveBookings();
      return result;
    },
    [submitReturnReport, fetchSelfDriveBookings],
  );

  // Gabungkan tugas driver dan catatan kendarai sendiri (tanpa duplikasi ID)
  const { mergedActiveTasks, mergedCompletedHistory, counts } = useMemo(() => {
    const activeMap = new Map<string, EnhancedDriverBooking>();
    const completedMap = new Map<string, EnhancedDriverBooking>();
    const selfDriveIdSet = new Set(selfDriveBookings.map((b) => b.id));

    const registerItem = (
      item: DriverBookingItem,
      forceSelfDrive: boolean,
      bucket: "ACTIVE" | "COMPLETED",
    ) => {
      if (!item?.id) return;
      const status = String(item.status || "").toUpperCase();
      if (status === "REJECTED" || status === "CANCELLED") return;

      const isSelf =
        forceSelfDrive ||
        selfDriveIdSet.has(item.id) ||
        isSelfDriveBooking(item);

      const targetMap = bucket === "COMPLETED" ? completedMap : activeMap;
      const existing = targetMap.get(item.id);
      const chosen = existing
        ? mergeBookingPreference(existing.booking, item)
        : item;

      targetMap.set(item.id, {
        booking: chosen,
        isSelfDrive: existing ? existing.isSelfDrive || isSelf : isSelf,
        rideShareSummary: buildRideShareSummary(chosen),
      });
    };

    // Jika user biasa membuka /carfleet/driver tanpa ?driverId, saring agar tidak
    // menampilkan tugas milik driver default (drivers[0]) yang bukan miliknya.
    const matchesRegularUser = (item: DriverBookingItem) => {
      if (!isRegularUserSelfView || !activeCurrentUser?.id) return true;
      return (
        getBookingDriverId(item) === activeCurrentUser.id ||
        getBookingUserId(item) === activeCurrentUser.id
      );
    };

    for (const task of activeTasks) {
      if (!matchesRegularUser(task)) continue;
      registerItem(task, false, "ACTIVE");
    }

    for (const hist of completedHistory) {
      if (!matchesRegularUser(hist)) continue;
      registerItem(hist, false, "COMPLETED");
    }

    for (const own of selfDriveBookings) {
      const status = String(own.status || "").toUpperCase();
      if (status === "COMPLETED") {
        registerItem(own, true, "COMPLETED");
      } else {
        registerItem(own, true, "ACTIVE");
      }
    }

    // Pastikan booking yang sudah COMPLETED tidak muncul dobel di daftar aktif
    for (const completedId of completedMap.keys()) {
      activeMap.delete(completedId);
    }

    const sortedActive = Array.from(activeMap.values()).sort((a, b) => {
      const orderA = ACTIVE_STATUS_ORDER[a.booking.status] ?? 9;
      const orderB = ACTIVE_STATUS_ORDER[b.booking.status] ?? 9;
      if (orderA !== orderB) return orderA - orderB;
      return (
        new Date(a.booking.startAt).getTime() -
        new Date(b.booking.startAt).getTime()
      );
    });

    const sortedCompleted = Array.from(completedMap.values()).sort((a, b) => {
      const recA = getBookingRecord(a.booking);
      const recB = getBookingRecord(b.booking);
      const timeA = new Date(
        String(recA.actualReturnAt || a.booking.endAt || a.booking.startAt),
      ).getTime();
      const timeB = new Date(
        String(recB.actualReturnAt || b.booking.endAt || b.booking.startAt),
      ).getTime();
      return timeB - timeA;
    });

    const assignedActiveCount = sortedActive.filter(
      (x) => !x.isSelfDrive,
    ).length;
    const selfActiveCount = sortedActive.filter((x) => x.isSelfDrive).length;
    const assignedCompletedCount = sortedCompleted.filter(
      (x) => !x.isSelfDrive,
    ).length;
    const selfCompletedCount = sortedCompleted.filter(
      (x) => x.isSelfDrive,
    ).length;

    return {
      mergedActiveTasks: sortedActive,
      mergedCompletedHistory: sortedCompleted,
      counts: {
        assignedActive: assignedActiveCount,
        selfActive: selfActiveCount,
        assignedCompleted: assignedCompletedCount,
        selfCompleted: selfCompletedCount,
        hasMixedTrips:
          assignedActiveCount + assignedCompletedCount > 0 &&
          selfActiveCount + selfCompletedCount > 0,
      },
    };
  }, [
    activeTasks,
    completedHistory,
    selfDriveBookings,
    isRegularUserSelfView,
    activeCurrentUser?.id,
  ]);

  const visibleActiveTasks = useMemo(() => {
    if (roleFilter === "ASSIGNED") {
      return mergedActiveTasks.filter((item) => !item.isSelfDrive);
    }
    if (roleFilter === "SELF_DRIVE") {
      return mergedActiveTasks.filter((item) => item.isSelfDrive);
    }
    return mergedActiveTasks;
  }, [mergedActiveTasks, roleFilter]);

  const visibleCompletedHistory = useMemo(() => {
    if (roleFilter === "ASSIGNED") {
      return mergedCompletedHistory.filter((item) => !item.isSelfDrive);
    }
    if (roleFilter === "SELF_DRIVE") {
      return mergedCompletedHistory.filter((item) => item.isSelfDrive);
    }
    return mergedCompletedHistory;
  }, [mergedCompletedHistory, roleFilter]);

  const selectedDetailEntry = useMemo(() => {
    if (!detailBookingId) return null;
    return (
      mergedActiveTasks.find((b) => b.booking.id === detailBookingId) ||
      mergedCompletedHistory.find((b) => b.booking.id === detailBookingId) ||
      null
    );
  }, [detailBookingId, mergedActiveTasks, mergedCompletedHistory]);

  const selectedDetailBooking = selectedDetailEntry?.booking ?? null;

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

  // Kumpulkan semua perjalanan aktif yang memiliki peserta ride share (APPROVED maupun PENDING)
  const activeRideShareAlerts = useMemo(() => {
    return mergedActiveTasks.filter(
      (entry) => entry.rideShareSummary.allShares.length > 0,
    );
  }, [mergedActiveTasks]);

  const totalApprovedRideShareCount = useMemo(
    () =>
      activeRideShareAlerts.reduce(
        (acc, item) => acc + item.rideShareSummary.approvedPassengers,
        0,
      ),
    [activeRideShareAlerts],
  );

  const totalPendingRideShareCount = useMemo(
    () =>
      activeRideShareAlerts.reduce(
        (acc, item) => acc + item.rideShareSummary.pendingPassengers,
        0,
      ),
    [activeRideShareAlerts],
  );

  // Sinkronisasi otomatis real-time (SSE) menggunakan nama event bertitik sesuai backend
  const sseUserId =
    (hasManuallySwitchedDriverRef.current || Boolean(initialDriverId)
      ? selectedDriverId || driver?.id
      : activeCurrentUser?.id || selectedDriverId || driver?.id) || "";
  const sseRole =
    hasManuallySwitchedDriverRef.current || Boolean(initialDriverId)
      ? "DRIVER"
      : activeCurrentUser?.role || "DRIVER";

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!sseUserId && !activeCurrentUser?.id) return;

    const params = new URLSearchParams();
    if (sseUserId) params.set("userId", sseUserId);
    if (sseRole) params.set("role", sseRole);

    const streamUrl = `/api/carfleet/fleet/stream?${params.toString()}`;
    const eventSource = new EventSource(streamUrl);

    const handleRealtimeUpdate = () => {
      refresh();
      void fetchSelfDriveBookings();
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
  }, [sseUserId, sseRole, activeCurrentUser?.id, refresh, fetchSelfDriveBookings]);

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

  const greetingName =
    hasManuallySwitchedDriverRef.current || Boolean(initialDriverId)
      ? driver?.name || activeCurrentUser?.name || "Driver Operasional"
      : activeCurrentUser?.name || driver?.name || "Driver Operasional";

  const isInitialLoading =
    (loading || loadingSelfDrive) &&
    mergedActiveTasks.length === 0 &&
    mergedCompletedHistory.length === 0;
  const isRefreshing = loading || loadingSelfDrive;
  const combinedError = error || selfDriveError;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-3 py-6 sm:px-6">
      {/* Header Banner Mode Driver & Perjalanan Mandiri */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-slate-900 to-indigo-900 p-5 text-white shadow-md sm:flex-row sm:items-center">
        <div>
          <div className="text-xs font-semibold text-indigo-200">
            Mode Driver Mobile &amp; Catatan Perjalanan Pribadi
          </div>
          <h1 className="mt-0.5 text-xl font-extrabold">
            Halo, {greetingName}
          </h1>
          <p className="mt-1 text-xs text-slate-300">
            Menampilkan tugas driver sekaligus booking yang Anda kendarai
            sendiri. Odometer awal otomatis terisi dari pemakaian terakhir.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {canSwitchDriver && (
            <select
              value={selectedDriverId || driver?.id || ""}
              onChange={(e) => handleDriverChange(e.target.value)}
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
            onClick={handleRefreshAll}
            title="Muat Ulang Data Perjalanan"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-indigo-200 transition hover:bg-white/20"
          >
            <RefreshCw
              className={`h-5 w-5 ${isRefreshing ? "animate-spin" : ""}`}
            />
          </button>

          <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 sm:flex">
            <Navigation className="h-6 w-6 text-indigo-300" />
          </div>
        </div>
      </div>

      {/* Pemberitahuan Ride Share (Sudah Disetujui & Menunggu Persetujuan) */}
      {!isInitialLoading && activeRideShareAlerts.length > 0 && (
        <div
          className={`space-y-3 rounded-2xl border-2 p-4 shadow-sm ${
            totalPendingRideShareCount > 0 && totalApprovedRideShareCount === 0
              ? "border-amber-300 bg-gradient-to-br from-amber-50 via-white to-sky-50/50"
              : "border-sky-300 bg-gradient-to-br from-sky-50 via-white to-indigo-50/70"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-xs ${
                totalPendingRideShareCount > 0 &&
                totalApprovedRideShareCount === 0
                  ? "bg-amber-500"
                  : "bg-sky-600"
              }`}
            >
              <UserPlus className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
                  {totalPendingRideShareCount > 0 &&
                  totalApprovedRideShareCount > 0
                    ? "Pemberitahuan Ride Share (Disetujui & Permintaan Baru)"
                    : totalPendingRideShareCount > 0
                      ? "Ada Permintaan Ride Share di Mobil Anda"
                      : "Pemberitahuan Ride Share Disetujui Admin"}
                </h2>
                {totalApprovedRideShareCount > 0 && (
                  <span className="rounded-full bg-sky-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    {totalApprovedRideShareCount} Disetujui
                  </span>
                )}
                {totalPendingRideShareCount > 0 && (
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                    {totalPendingRideShareCount} Ingin Ikut (Pending)
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Terdapat rekan kerja yang ikut atau mengajukan ride-share pada
                perjalanan aktif kendaraan Anda. Pastikan berkoordinasi dengan
                PIC sebelum berangkat.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {activeRideShareAlerts.map(
              ({ booking, isSelfDrive, rideShareSummary }) => (
                <div
                  key={`rs-alert-${booking.id}`}
                  className="rounded-xl border border-sky-200 bg-white p-3.5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-900">
                      <span>
                        {booking.code || booking.id} — {booking.destination}
                      </span>
                      {isSelfDrive && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
                          <Car className="h-3 w-3" />
                          Kendarai Sendiri
                        </span>
                      )}
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-extrabold text-indigo-800">
                      <Users className="h-3.5 w-3.5 text-indigo-600" />
                      <span>
                        Total di Mobil: {rideShareSummary.confirmedTotalInCar} org
                        {rideShareSummary.pendingPassengers > 0
                          ? ` (+${rideShareSummary.pendingPassengers} menunggu)`
                          : ""}
                      </span>
                    </div>
                  </div>

                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Rincian kapasitas:{" "}
                    <strong>{rideShareSummary.mainPassengers} orang</strong>{" "}
                    pemohon utama
                    {rideShareSummary.approvedPassengers > 0 && (
                      <>
                        {" "}
                        +{" "}
                        <strong>
                          {rideShareSummary.approvedPassengers} orang
                        </strong>{" "}
                        ride-share disetujui
                      </>
                    )}
                    {rideShareSummary.pendingPassengers > 0 && (
                      <>
                        {" "}
                        +{" "}
                        <strong>
                          {rideShareSummary.pendingPassengers} orang
                        </strong>{" "}
                        menunggu persetujuan
                      </>
                    )}
                    {rideShareSummary.vehicleCapacity !== null && (
                      <>
                        {" "}
                        • Kapasitas:{" "}
                        <strong>
                          {rideShareSummary.vehicleCapacity} kursi
                        </strong>{" "}
                        (sisa {rideShareSummary.remainingSeats} kursi)
                      </>
                    )}
                  </p>

                  <div className="mt-2.5 space-y-2">
                    {rideShareSummary.allShares.map((rs) => {
                      const detailText = getRideShareDetailText(rs);
                      return (
                        <div
                          key={rs.id}
                          className={`flex flex-col justify-between gap-2 rounded-lg border px-3 py-2 sm:flex-row sm:items-center ${
                            rs.isApproved
                              ? "border-slate-200/80 bg-slate-50"
                              : "border-amber-200 bg-amber-50/70"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-extrabold text-slate-900">
                                PIC: {rs.picName}
                              </span>
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                  rs.isApproved
                                    ? "bg-sky-100 text-sky-800"
                                    : "bg-amber-200/80 text-amber-900"
                                }`}
                              >
                                {rs.passengerCount} orang •{" "}
                                {rs.isApproved
                                  ? "Disetujui"
                                  : "Ingin Ikut (Menunggu)"}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-600">
                              Nomor PIC:{" "}
                              <strong className="font-mono text-slate-800">
                                {rs.picPhone || "Nomor belum tersedia"}
                              </strong>
                            </div>
                            {detailText && (
                              <p className="mt-0.5 text-[10px] text-slate-500">
                                {detailText}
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
                      );
                    })}
                  </div>
                </div>
              ),
            )}
          </div>
        </div>
      )}

      {/* Error State */}
      {combinedError && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{combinedError}</span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleRefreshAll}
            className="rounded-xl text-xs"
          >
            Coba Lagi
          </Button>
        </div>
      )}

      {/* Filter Peran (ditampilkan jika terdapat kedua jenis perjalanan: Tugas Driver & Kendarai Sendiri) */}
      {!isInitialLoading && counts.hasMixedTrips && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRoleFilter("ALL")}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              roleFilter === "ALL"
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
            }`}
          >
            Semua ({mergedActiveTasks.length + mergedCompletedHistory.length})
          </button>
          <button
            type="button"
            onClick={() => setRoleFilter("ASSIGNED")}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              roleFilter === "ASSIGNED"
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200"
            }`}
          >
            Tugas Driver ({counts.assignedActive + counts.assignedCompleted})
          </button>
          <button
            type="button"
            onClick={() => setRoleFilter("SELF_DRIVE")}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              roleFilter === "SELF_DRIVE"
                ? "border-teal-600 bg-teal-600 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-teal-200"
            }`}
          >
            Kendarai Sendiri ({counts.selfActive + counts.selfCompleted})
          </button>
        </div>
      )}

      {/* Section 1: Tugas & Perjalanan Aktif */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
            Tugas &amp; Perjalanan Aktif ({visibleActiveTasks.length})
          </h2>
          {!isInitialLoading && counts.selfActive > 0 && (
            <span className="text-[11px] font-medium text-slate-500">
              {counts.assignedActive > 0
                ? `${counts.assignedActive} tugas driver • ${counts.selfActive} kendarai sendiri`
                : `${counts.selfActive} catatan kendarai sendiri`}
            </span>
          )}
        </div>

        {isInitialLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-44 rounded-2xl" />
            <Skeleton className="h-44 rounded-2xl" />
          </div>
        ) : visibleActiveTasks.length === 0 ? (
          <Card className="rounded-2xl border-slate-200 p-8 text-center text-xs text-slate-400 shadow-xs">
            Tidak ada tugas atau catatan perjalanan aktif.
          </Card>
        ) : (
          <div className="space-y-4">
            {visibleActiveTasks.map(
              ({ booking: b, isSelfDrive, rideShareSummary }) => {
                const overdue = isBookingOverdue(b);
                const requesterName = b.user?.name || b.picName;
                const contactPhone = getBookingContactPhone(b);
                const startKmDisplay = b.startKm ?? b.vehicle?.currentKm ?? 0;

                return (
                  <Card
                    key={b.id}
                    className={`overflow-hidden rounded-2xl border shadow-xs ${
                      overdue
                        ? "border-rose-300 ring-1 ring-rose-200"
                        : isSelfDrive
                          ? "border-teal-200"
                          : "border-slate-200"
                    }`}
                  >
                    {overdue && (
                      <div className="flex items-center gap-2 bg-rose-600 px-4 py-2.5 text-xs font-bold text-white">
                        <BellRing className="h-4 w-4 shrink-0" />
                        <span>
                          Waktu perjalanan telah habis ({getOverdueMinutes(b)}{" "}
                          menit lalu). Segera laporkan pengembalian setelah
                          tiba!
                        </span>
                      </div>
                    )}

                    <div className="space-y-3 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-extrabold text-slate-900">
                            {b.code || b.id}
                          </span>
                          {isSelfDrive && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                              <Car className="h-3 w-3" />
                              Kendarai Sendiri
                            </span>
                          )}
                          {!isSelfDrive && counts.hasMixedTrips && (
                            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                              Tugas Driver
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {rideShareSummary.approvedPassengers > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-100 px-2.5 py-0.5 text-[10px] font-bold text-sky-800">
                              <UserPlus className="h-3 w-3" />+
                              {rideShareSummary.approvedPassengers} Ride Share
                            </span>
                          )}
                          {rideShareSummary.pendingPassengers > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                              <Hourglass className="h-3 w-3" />+
                              {rideShareSummary.pendingPassengers} Ingin Ikut
                            </span>
                          )}
                          {rideShareSummary.allowRideShare &&
                            rideShareSummary.allShares.length === 0 && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-0.5 text-[10px] font-bold text-cyan-800">
                                <Users className="h-3 w-3" />
                                Terbuka Ride Share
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
                            {isSelfDrive ? "Pengemudi / Pemohon:" : "Pemohon:"}{" "}
                            <strong className="text-slate-700">
                              {requesterName}
                            </strong>{" "}
                            ({rideShareSummary.mainPassengers} org utama
                            {rideShareSummary.approvedPassengers > 0
                              ? ` + ${rideShareSummary.approvedPassengers} ride share = ${rideShareSummary.confirmedTotalInCar} org`
                              : ""}
                            {rideShareSummary.pendingPassengers > 0
                              ? ` • +${rideShareSummary.pendingPassengers} menunggu`
                              : ""}
                            )
                          </span>
                          {contactPhone && (
                            <a
                              href={formatTelHref(contactPhone)}
                              className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                            >
                              <Phone className="h-3 w-3" />
                              {contactPhone}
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
                          <span className="block text-slate-400">
                            Kendaraan
                          </span>
                          <span className="font-bold text-slate-800">
                            {b.vehicle
                              ? `${b.vehicle.name} (${b.vehicle.plateNumber})`
                              : "Menunggu penugasan unit GA"}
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

                      {/* Info Peserta Ride Share (Disetujui & Menunggu) di Dalam Kartu */}
                      {rideShareSummary.allShares.length > 0 && (
                        <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="inline-flex items-center gap-1.5 font-extrabold text-sky-900">
                              <UserPlus className="h-3.5 w-3.5 text-sky-600" />
                              Informasi Ride Share
                              {rideShareSummary.approvedPassengers > 0 &&
                                ` (${rideShareSummary.approvedPassengers} disetujui`}
                              {rideShareSummary.approvedPassengers > 0 &&
                                rideShareSummary.pendingPassengers > 0 &&
                                `, `}
                              {rideShareSummary.approvedPassengers === 0 &&
                                rideShareSummary.pendingPassengers > 0 &&
                                ` (`}
                              {rideShareSummary.pendingPassengers > 0 &&
                                `${rideShareSummary.pendingPassengers} ingin ikut)`}
                              {rideShareSummary.approvedPassengers > 0 &&
                                rideShareSummary.pendingPassengers === 0 &&
                                `)`}
                            </span>
                            <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-700 shadow-2xs">
                              Total: {rideShareSummary.confirmedTotalInCar} org
                              {rideShareSummary.vehicleCapacity !== null
                                ? ` / ${rideShareSummary.vehicleCapacity} kursi`
                                : ""}
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            {rideShareSummary.allShares.map((rs) => {
                              const detailText = getRideShareDetailText(rs);
                              return (
                                <div
                                  key={rs.id}
                                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] ${
                                    rs.isApproved
                                      ? "border-sky-200/70 bg-white"
                                      : "border-amber-300/80 bg-amber-50/80"
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-bold text-slate-900">
                                        {rs.picName}
                                      </span>
                                      <span
                                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                          rs.isApproved
                                            ? "bg-sky-100 text-sky-800"
                                            : "bg-amber-200 text-amber-900"
                                        }`}
                                      >
                                        {rs.passengerCount} org •{" "}
                                        {rs.isApproved
                                          ? "Disetujui"
                                          : "Pending"}
                                      </span>
                                    </div>
                                    {detailText && (
                                      <span className="mt-0.5 block text-[10px] text-slate-500">
                                        {detailText}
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
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Pemberitahuan jika mobil terbuka untuk ride-share namun belum ada penumpang */}
                      {rideShareSummary.allowRideShare &&
                        rideShareSummary.allShares.length === 0 && (
                          <div className="flex items-center gap-2 rounded-xl border border-cyan-200 bg-cyan-50/70 px-3 py-2 text-[11px] text-cyan-900">
                            <Users className="h-3.5 w-3.5 shrink-0 text-cyan-700" />
                            <span>
                              Mobil ini dibuka di Bursa Ride-Share
                              {rideShareSummary.remainingSeats !== null
                                ? ` (sisa ${rideShareSummary.remainingSeats} kursi)`
                                : ""}
                              . Jika ada rekan kerja yang ingin bergabung,
                              informasinya akan otomatis muncul di sini.
                            </span>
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

                        {b.status === "PENDING" && (
                          <div className="flex flex-1 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-[11px] font-semibold text-amber-800">
                            Pengajuan kendarai sendiri — menunggu persetujuan
                            Admin GA
                          </div>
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
              },
            )}
          </div>
        )}
      </section>

      {/* Section 2: Riwayat Selesai */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
          Riwayat Selesai ({visibleCompletedHistory.length})
        </h2>

        {isInitialLoading ? (
          <Skeleton className="h-24 rounded-2xl" />
        ) : visibleCompletedHistory.length === 0 ? (
          <Card className="rounded-2xl border-slate-200 p-6 text-center text-xs text-slate-400 shadow-xs">
            Belum ada riwayat perjalanan yang selesai.
          </Card>
        ) : (
          <div className="space-y-2.5">
            {visibleCompletedHistory.map(
              ({ booking: b, isSelfDrive, rideShareSummary }) => (
                <Card
                  key={b.id}
                  onClick={() => setDetailBookingId(b.id)}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border-slate-200 p-4 text-xs shadow-xs transition hover:border-indigo-200"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-900">
                      <span>
                        {b.code || b.id} — {b.destination}
                      </span>
                      {isSelfDrive && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
                          <Car className="h-2.5 w-2.5" />
                          Kendarai Sendiri
                        </span>
                      )}
                      {rideShareSummary.approvedPassengers > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                          <Users className="h-2.5 w-2.5" />
                          Ride Share +{rideShareSummary.approvedPassengers}
                        </span>
                      )}
                    </div>
                    <div className="leading-relaxed text-slate-500">
                      {b.vehicle?.name || "Kendaraan"} • KM:{" "}
                      {formatKm(b.startKm)} → {formatKm(b.endKm)} • Selisih BBM:{" "}
                      {formatFuelBarDiff(b.fuelBarDiff)} • Pengisian BBM:{" "}
                      {b.fuelCost ? formatRupiah(b.fuelCost) : "-"} • Sisa
                      E-Tol:{" "}
                      {b.remainingEtoll !== null &&
                      b.remainingEtoll !== undefined
                        ? formatRupiah(b.remainingEtoll)
                        : "-"}
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" />
                    COMPLETED
                  </span>
                </Card>
              ),
            )}
          </div>
        )}
      </section>

      {/* Modals */}
      <DriverStartTripModal
        booking={startTripTarget}
        submitting={submitting}
        onClose={() => setStartTripTarget(null)}
        onSubmit={handleSubmitStartTrip}
      />

      <DriverReturnReportModal
        booking={returnTarget}
        submitting={submitting}
        onClose={() => setReturnTarget(null)}
        onSubmit={handleSubmitReturnReport}
      />

      {/* Drawer Detail & Timeline Perjalanan */}
      <Sheet
        open={Boolean(detailBookingId)}
        onOpenChange={(open) => !open && setDetailBookingId(null)}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader className="border-b pb-4">
            <SheetTitle className="text-base font-bold">
              Detail Perjalanan{" "}
              {selectedDetailBooking?.code || detailBookingId || ""}
            </SheetTitle>
            <SheetDescription className="text-xs">
              {selectedDetailBooking?.destination ||
                "Informasi lengkap perjalanan & log aktivitas"}
            </SheetDescription>
          </SheetHeader>

          {selectedDetailBooking && selectedDetailEntry && (
            <div className="mt-5 space-y-5 text-xs">
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-slate-900">
                      {selectedDetailBooking.code || selectedDetailBooking.id}
                    </span>
                    {selectedDetailEntry.isSelfDrive && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                        <Car className="h-3 w-3" />
                        Kendarai Sendiri
                      </span>
                    )}
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      STATUS_BADGE_MAP[selectedDetailBooking.status]
                    }`}
                  >
                    {selectedDetailBooking.status.replace(/_/g, " ")}
                  </span>
                </div>
                <p className="text-slate-600">
                  <strong>Mode Pengemudi:</strong>{" "}
                  {selectedDetailEntry.isSelfDrive
                    ? "Kendarai Sendiri (Lepas Kunci / Self-Drive)"
                    : getBookingDriverName(selectedDetailBooking) ||
                      "Driver Operasional"}
                </p>
                <p className="text-slate-600">
                  <strong>Pemohon:</strong>{" "}
                  {selectedDetailBooking.user?.name ||
                    selectedDetailBooking.picName}{" "}
                  ({selectedDetailEntry.rideShareSummary.mainPassengers} org
                  utama
                  {selectedDetailEntry.rideShareSummary.approvedPassengers > 0
                    ? ` • Total ${selectedDetailEntry.rideShareSummary.confirmedTotalInCar} org di mobil`
                    : ""}
                  )
                </p>
                <p className="text-slate-600">
                  <strong>Kontak PIC:</strong>{" "}
                  {getBookingContactPhone(selectedDetailBooking) || "-"}
                </p>
                <p className="text-slate-600">
                  <strong>Armada:</strong>{" "}
                  {selectedDetailBooking.vehicle
                    ? `${selectedDetailBooking.vehicle.name} (${selectedDetailBooking.vehicle.plateNumber})`
                    : "Menunggu penugasan unit GA"}
                </p>
                <p className="text-slate-600">
                  <strong>Jadwal:</strong>{" "}
                  {formatDateTime(selectedDetailBooking.startAt)} →{" "}
                  {formatDateTime(selectedDetailBooking.endAt)}
                </p>
                <p className="text-slate-600">
                  <strong>Opsi Ride-Share:</strong>{" "}
                  {selectedDetailEntry.rideShareSummary.allowRideShare
                    ? "Terbuka di Bursa Ride-Share"
                    : "Tidak Dibuka"}
                </p>

                {selectedDetailEntry.rideShareSummary.allShares.length > 0 && (
                  <div className="mt-2 space-y-1.5 border-t border-slate-200 pt-2">
                    <div className="font-bold text-sky-900">
                      Peserta &amp; Permintaan Ride Share (
                      {selectedDetailEntry.rideShareSummary.approvedPassengers}{" "}
                      disetujui
                      {selectedDetailEntry.rideShareSummary.pendingPassengers >
                      0
                        ? `, ${selectedDetailEntry.rideShareSummary.pendingPassengers} menunggu`
                        : ""}
                      ):
                    </div>
                    {selectedDetailEntry.rideShareSummary.allShares.map(
                      (rs) => {
                        const detailText = getRideShareDetailText(rs);
                        return (
                          <div
                            key={rs.id}
                            className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                              rs.isApproved
                                ? "border-sky-200 bg-white"
                                : "border-amber-200 bg-amber-50/70"
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="font-bold text-slate-800">
                                {rs.picName} ({rs.passengerCount} orang)
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  rs.isApproved
                                    ? "bg-sky-100 text-sky-800"
                                    : "bg-amber-200 text-amber-900"
                                }`}
                              >
                                {rs.isApproved
                                  ? "Disetujui"
                                  : "Ingin Ikut (Pending)"}
                              </span>
                            </div>
                            <div className="mt-0.5 text-slate-600">
                              No. PIC: {rs.picPhone || "-"}
                            </div>
                            {detailText && (
                              <div className="mt-0.5 text-[10px] text-slate-500">
                                {detailText}
                              </div>
                            )}
                            {rs.picPhone && (
                              <div className="mt-1.5 flex items-center gap-1.5">
                                <a
                                  href={formatTelHref(rs.picPhone)}
                                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700"
                                >
                                  <Phone className="h-2.5 w-2.5 text-indigo-600" />
                                  Telepon
                                </a>
                                <a
                                  href={formatWaUrl(rs.picPhone)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white"
                                >
                                  <MessageCircle className="h-2.5 w-2.5" />
                                  WhatsApp
                                </a>
                              </div>
                            )}
                          </div>
                        );
                      },
                    )}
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