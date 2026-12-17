'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  PlusCircle,
  RefreshCw,
  Search,
  Share2,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { FleetApiResponse, FleetBooking } from '@/app/carfleet/types/fleet';
import {
  useFleetEvent,
  useFleetRealtime,
} from '@/app/carfleet/components/carfleet/FleetRealtimeProvider';

interface StatusMeta {
  label: string;
  badgeClass: string;
}

type FilterTabKey =
  | 'ALL'
  | 'PENDING'
  | 'APPROVED'
  | 'ON_TRIP'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED';

type RideShareStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

interface NormalizedRideShare {
  id: string;
  status: RideShareStatus;
  rawStatus: string;
  picName: string;
  department: string | null;
  picPhone: string | null;
  seats: number;
  pickupLocation: string | null;
  dropOff: string | null;
  destination: string | null;
  note: string | null;
  rejectionReason: string | null;
  createdAt: string | null;
}

interface NormalizedBooking {
  id: string;
  bookingCode: string;
  status: string;
  destination: string;
  purpose: string;
  pickupLocation: string;
  startTime: string | null;
  endTime: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  vehicleId: string | null;
  vehicleName: string | null;
  plateNumber: string | null;
  seatCapacity: number;
  basePassengers: number;
  rideshareJoinedSeats: number;
  occupiedSeats: number;
  allowRideshare: boolean;
  driverMode: 'WITH_DRIVER' | 'SELF_DRIVE';
  driverName: string | null;
  driverPhone: string | null;
  gaNotes: string | null;
  rejectionReason: string | null;
  isOverdue: boolean;
  overdueMinutes: number;
  rideShares: NormalizedRideShare[];
  pendingRideShareCount: number;
  pendingRideShareSeats: number;
  approvedRideShareCount: number;
  approvedRideShareSeats: number;
}

interface RideShareDecisionTarget {
  booking: NormalizedBooking;
  rideShare: NormalizedRideShare;
  action: 'APPROVE' | 'REJECT';
}

type RideShareNotificationItem =
  | {
      kind: 'ENTRY';
      key: string;
      sortTimeMs: number;
      booking: NormalizedBooking;
      rideShare: NormalizedRideShare;
    }
  | {
      kind: 'SUMMARY';
      key: string;
      sortTimeMs: number;
      booking: NormalizedBooking;
      joinedSeats: number;
    };

/**
 * Konfigurasi endpoint Approval / Reject Rideshare (satu tempat).
 * Sesuaikan URL, HTTP method, dan field body dengan route Next.js (/api/fleet/...)
 * serta DTO pada controller NestJS Anda agar tidak terkena ValidationPipe error.
 */
function getRideShareActionConfig(
  bookingId: string,
  rideShareId: string,
  action: 'APPROVE' | 'REJECT',
  rejectionReason?: string
): { url: string; method: 'PATCH' | 'POST'; body: Record<string, string> } {
  const baseUrl = `/api/fleet/bookings/${encodeURIComponent(bookingId)}/rideshares/${encodeURIComponent(rideShareId)}`;

  if (action === 'APPROVE') {
    return {
      url: `${baseUrl}/approve`,
      method: 'PATCH',
      body: { status: 'APPROVED' },
    };
  }

  const trimmedReason = rejectionReason?.trim();
  return {
    url: `${baseUrl}/reject`,
    method: 'PATCH',
    body: trimmedReason
      ? { status: 'REJECTED', rejectionReason: trimmedReason }
      : { status: 'REJECTED' },
  };
}

const PENDING_STATUSES = ['PENDING', 'PENDING_APPROVAL'];
const APPROVED_STATUSES = ['APPROVED', 'CONFIRMED', 'KEY_HANDED_OVER'];
const ON_TRIP_STATUSES = ['ON_TRIP', 'ONGOING', 'IN_PROGRESS'];
const ACTIVE_EXTENDABLE_STATUSES = [
  ...APPROVED_STATUSES,
  ...ON_TRIP_STATUSES,
  'OVERDUE',
];
const CANCELLED_STATUSES = ['CANCELLED', 'CANCELED'];
const RIDESHARE_MANAGEABLE_STATUSES = [
  ...PENDING_STATUSES,
  ...APPROVED_STATUSES,
  ...ON_TRIP_STATUSES,
  'OVERDUE',
];

const STATUS_META: Record<string, StatusMeta> = {
  PENDING: {
    label: 'Menunggu Persetujuan',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  PENDING_APPROVAL: {
    label: 'Menunggu Persetujuan',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  APPROVED: {
    label: 'Disetujui',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  CONFIRMED: {
    label: 'Terkonfirmasi',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  KEY_HANDED_OVER: {
    label: 'Kunci Diserahkan',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  ON_TRIP: {
    label: 'On Trip',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  ONGOING: {
    label: 'On Trip',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  IN_PROGRESS: {
    label: 'On Trip',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  RETURN_REPORTED: {
    label: 'Pengembalian Dilaporkan',
    badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
  OVERDUE: {
    label: 'Terlambat Kembali',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  COMPLETED: {
    label: 'Selesai',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  REJECTED: {
    label: 'Ditolak',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  CANCELLED: {
    label: 'Dibatalkan',
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-200',
  },
  CANCELED: {
    label: 'Dibatalkan',
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-200',
  },
};

const RIDESHARE_STATUS_META: Record<RideShareStatus, StatusMeta> = {
  PENDING: {
    label: 'Menunggu Persetujuan',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
  },
  APPROVED: {
    label: 'Disetujui • Masuk Data Driver',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  },
  REJECTED: {
    label: 'Ditolak',
    badgeClass: 'bg-rose-100 text-rose-700 border-rose-200',
  },
  CANCELLED: {
    label: 'Dibatalkan',
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-200',
  },
};

const RIDESHARE_STATUS_ORDER: Record<RideShareStatus, number> = {
  PENDING: 0,
  APPROVED: 1,
  REJECTED: 2,
  CANCELLED: 3,
};

const FALLBACK_STATUS_META: StatusMeta = {
  label: 'Status Tidak Dikenal',
  badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
};

function getTimestampMs(value?: string | null): number {
  if (!value) return 0;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function formatShortDateTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })} • ${d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })} WIB`;
}

function getClientAuthHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const directUserId =
      window.localStorage.getItem('userId') ||
      window.localStorage.getItem('carfleet_user_id');
    if (directUserId) return { 'x-user-id': directUserId };

    const rawUser =
      window.localStorage.getItem('carfleet_user') ||
      window.localStorage.getItem('user');
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.id) return { 'x-user-id': String(parsed.id) };
    }
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
  return {};
}

function normalizeStatus(status?: string | null): string {
  return String(status ?? '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
}

function normalizeRideShareStatus(status?: string | null): RideShareStatus {
  const key = normalizeStatus(status);
  if (
    key === 'APPROVED' ||
    key === 'ACCEPTED' ||
    key === 'CONFIRMED' ||
    key === 'JOINED' ||
    key === 'ACTIVE' ||
    key === 'REGISTERED' ||
    key === 'SUCCESS' ||
    key === 'DISETUJUI'
  ) {
    return 'APPROVED';
  }
  if (key === 'REJECTED' || key === 'DECLINED' || key === 'DITOLAK') {
    return 'REJECTED';
  }
  if (key === 'CANCELLED' || key === 'CANCELED' || key === 'DIBATALKAN') {
    return 'CANCELLED';
  }
  return 'PENDING';
}

function getStatusMeta(status?: string | null): StatusMeta {
  const key = normalizeStatus(status);
  if (key && STATUS_META[key]) {
    return STATUS_META[key];
  }
  return {
    ...FALLBACK_STATUS_META,
    label: key || FALLBACK_STATUS_META.label,
  };
}

function extractApiErrorMessage(json: unknown, fallback: string): string {
  if (json && typeof json === 'object') {
    const obj = json as { message?: unknown; error?: unknown };
    if (typeof obj.message === 'string' && obj.message.trim()) {
      return obj.message;
    }
    if (Array.isArray(obj.message)) {
      const joined = obj.message
        .filter(
          (item): item is string =>
            typeof item === 'string' && item.trim().length > 0
        )
        .join(', ');
      if (joined) return joined;
    }
    if (typeof obj.error === 'string' && obj.error.trim()) {
      return obj.error;
    }
  }
  return fallback;
}

const FILTER_TABS: {
  key: FilterTabKey;
  label: string;
  statuses: string[];
}[] = [
  { key: 'ALL', label: 'Semua', statuses: [] },
  {
    key: 'PENDING',
    label: 'Menunggu Persetujuan',
    statuses: PENDING_STATUSES,
  },
  { key: 'APPROVED', label: 'Disetujui', statuses: APPROVED_STATUSES },
  { key: 'ON_TRIP', label: 'On Trip', statuses: ON_TRIP_STATUSES },
  { key: 'COMPLETED', label: 'Selesai', statuses: ['COMPLETED'] },
  { key: 'REJECTED', label: 'Ditolak', statuses: ['REJECTED'] },
  {
    key: 'CANCELLED',
    label: 'Dibatalkan',
    statuses: CANCELLED_STATUSES,
  },
];

function matchesTab(status: string, tabKey: FilterTabKey): boolean {
  if (tabKey === 'ALL') return true;
  const tab = FILTER_TABS.find((t) => t.key === tabKey);
  return tab ? tab.statuses.includes(status) : false;
}

function formatDateRange(startIso?: string | null, endIso?: string | null) {
  if (!startIso || !endIso) return '-';

  const start = new Date(startIso);
  const end = new Date(endIso);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return '-';
  }

  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();

  const startDatePart = start.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const startClock = start.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const endClock = end.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (sameDay) {
    return `${startDatePart} • ${startClock} - ${endClock} WIB`;
  }

  const endDatePart = end.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return `${startDatePart} ${startClock} - ${endDatePart} ${endClock} WIB`;
}

function formatOverdueDuration(minutes: number): string {
  if (minutes < 60) return `Telat ${minutes} menit`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem > 0 ? `Telat ${hours} jam ${rem} menit` : `Telat ${hours} jam`;
}

function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatTelHref(rawPhone: string): string {
  return `tel:${rawPhone.replace(/[^\d+]/g, '')}`;
}

function formatWaUrl(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
}

function getRideShareRouteSummary(
  rs: NormalizedRideShare,
  bookingDestination: string
): string {
  const parts: string[] = [];
  if (rs.pickupLocation) parts.push(`Jemput: ${rs.pickupLocation}`);
  if (rs.dropOff && rs.dropOff !== bookingDestination) {
    parts.push(`Turun: ${rs.dropOff}`);
  }
  if (
    rs.destination &&
    rs.destination !== rs.dropOff &&
    rs.destination !== bookingDestination
  ) {
    parts.push(`Tujuan: ${rs.destination}`);
  }
  if (rs.note) parts.push(`Catatan: ${rs.note}`);
  return parts.join(' • ');
}

function extractRideShares(
  rec: Record<string, any>,
  bookingId: string
): NormalizedRideShare[] {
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

  if (!Array.isArray(rawList)) return [];

  const seenIds = new Set<string>();
  const parsed: NormalizedRideShare[] = [];

  rawList.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const item = entry as Record<string, any>;
    const id = String(item.id || `${bookingId}-rs-${idx}`);
    if (seenIds.has(id)) return;
    seenIds.add(id);

    const userObj =
      item.user && typeof item.user === 'object'
        ? (item.user as Record<string, any>)
        : null;

    const rawStatus = String(item.status ?? 'PENDING');
    const status = normalizeRideShareStatus(rawStatus);

    const picName = String(
      item.picName ||
        userObj?.name ||
        item.passengerName ||
        item.requesterName ||
        item.name ||
        `Peserta Nebeng #${idx + 1}`
    ).trim();

    const rawDepartment =
      item.department ||
      item.unit ||
      userObj?.department ||
      userObj?.division ||
      null;
    const department = rawDepartment ? String(rawDepartment).trim() : null;

    const rawPhone =
      item.contactNumber ||
      item.picPhone ||
      item.phone ||
      userObj?.phone ||
      null;
    const picPhone = rawPhone ? String(rawPhone).trim() : null;

    const seats = Math.max(
      1,
      Number(item.seats ?? item.passengerCount ?? item.passengers ?? 1) || 1
    );

    const pickupRaw = item.pickupLocation ?? item.origin ?? null;
    const pickupLocation = pickupRaw ? String(pickupRaw).trim() : null;

    const dropOffRaw = item.dropOff ?? null;
    const dropOff = dropOffRaw ? String(dropOffRaw).trim() : null;

    const destinationRaw = item.destination ?? null;
    const destination = destinationRaw ? String(destinationRaw).trim() : null;

    const noteRaw = item.note ?? item.purpose ?? item.reason ?? null;
    const note = noteRaw ? String(noteRaw).trim() : null;

    const rejectRaw = item.rejectionReason ?? null;
    const rejectionReason = rejectRaw ? String(rejectRaw).trim() : null;

    const createdAt = item.createdAt ? String(item.createdAt) : null;

    parsed.push({
      id,
      status,
      rawStatus,
      picName,
      department,
      picPhone,
      seats,
      pickupLocation,
      dropOff,
      destination,
      note,
      rejectionReason,
      createdAt,
    });
  });

  // Urutkan descending (terbaru di posisi paling atas)
  return parsed.sort((a, b) => {
    const timeDiff = getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt);
    if (timeDiff !== 0) return timeDiff;
    return RIDESHARE_STATUS_ORDER[a.status] - RIDESHARE_STATUS_ORDER[b.status];
  });
}

function normalizeBooking(raw: FleetBooking, nowMs: number): NormalizedBooking {
  const rec = raw as unknown as Record<string, any>;
  const id = String(rec.id ?? '');
  const rawCode = rec.bookingCode || rec.code;
  const bookingCode = rawCode
    ? String(rawCode).startsWith('#')
      ? String(rawCode)
      : `#${String(rawCode)}`
    : id
      ? `#${id.slice(0, 8).toUpperCase()}`
      : '-';

  const status = normalizeStatus(rec.status);
  const startTime: string | null = rec.startTime || rec.startAt || null;
  const endTime: string | null = rec.endTime || rec.endAt || null;
  const createdAt: string | null = rec.createdAt ? String(rec.createdAt) : null;
  const updatedAt: string | null = rec.updatedAt ? String(rec.updatedAt) : null;

  const vehicle = rec.vehicle as Record<string, any> | null | undefined;
  const driver = rec.driver as Record<string, any> | null | undefined;

  const vehicleId: string | null = rec.vehicleId || vehicle?.id || null;
  const vehicleName: string | null = rec.vehicleName || vehicle?.name || null;
  const plateNumber: string | null =
    rec.plateNumber || vehicle?.plateNumber || null;

  const seatCapacity = Number(rec.seatCapacity ?? vehicle?.capacity ?? 0);

  const rideShares = extractRideShares(rec, id);
  const pendingShares = rideShares.filter((rs) => rs.status === 'PENDING');
  const approvedShares = rideShares.filter((rs) => rs.status === 'APPROVED');
  const approvedRideShareSeats = approvedShares.reduce(
    (sum, rs) => sum + rs.seats,
    0
  );

  const rawBasePassengers = rec.passengerCount ?? rec.passengers;
  const basePassengers =
    rawBasePassengers !== undefined && rawBasePassengers !== null
      ? Math.max(0, Number(rawBasePassengers) || 0)
      : 1;

  const rawJoinedCount =
    rec.rideshareJoinedCount ??
    rec.rideShareJoinedCount ??
    rec.ridesharePassengerCount ??
    rec.rideSharePassengerCount;
  const parsedJoinedCount =
    rawJoinedCount !== undefined && rawJoinedCount !== null
      ? Math.max(0, Number(rawJoinedCount) || 0)
      : 0;

  const rideshareJoinedSeats = Math.max(
    parsedJoinedCount,
    approvedRideShareSeats
  );
  const occupiedSeats = basePassengers + rideshareJoinedSeats;

  const allowRideshare = Boolean(
    rec.allowRideshare ?? rec.allowRideShare ?? false
  );

  const noteText: string | null = rec.gaNotes || rec.note || null;
  const driverName: string | null = rec.driverName || driver?.name || null;
  const driverPhone: string | null = rec.driverPhone || driver?.phone || null;

  const hasDriverAssigned = Boolean(rec.driverId || driver?.id || driverName);
  const explicitlySelfDrive =
    rec.driverMode === 'SELF_DRIVE' ||
    (typeof noteText === 'string' &&
      noteText.includes('[Tanpa Driver / Lepas Kunci]'));

  const driverMode: 'WITH_DRIVER' | 'SELF_DRIVE' =
    rec.driverMode === 'WITH_DRIVER' || hasDriverAssigned
      ? 'WITH_DRIVER'
      : explicitlySelfDrive
        ? 'SELF_DRIVE'
        : 'SELF_DRIVE';

  const endMs = endTime ? new Date(endTime).getTime() : Number.NaN;
  const isOverdue =
    ACTIVE_EXTENDABLE_STATUSES.includes(status) &&
    !Number.isNaN(endMs) &&
    nowMs > endMs;
  const overdueMinutes = isOverdue
    ? Math.max(1, Math.floor((nowMs - endMs) / 60000))
    : 0;

  return {
    id,
    bookingCode,
    status,
    destination: String(rec.destination || '-'),
    purpose: String(rec.purpose || '-'),
    pickupLocation: String(rec.pickupLocation || rec.origin || '-'),
    startTime,
    endTime,
    createdAt,
    updatedAt,
    vehicleId,
    vehicleName,
    plateNumber,
    seatCapacity,
    basePassengers,
    rideshareJoinedSeats,
    occupiedSeats,
    allowRideshare,
    driverMode,
    driverName,
    driverPhone,
    gaNotes: noteText,
    rejectionReason: rec.rejectionReason ? String(rec.rejectionReason) : null,
    isOverdue,
    overdueMinutes,
    rideShares,
    pendingRideShareCount: pendingShares.length,
    pendingRideShareSeats: pendingShares.reduce((sum, rs) => sum + rs.seats, 0),
    approvedRideShareCount: approvedShares.length,
    approvedRideShareSeats,
  };
}

export default function MyBookingsPage() {
  const { connectionStatus } = useFleetRealtime();

  const [rawBookings, setRawBookings] = useState<FleetBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [activeStatus, setActiveStatus] = useState<FilterTabKey>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    null
  );
  const [cancelTarget, setCancelTarget] = useState<NormalizedBooking | null>(
    null
  );
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  // State Modal Perpanjang Waktu
  const [extendTarget, setExtendTarget] = useState<NormalizedBooking | null>(
    null
  );
  const [newEndAtInput, setNewEndAtInput] = useState('');
  const [extendReason, setExtendReason] = useState('');
  const [extendError, setExtendError] = useState<string | null>(null);
  const [submittingExtend, setSubmittingExtend] = useState(false);

  // State Modal Approval / Reject Rideshare
  const [rideShareDecision, setRideShareDecision] =
    useState<RideShareDecisionTarget | null>(null);
  const [rideShareRejectReason, setRideShareRejectReason] = useState('');
  const [rideShareDecisionError, setRideShareDecisionError] = useState<
    string | null
  >(null);
  const [submittingRideShareId, setSubmittingRideShareId] = useState<
    string | null
  >(null);

  // Snapshot ref untuk memunculkan toast real-time saat ada rideshare baru
  const hasInitializedNotifRef = useRef(false);
  const seenRideShareIdsRef = useRef<Set<string>>(new Set());
  const prevJoinedCountsRef = useRef(new Map<string, number>());

  const fetchBookings = useCallback(async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
      setErrorMessage(null);
    }

    try {
      const authHeaders = getClientAuthHeaders();
      const userIdParam = authHeaders['x-user-id']
        ? `&userId=${encodeURIComponent(authHeaders['x-user-id'])}`
        : '';

      const res = await fetch(`/api/fleet/bookings?mine=true${userIdParam}`, {
        headers: authHeaders,
        cache: 'no-store',
      });
      const json: FleetBooking[] | FleetApiResponse<FleetBooking[]> =
        await res.json().catch(() => ({}));

      if (!res.ok) {
        const msg = extractApiErrorMessage(
          json,
          'Gagal memuat daftar peminjaman kendaraan.'
        );
        throw new Error(msg);
      }

      const items = Array.isArray(json)
        ? json
        : Array.isArray(json.data)
          ? json.data
          : [];
      setRawBookings(items);
      setNowMs(Date.now());
      setErrorMessage(null);
    } catch (err) {
      if (!silent) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Terjadi kesalahan saat menghubungi server.';
        setErrorMessage(msg);
        setRawBookings([]);
      }
    } finally {
      if (silent) {
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchBookings(false);
  }, [fetchBookings]);

  // Real-time update saat Admin GA / Driver memproses booking (approve, reject, serah kunci, selesai, extend)
  useFleetEvent('booking', () => {
    fetchBookings(true);
  });

  // Real-time update saat rekan kerja bergabung/membatalkan/disetujui tumpangan rideshare pada booking user
  useFleetEvent('rideshare', () => {
    fetchBookings(true);
  });

  // Perbarui hitungan keterlambatan secara berkala setiap 30 detik
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const bookings = useMemo(() => {
    return rawBookings
      .map((item) => normalizeBooking(item, nowMs))
      .sort((a, b) => {
        const timeA =
          getTimestampMs(a.createdAt) ||
          getTimestampMs(a.updatedAt) ||
          getTimestampMs(a.startTime);
        const timeB =
          getTimestampMs(b.createdAt) ||
          getTimestampMs(b.updatedAt) ||
          getTimestampMs(b.startTime);
        // Urutkan descending (booking terbaru di posisi paling atas)
        return timeB - timeA;
      });
  }, [rawBookings, nowMs]);

  // Toast pemberitahuan otomatis ketika ada rekan baru melakukan/mengajukan rideshare
  useEffect(() => {
    if (loading || errorMessage) return;

    const currentIds = new Set<string>();
    const currentJoinedCounts = new Map<string, number>();

    const newlyAddedEntries: Array<{
      booking: NormalizedBooking;
      rideShare: NormalizedRideShare;
    }> = [];
    const increasedSummaryBookings: Array<{
      booking: NormalizedBooking;
      diff: number;
    }> = [];

    for (const booking of bookings) {
      currentJoinedCounts.set(booking.id, booking.rideshareJoinedSeats);
      const isManageable = RIDESHARE_MANAGEABLE_STATUSES.includes(
        booking.status
      );

      let hasNewEntryForBooking = false;
      for (const rs of booking.rideShares) {
        currentIds.add(rs.id);
        if (
          hasInitializedNotifRef.current &&
          isManageable &&
          !seenRideShareIdsRef.current.has(rs.id) &&
          (rs.status === 'PENDING' || rs.status === 'APPROVED')
        ) {
          hasNewEntryForBooking = true;
          newlyAddedEntries.push({ booking, rideShare: rs });
        }
      }

      if (
        hasInitializedNotifRef.current &&
        isManageable &&
        !hasNewEntryForBooking
      ) {
        const prevCount = prevJoinedCountsRef.current.get(booking.id) ?? 0;
        if (booking.rideshareJoinedSeats > prevCount) {
          increasedSummaryBookings.push({
            booking,
            diff: booking.rideshareJoinedSeats - prevCount,
          });
        }
      }
    }

    if (hasInitializedNotifRef.current) {
      if (newlyAddedEntries.length === 1) {
        const { booking, rideShare } = newlyAddedEntries[0];
        toast.info(
          rideShare.status === 'PENDING'
            ? `${rideShare.picName} (${rideShare.seats} org) mengajukan nebeng pada ${booking.bookingCode} ke ${booking.destination}.`
            : `${rideShare.picName} (${rideShare.seats} org) bergabung rideshare pada ${booking.bookingCode} ke ${booking.destination}.`
        );
      } else if (newlyAddedEntries.length > 1) {
        toast.info(
          `${newlyAddedEntries.length} pemberitahuan rideshare baru masuk pada booking Anda.`
        );
      } else if (increasedSummaryBookings.length > 0) {
        const latest = increasedSummaryBookings[0];
        toast.info(
          `+${latest.diff} penumpang baru bergabung (rideshare) pada ${latest.booking.bookingCode} ke ${latest.booking.destination}.`
        );
      }
    } else {
      hasInitializedNotifRef.current = true;
    }

    seenRideShareIdsRef.current = currentIds;
    prevJoinedCountsRef.current = currentJoinedCounts;
  }, [bookings, loading, errorMessage]);

  // Tutup modal aksi jika status booking/rideshare berubah secara real-time dan tidak lagi memenuhi syarat
  useEffect(() => {
    if (cancelTarget) {
      const latest = bookings.find((b) => b.id === cancelTarget.id);
      const stillCancellable =
        latest &&
        (PENDING_STATUSES.includes(latest.status) ||
          APPROVED_STATUSES.includes(latest.status));
      if (!stillCancellable) {
        setCancelTarget(null);
      }
    }

    if (extendTarget) {
      const latest = bookings.find((b) => b.id === extendTarget.id);
      const stillExtendable =
        latest && ACTIVE_EXTENDABLE_STATUSES.includes(latest.status);
      if (!stillExtendable) {
        setExtendTarget(null);
      }
    }

    if (rideShareDecision) {
      const latestBooking = bookings.find(
        (b) => b.id === rideShareDecision.booking.id
      );
      const latestRideShare = latestBooking?.rideShares.find(
        (rs) => rs.id === rideShareDecision.rideShare.id
      );
      const stillManageable =
        latestBooking &&
        RIDESHARE_MANAGEABLE_STATUSES.includes(latestBooking.status) &&
        latestRideShare &&
        latestRideShare.status === 'PENDING';
      if (!stillManageable) {
        setRideShareDecision(null);
        setRideShareRejectReason('');
        setRideShareDecisionError(null);
      }
    }
  }, [bookings, cancelTarget, extendTarget, rideShareDecision]);

  const overdueBookings = useMemo(() => {
    return bookings
      .filter((b) => b.isOverdue)
      .sort((a, b) => {
        const timeA =
          getTimestampMs(a.endTime) ||
          getTimestampMs(a.updatedAt) ||
          getTimestampMs(a.createdAt);
        const timeB =
          getTimestampMs(b.endTime) ||
          getTimestampMs(b.updatedAt) ||
          getTimestampMs(b.createdAt);
        // Urutkan descending (terbaru di paling atas)
        return timeB - timeA;
      });
  }, [bookings]);

  // Semua pemberitahuan rideshare aktif (Menunggu + Sudah Bergabung + fallback count), urut descending
  const rideShareNotifications = useMemo<RideShareNotificationItem[]>(() => {
    const items: RideShareNotificationItem[] = [];

    for (const booking of bookings) {
      if (!RIDESHARE_MANAGEABLE_STATUSES.includes(booking.status)) continue;

      let approvedEntrySeats = 0;
      for (const rideShare of booking.rideShares) {
        if (rideShare.status !== 'PENDING' && rideShare.status !== 'APPROVED') {
          continue;
        }
        if (rideShare.status === 'APPROVED') {
          approvedEntrySeats += rideShare.seats;
        }

        items.push({
          kind: 'ENTRY',
          key: `banner-rs-${rideShare.id}`,
          sortTimeMs:
            getTimestampMs(rideShare.createdAt) ||
            getTimestampMs(booking.updatedAt) ||
            getTimestampMs(booking.createdAt) ||
            getTimestampMs(booking.startTime),
          booking,
          rideShare,
        });
      }

      if (booking.rideshareJoinedSeats > approvedEntrySeats) {
        items.push({
          kind: 'SUMMARY',
          key: `banner-rs-sum-${booking.id}`,
          sortTimeMs:
            getTimestampMs(booking.updatedAt) ||
            getTimestampMs(booking.createdAt) ||
            getTimestampMs(booking.startTime),
          booking,
          joinedSeats: booking.rideshareJoinedSeats - approvedEntrySeats,
        });
      }
    }

    // Urutkan descending (pemberitahuan terbaru di posisi paling atas)
    return items.sort((a, b) => b.sortTimeMs - a.sortTimeMs);
  }, [bookings]);

  const rideShareNotifCounts = useMemo(() => {
    let pending = 0;
    let joined = 0;
    for (const item of rideShareNotifications) {
      if (item.kind === 'ENTRY') {
        if (item.rideShare.status === 'PENDING') {
          pending += 1;
        } else {
          joined += item.rideShare.seats;
        }
      } else {
        joined += item.joinedSeats;
      }
    }
    return { pending, joined };
  }, [rideShareNotifications]);

  const selectedBooking = useMemo(
    () => bookings.find((b) => b.id === selectedBookingId) ?? null,
    [bookings, selectedBookingId]
  );

  const stats = useMemo(() => {
    return {
      total: bookings.length,
      pending: bookings.filter((b) => PENDING_STATUSES.includes(b.status))
        .length,
      active: bookings.filter(
        (b) =>
          APPROVED_STATUSES.includes(b.status) ||
          ON_TRIP_STATUSES.includes(b.status)
      ).length,
      completed: bookings.filter((b) => b.status === 'COMPLETED').length,
    };
  }, [bookings]);

  const tabCounts = useMemo(() => {
    const counts: Record<FilterTabKey, number> = {
      ALL: bookings.length,
      PENDING: 0,
      APPROVED: 0,
      ON_TRIP: 0,
      COMPLETED: 0,
      REJECTED: 0,
      CANCELLED: 0,
    };

    for (const item of bookings) {
      for (const tab of FILTER_TABS) {
        if (tab.key !== 'ALL' && tab.statuses.includes(item.status)) {
          counts[tab.key] += 1;
        }
      }
    }

    return counts;
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return bookings.filter((item) => {
      const matchStatus = matchesTab(item.status, activeStatus);
      const matchQuery =
        !q ||
        item.bookingCode.toLowerCase().includes(q) ||
        item.destination.toLowerCase().includes(q) ||
        item.purpose.toLowerCase().includes(q) ||
        (item.vehicleName ?? '').toLowerCase().includes(q) ||
        (item.plateNumber ?? '').toLowerCase().includes(q) ||
        item.rideShares.some(
          (rs) =>
            rs.picName.toLowerCase().includes(q) ||
            (rs.picPhone ?? '').toLowerCase().includes(q)
        );
      return matchStatus && matchQuery;
    });
  }, [bookings, activeStatus, searchQuery]);

  function openRideShareDecisionModal(
    booking: NormalizedBooking,
    rideShare: NormalizedRideShare,
    action: 'APPROVE' | 'REJECT'
  ) {
    setRideShareDecision({ booking, rideShare, action });
    setRideShareRejectReason('');
    setRideShareDecisionError(null);
  }

  async function handleConfirmRideShareDecision(e: React.FormEvent) {
    e.preventDefault();
    if (!rideShareDecision) return;

    const { booking, rideShare, action } = rideShareDecision;
    setSubmittingRideShareId(rideShare.id);
    setRideShareDecisionError(null);

    try {
      const authHeaders = getClientAuthHeaders();
      const config = getRideShareActionConfig(
        booking.id,
        rideShare.id,
        action,
        rideShareRejectReason
      );

      const res = await fetch(config.url, {
        method: config.method,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify(config.body),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          extractApiErrorMessage(
            json,
            action === 'APPROVE'
              ? 'Gagal menyetujui pengajuan nebeng / rideshare.'
              : 'Gagal menolak pengajuan nebeng / rideshare.'
          )
        );
      }

      if (action === 'APPROVE') {
        toast.success(
          booking.driverMode === 'WITH_DRIVER'
            ? `Pengajuan ${rideShare.picName} disetujui! Data otomatis masuk ke daftar penumpang Driver.`
            : `Pengajuan ${rideShare.picName} disetujui! Data otomatis masuk ke catatan perjalanan Anda di halaman Driver.`
        );
      } else {
        toast.success(`Pengajuan nebeng ${rideShare.picName} telah ditolak.`);
      }

      setRideShareDecision(null);
      setRideShareRejectReason('');
      await fetchBookings(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat memproses persetujuan rideshare.';
      setRideShareDecisionError(msg);
      toast.error(msg);
    } finally {
      setSubmittingRideShareId(null);
    }
  }

  async function handleToggleRideshare(item: NormalizedBooking) {
    const nextValue = !item.allowRideshare;
    setSubmittingId(item.id);

    try {
      const authHeaders = getClientAuthHeaders();
      const res = await fetch(`/api/fleet/bookings/${item.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          allowRideshare: nextValue,
          allowRideShare: nextValue,
        }),
      });

      const json: FleetApiResponse<FleetBooking> = await res
        .json()
        .catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          extractApiErrorMessage(json, 'Gagal memperbarui status rideshare.')
        );
      }

      toast.success(
        nextValue
          ? 'Perjalanan dibuka di Bursa Rideshare.'
          : 'Perjalanan ditutup dari Bursa Rideshare.'
      );
      await fetchBookings(true);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Tidak dapat memperbarui pengaturan rideshare.'
      );
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setSubmittingId(cancelTarget.id);

    try {
      const authHeaders = getClientAuthHeaders();
      const res = await fetch(`/api/fleet/bookings/${cancelTarget.id}/cancel`, {
        method: 'PATCH',
        headers: authHeaders,
      });

      const json: FleetApiResponse<FleetBooking> = await res
        .json()
        .catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          extractApiErrorMessage(json, 'Gagal membatalkan pengajuan booking.')
        );
      }

      toast.success(
        `Booking ${cancelTarget.bookingCode} berhasil dibatalkan.`
      );
      setCancelTarget(null);
      if (selectedBookingId === cancelTarget.id) {
        setSelectedBookingId(null);
      }
      await fetchBookings(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal membatalkan pengajuan.'
      );
    } finally {
      setSubmittingId(null);
    }
  }

  function openExtendModal(item: NormalizedBooking) {
    const endMs = item.endTime ? new Date(item.endTime).getTime() : Date.now();
    const baseMs = Math.max(
      Number.isNaN(endMs) ? Date.now() : endMs,
      Date.now()
    );
    const defaultNewEnd = new Date(baseMs + 60 * 60 * 1000);

    setExtendTarget(item);
    setNewEndAtInput(toDatetimeLocalValue(defaultNewEnd));
    setExtendReason('');
    setExtendError(null);
  }

  function applyQuickExtend(minutesToAdd: number) {
    if (!extendTarget) return;
    const endMs = extendTarget.endTime
      ? new Date(extendTarget.endTime).getTime()
      : Date.now();
    const baseMs = Math.max(
      Number.isNaN(endMs) ? Date.now() : endMs,
      Date.now()
    );
    setNewEndAtInput(
      toDatetimeLocalValue(new Date(baseMs + minutesToAdd * 60 * 1000))
    );
    setExtendError(null);
  }

  async function handleConfirmExtend(e: React.FormEvent) {
    e.preventDefault();
    if (!extendTarget) return;

    if (!newEndAtInput) {
      setExtendError('Silakan tentukan estimasi waktu kembali yang baru.');
      return;
    }

    if (!extendReason.trim()) {
      setExtendError('Alasan perpanjangan waktu wajib diisi.');
      return;
    }

    const parsedDate = new Date(newEndAtInput);
    if (Number.isNaN(parsedDate.getTime())) {
      setExtendError('Format tanggal dan jam tidak valid.');
      return;
    }

    if (parsedDate.getTime() <= Date.now()) {
      setExtendError(
        'Waktu perpanjangan harus lebih besar dari waktu saat ini.'
      );
      return;
    }

    if (extendTarget.endTime) {
      const prevEndMs = new Date(extendTarget.endTime).getTime();
      if (!Number.isNaN(prevEndMs) && parsedDate.getTime() <= prevEndMs) {
        setExtendError(
          'Waktu perpanjangan harus lebih lama dari jadwal selesai sebelumnya.'
        );
        return;
      }
    }

    setSubmittingExtend(true);
    setExtendError(null);

    try {
      const authHeaders = getClientAuthHeaders();
      const res = await fetch(`/api/fleet/bookings/${extendTarget.id}/extend`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          newEndAt: parsedDate.toISOString(),
          reason: extendReason.trim(),
          isAdminOverride: false,
        }),
      });

      const json: FleetApiResponse<FleetBooking> = await res
        .json()
        .catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          extractApiErrorMessage(
            json,
            'Gagal memperpanjang waktu. Jadwal kemungkinan bentrok dengan peminjaman berikutnya.'
          )
        );
      }

      toast.success(
        `Durasi peminjaman ${extendTarget.bookingCode} berhasil diperpanjang.`
      );
      setExtendTarget(null);
      await fetchBookings(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Tidak dapat memproses perpanjangan waktu.';
      setExtendError(msg);
      toast.error(msg);
    } finally {
      setSubmittingExtend(false);
    }
  }

  const renderRideShareRow = (
    booking: NormalizedBooking,
    rs: NormalizedRideShare,
    compact = false
  ) => {
    const rsMeta = RIDESHARE_STATUS_META[rs.status];
    const routeSummary = getRideShareRouteSummary(rs, booking.destination);
    const canDecide =
      rs.status === 'PENDING' &&
      RIDESHARE_MANAGEABLE_STATUSES.includes(booking.status);
    const isBusy = submittingRideShareId === rs.id;

    return (
      <div
        key={rs.id}
        className={`flex flex-col gap-2.5 rounded-xl border p-3 transition sm:flex-row sm:items-center sm:justify-between ${
          rs.status === 'PENDING'
            ? 'border-amber-200 bg-amber-50/60'
            : rs.status === 'APPROVED'
              ? 'border-emerald-200 bg-emerald-50/40'
              : rs.status === 'REJECTED'
                ? 'border-rose-200/80 bg-rose-50/30'
                : 'border-slate-200 bg-slate-50/60'
        }`}
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-900">
              {rs.picName}
            </span>
            {rs.department && (
              <span className="rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-slate-200">
                {rs.department}
              </span>
            )}
            <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
              {rs.seats} orang
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${rsMeta.badgeClass}`}
            >
              {rsMeta.label}
            </span>
            {rs.createdAt && (
              <span className="text-[10px] text-slate-400">
                {formatShortDateTime(rs.createdAt)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
            {rs.picPhone ? (
              <div className="inline-flex items-center gap-2">
                <a
                  href={formatTelHref(rs.picPhone)}
                  className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                >
                  <Phone className="h-3 w-3" />
                  {rs.picPhone}
                </a>
                <a
                  href={formatWaUrl(rs.picPhone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-200"
                >
                  <MessageCircle className="h-2.5 w-2.5" />
                  WA
                </a>
              </div>
            ) : (
              <span className="italic text-slate-400">
                Nomor kontak belum tersedia
              </span>
            )}
          </div>

          {routeSummary && (
            <p className="text-[11px] leading-relaxed text-slate-600">
              {routeSummary}
            </p>
          )}

          {rs.status === 'REJECTED' && rs.rejectionReason && (
            <p className="text-[11px] font-medium text-rose-700">
              Alasan ditolak: {rs.rejectionReason}
            </p>
          )}
        </div>

        {canDecide && (
          <div
            className={`flex shrink-0 items-center gap-1.5 ${
              compact ? 'self-end sm:self-center' : ''
            }`}
          >
            <button
              type="button"
              disabled={isBusy}
              onClick={() => openRideShareDecisionModal(booking, rs, 'APPROVE')}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {isBusy ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3 w-3" />
              )}
              Setujui
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => openRideShareDecisionModal(booking, rs, 'REJECT')}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
            >
              <XCircle className="h-3 w-3" />
              Tolak
            </button>
          </div>
        )}
      </div>
    );
  };

  const selectedStatusMeta = selectedBooking
    ? getStatusMeta(selectedBooking.status)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              Booking Saya
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connectionStatus === 'connected'
                    ? 'bg-emerald-500'
                    : 'bg-amber-400 animate-pulse'
                }`}
              />
              {connectionStatus === 'connected' ? 'Live' : 'Menghubungkan'}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-slate-500">
            Pantau status persetujuan Admin GA, detail unit kendaraan, dan
            kelola pengajuan nebeng / rideshare perjalanan Anda.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchBookings(true)}
            disabled={refreshing}
            title="Segarkan daftar booking"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? 'animate-spin text-blue-600' : ''}`}
            />
          </button>

          <Link
            href="/carfleet/peminjam"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Buat Booking Baru
          </Link>
        </div>
      </div>

      {/* Banner Peringatan Overdue (Sinkron dengan Admin GA & Driver) */}
      {overdueBookings.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-semibold text-rose-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>
              {overdueBookings.length} Pemakaian Kendaraan Melewati Jadwal
              (Overdue)
            </span>
          </div>

          <div className="mt-3 space-y-2.5">
            {overdueBookings.map((item) => {
              const meta = getStatusMeta(item.status);
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-rose-200/80 bg-white p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {item.bookingCode}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <span className="text-xs font-bold text-rose-600">
                        {formatOverdueDuration(item.overdueMinutes)}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-800">
                      {item.destination}
                      {item.vehicleName
                        ? ` • ${item.vehicleName}${
                            item.plateNumber ? ` (${item.plateNumber})` : ''
                          }`
                        : ''}
                    </p>
                    <p className="text-xs text-slate-500">
                      Jadwal: {formatDateRange(item.startTime, item.endTime)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => openExtendModal(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-600"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                      Perpanjang Waktu
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedBookingId(item.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Detail
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Banner Pemberitahuan Rideshare (Menunggu & Sudah Bergabung, Descending) */}
      {rideShareNotifications.length > 0 && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-indigo-950">
              <Bell className="h-4 w-4 shrink-0 text-indigo-600" />
              <span>
                Pemberitahuan Rideshare ({rideShareNotifications.length})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {rideShareNotifCounts.pending > 0 && (
                <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-bold text-white">
                  {rideShareNotifCounts.pending} Menunggu Persetujuan
                </span>
              )}
              {rideShareNotifCounts.joined > 0 && (
                <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                  {rideShareNotifCounts.joined} Penebeng Bergabung
                </span>
              )}
              <span className="text-[11px] font-medium text-indigo-700">
                Terbaru di atas
              </span>
            </div>
          </div>

          <div className="mt-3 max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
            {rideShareNotifications.map((notif) => {
              const { booking } = notif;
              if (notif.kind === 'ENTRY') {
                return (
                  <div
                    key={notif.key}
                    className="space-y-2 rounded-xl border border-indigo-200/80 bg-white p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="font-semibold text-slate-800">
                        <span className="font-mono text-indigo-700">
                          {booking.bookingCode}
                        </span>{' '}
                        • {booking.destination}
                        {booking.vehicleName ? ` (${booking.vehicleName})` : ''}
                      </div>
                      <span className="text-slate-500">
                        {formatDateRange(booking.startTime, booking.endTime)}
                      </span>
                    </div>
                    {renderRideShareRow(booking, notif.rideShare, true)}
                  </div>
                );
              }

              return (
                <div
                  key={notif.key}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-200 bg-white p-3 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-mono font-bold text-indigo-700">
                        {booking.bookingCode}
                      </span>
                      <span className="font-semibold text-slate-800">
                        {booking.destination}
                        {booking.vehicleName ? ` (${booking.vehicleName})` : ''}
                      </span>
                      <span className="rounded-full border border-emerald-200 bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        +{notif.joinedSeats} Penebeng Bergabung
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      Ada <strong>{notif.joinedSeats} penumpang</strong> yang
                      melakukan rideshare pada perjalanan ini (
                      {formatDateRange(booking.startTime, booking.endTime)}).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedBookingId(booking.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 self-end rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 sm:self-center"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Lihat Detail
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Pengajuan</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {stats.total}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4">
          <p className="text-xs font-medium text-amber-700">
            Menunggu Persetujuan
          </p>
          <p className="mt-1.5 text-2xl font-bold text-amber-900">
            {stats.pending}
          </p>
        </div>
        <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-4">
          <p className="text-xs font-medium text-blue-700">
            Disetujui / On Trip
          </p>
          <p className="mt-1.5 text-2xl font-bold text-blue-900">
            {stats.active}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4">
          <p className="text-xs font-medium text-emerald-700">Selesai</p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-900">
            {stats.completed}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {FILTER_TABS.map((tab) => {
              const active = activeStatus === tab.key;
              const count = tabCounts[tab.key];
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveStatus(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      active
                        ? 'bg-blue-500 text-white'
                        : 'bg-white text-slate-600'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode, tujuan, plat, atau penebeng..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : errorMessage ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/50 px-6 py-12 text-center">
          <AlertCircle className="h-9 w-9 text-rose-500" />
          <p className="mt-3 text-sm font-semibold text-rose-900">
            Gagal memuat data booking
          </p>
          <p className="mt-1 max-w-md text-xs text-rose-700">{errorMessage}</p>
          <button
            type="button"
            onClick={() => fetchBookings(false)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Coba Lagi
          </button>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <Car className="h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            {bookings.length === 0
              ? 'Belum ada riwayat peminjaman kendaraan'
              : 'Tidak ada booking yang sesuai filter'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {bookings.length === 0
              ? 'Ajukan peminjaman kendaraan dinas melalui tombol Buat Booking Baru.'
              : 'Ubah status filter atau kata kunci pencarian Anda.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBookings.map((item) => {
            const meta = getStatusMeta(item.status);
            const canCancel =
              PENDING_STATUSES.includes(item.status) ||
              APPROVED_STATUSES.includes(item.status);
            const canToggleRideshare =
              PENDING_STATUSES.includes(item.status) ||
              APPROVED_STATUSES.includes(item.status);
            const canExtend = ACTIVE_EXTENDABLE_STATUSES.includes(item.status);

            const remainingSeats = Math.max(
              0,
              item.seatCapacity - item.occupiedSeats
            );

            return (
              <div
                key={item.id}
                className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition ${
                  item.isOverdue
                    ? 'border-rose-300 ring-1 ring-rose-200'
                    : item.pendingRideShareCount > 0 &&
                        RIDESHARE_MANAGEABLE_STATUSES.includes(item.status)
                      ? 'border-indigo-300 ring-1 ring-indigo-100'
                      : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {item.isOverdue && (
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-rose-600 px-5 py-2 text-xs font-semibold text-white">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Waktu peminjaman telah habis (
                        {formatOverdueDuration(item.overdueMinutes)}). Segera
                        kembalikan unit atau ajukan penambahan waktu.
                      </span>
                    </div>
                  </div>
                )}

                <div className="p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                          {item.bookingCode}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        {item.isOverdue && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                            {formatOverdueDuration(item.overdueMinutes)}
                          </span>
                        )}
                        {item.allowRideshare && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                            <Share2 className="h-3 w-3" />
                            Rideshare Aktif
                            {item.seatCapacity > 0
                              ? ` (${remainingSeats} kursi sisa)`
                              : ''}
                          </span>
                        )}
                        {item.pendingRideShareCount > 0 &&
                          RIDESHARE_MANAGEABLE_STATUSES.includes(
                            item.status
                          ) && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                              <UserPlus className="h-3 w-3" />
                              {item.pendingRideShareCount} Nebeng Menunggu
                            </span>
                          )}
                        {item.rideshareJoinedSeats > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />+
                            {item.rideshareJoinedSeats} Penebeng Disetujui
                          </span>
                        )}
                      </div>

                      <div>
                        <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                          <MapPin className="h-4 w-4 shrink-0 text-blue-600" />
                          {item.destination}
                        </h3>
                        <p className="mt-1 text-sm text-slate-600">
                          {item.purpose}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {formatDateRange(item.startTime, item.endTime)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Car className="h-3.5 w-3.5 text-slate-400" />
                          {item.vehicleName ? (
                            <>
                              <strong className="font-medium text-slate-800">
                                {item.vehicleName}
                              </strong>
                              {item.plateNumber ? ` (${item.plateNumber})` : ''}
                            </>
                          ) : (
                            <span className="italic text-amber-700">
                              Menunggu penugasan unit oleh Admin GA
                            </span>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                          {item.driverMode === 'WITH_DRIVER'
                            ? item.driverName
                              ? `Driver: ${item.driverName}`
                              : 'Dengan Driver (menunggu penugasan)'
                            : 'Lepas Kunci (Bawa Sendiri)'}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-slate-400" />
                          {item.seatCapacity > 0
                            ? `${item.occupiedSeats}/${item.seatCapacity} kursi terisi`
                            : `${item.occupiedSeats} penumpang`}{' '}
                          <span className="font-medium text-indigo-700">
                            ({item.basePassengers} utama +{' '}
                            {item.rideshareJoinedSeats} nebeng
                            {item.pendingRideShareSeats > 0
                              ? `, ${item.pendingRideShareSeats} menunggu`
                              : ''}
                            )
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                      {canExtend && (
                        <button
                          type="button"
                          onClick={() => openExtendModal(item)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                            item.isOverdue
                              ? 'bg-amber-500 text-white shadow-sm hover:bg-amber-600'
                              : 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          Perpanjang Waktu
                        </button>
                      )}

                      {canToggleRideshare && (
                        <button
                          type="button"
                          disabled={submittingId === item.id}
                          onClick={() => handleToggleRideshare(item)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition disabled:opacity-60 ${
                            item.allowRideshare
                              ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          {item.allowRideshare
                            ? 'Tutup Rideshare'
                            : 'Buka Rideshare'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setSelectedBookingId(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Detail
                      </button>

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(item)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Batalkan
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Daftar Orang yang Mengajukan Nebeng / Rideshare */}
                  {item.rideShares.length > 0 ? (
                    <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                          <UserPlus className="h-3.5 w-3.5 text-indigo-600" />
                          <span>
                            Daftar Pengajuan Nebeng / Rideshare (
                            {item.rideShares.length})
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500">
                          Terbaru di atas • Nama yang disetujui otomatis masuk
                          ke data driver
                        </span>
                      </div>

                      <div className="space-y-2">
                        {item.rideShares.map((rs) =>
                          renderRideShareRow(item, rs)
                        )}
                      </div>
                    </div>
                  ) : (
                    item.rideshareJoinedSeats > 0 && (
                      <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800">
                        <Users className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          Terdapat{' '}
                          <strong>
                            {item.rideshareJoinedSeats} penumpang
                          </strong>{' '}
                          yang melakukan rideshare pada perjalanan ini.
                        </span>
                      </div>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Detail Peminjaman */}
      {selectedBooking && selectedStatusMeta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-600">
                  {selectedBooking.bookingCode}
                </p>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                  Detail Peminjaman Kendaraan
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBookingId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedBooking.isOverdue && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>
                    Melewati batas waktu kembali (
                    {formatOverdueDuration(selectedBooking.overdueMinutes)}).
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedBooking;
                    setSelectedBookingId(null);
                    openExtendModal(target);
                  }}
                  className="shrink-0 rounded-lg bg-amber-500 px-2.5 py-1.5 font-semibold text-white hover:bg-amber-600"
                >
                  Perpanjang
                </button>
              </div>
            )}

            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status</span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${selectedStatusMeta.badgeClass}`}
                  >
                    {selectedStatusMeta.label}
                  </span>
                  {selectedBooking.isOverdue && (
                    <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">
                      {formatOverdueDuration(selectedBooking.overdueMinutes)}
                    </span>
                  )}
                </div>
              </div>
              {selectedBooking.pickupLocation !== '-' && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Titik Jemput</span>
                  <span className="text-right font-medium text-slate-900">
                    {selectedBooking.pickupLocation}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Tujuan</span>
                <span className="text-right font-medium text-slate-900">
                  {selectedBooking.destination}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Jadwal</span>
                <span className="text-right font-medium text-slate-900">
                  {formatDateRange(
                    selectedBooking.startTime,
                    selectedBooking.endTime
                  )}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Kendaraan</span>
                <span className="text-right font-medium text-slate-900">
                  {selectedBooking.vehicleName
                    ? `${selectedBooking.vehicleName}${
                        selectedBooking.plateNumber
                          ? ` (${selectedBooking.plateNumber})`
                          : ''
                      }`
                    : 'Menunggu penugasan Admin GA'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Driver</span>
                <span className="text-right font-medium text-slate-900">
                  {selectedBooking.driverMode === 'WITH_DRIVER'
                    ? selectedBooking.driverName
                      ? `${selectedBooking.driverName}${
                          selectedBooking.driverPhone
                            ? ` (${selectedBooking.driverPhone})`
                            : ''
                        }`
                      : 'Menunggu penugasan'
                    : 'Lepas Kunci'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Penumpang</span>
                <span className="text-right font-medium text-slate-900">
                  {selectedBooking.occupiedSeats}
                  {selectedBooking.seatCapacity > 0
                    ? `/${selectedBooking.seatCapacity}`
                    : ''}{' '}
                  org ({selectedBooking.basePassengers} utama +{' '}
                  {selectedBooking.rideshareJoinedSeats} nebeng
                  {selectedBooking.pendingRideShareSeats > 0
                    ? `, ${selectedBooking.pendingRideShareSeats} menunggu`
                    : ''}
                  )
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-medium text-slate-500">Keperluan</p>
                <p className="mt-1 text-slate-800">{selectedBooking.purpose}</p>
              </div>
              {selectedBooking.gaNotes && (
                <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-blue-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Catatan / Keterangan
                  </p>
                  <p className="mt-1 text-xs text-blue-900">
                    {selectedBooking.gaNotes}
                  </p>
                </div>
              )}
              {selectedBooking.rejectionReason && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                  <p className="text-xs font-semibold text-rose-800">
                    Alasan Penolakan
                  </p>
                  <p className="mt-1 text-xs text-rose-900">
                    {selectedBooking.rejectionReason}
                  </p>
                </div>
              )}

              {/* Daftar Pengajuan Nebeng / Rideshare di Modal Detail */}
              {selectedBooking.rideShares.length > 0 && (
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <UserPlus className="h-3.5 w-3.5 text-indigo-600" />
                      Pengajuan Nebeng / Rideshare (
                      {selectedBooking.rideShares.length})
                    </p>
                    <span className="text-[11px] text-slate-500">
                      {selectedBooking.rideshareJoinedSeats} disetujui
                      {selectedBooking.pendingRideShareSeats > 0
                        ? ` • ${selectedBooking.pendingRideShareSeats} menunggu`
                        : ''}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {selectedBooking.rideShares.map((rs) =>
                      renderRideShareRow(selectedBooking, rs, true)
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              {ACTIVE_EXTENDABLE_STATUSES.includes(selectedBooking.status) && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedBooking;
                    setSelectedBookingId(null);
                    openExtendModal(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Perpanjang Waktu
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedBookingId(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Approval / Reject Rideshare */}
      {rideShareDecision && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p
                  className={`font-mono text-xs font-semibold ${
                    rideShareDecision.action === 'APPROVE'
                      ? 'text-emerald-600'
                      : 'text-rose-600'
                  }`}
                >
                  {rideShareDecision.booking.bookingCode} •{' '}
                  {rideShareDecision.action === 'APPROVE'
                    ? 'APPROVAL RIDESHARE'
                    : 'PENOLAKAN RIDESHARE'}
                </p>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                  {rideShareDecision.action === 'APPROVE'
                    ? 'Setujui Pengajuan Nebeng?'
                    : 'Tolak Pengajuan Nebeng?'}
                </h3>
              </div>
              <button
                type="button"
                disabled={
                  submittingRideShareId === rideShareDecision.rideShare.id
                }
                onClick={() => {
                  setRideShareDecision(null);
                  setRideShareRejectReason('');
                  setRideShareDecisionError(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleConfirmRideShareDecision}
              className="mt-4 space-y-4 text-xs"
            >
              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">
                    {rideShareDecision.rideShare.picName}
                  </span>
                  <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">
                    {rideShareDecision.rideShare.seats} orang ikut
                  </span>
                </div>
                {rideShareDecision.rideShare.department && (
                  <p className="text-slate-600">
                    Unit/Divisi: {rideShareDecision.rideShare.department}
                  </p>
                )}
                <p className="text-slate-600">
                  Kontak:{' '}
                  <strong className="font-mono text-slate-800">
                    {rideShareDecision.rideShare.picPhone || '-'}
                  </strong>
                </p>
                <p className="text-slate-600">
                  Tujuan Utama: {rideShareDecision.booking.destination}
                </p>
                {rideShareDecision.rideShare.pickupLocation && (
                  <p className="text-slate-600">
                    Titik Jemput: {rideShareDecision.rideShare.pickupLocation}
                  </p>
                )}
                {rideShareDecision.rideShare.dropOff && (
                  <p className="text-slate-600">
                    Titik Turun: {rideShareDecision.rideShare.dropOff}
                  </p>
                )}
                {rideShareDecision.rideShare.note && (
                  <p className="text-slate-600">
                    Catatan: {rideShareDecision.rideShare.note}
                  </p>
                )}
              </div>

              {rideShareDecision.action === 'APPROVE' ? (
                <div className="space-y-2">
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-emerald-900">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <p className="leading-relaxed">
                      {rideShareDecision.booking.driverMode === 'WITH_DRIVER'
                        ? 'Setelah disetujui, nama peserta, jumlah penumpang, dan nomor kontak akan otomatis masuk ke daftar penumpang pada halaman Driver.'
                        : 'Setelah disetujui, nama peserta, jumlah penumpang, dan nomor kontak akan otomatis tercatat pada perjalanan Kendarai Sendiri Anda di halaman Driver.'}
                    </p>
                  </div>

                  {rideShareDecision.booking.seatCapacity > 0 &&
                    rideShareDecision.booking.occupiedSeats >=
                      rideShareDecision.booking.seatCapacity && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        <p className="leading-relaxed">
                          Perhatian: jumlah kursi tercatat saat ini{' '}
                          <strong>
                            {rideShareDecision.booking.occupiedSeats}/
                            {rideShareDecision.booking.seatCapacity}
                          </strong>
                          . Pastikan kapasitas kendaraan mencukupi sebelum
                          menyetujui.
                        </p>
                      </div>
                    )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Alasan Penolakan (Opsional)
                  </label>
                  <textarea
                    rows={3}
                    value={rideShareRejectReason}
                    onChange={(e) => {
                      setRideShareRejectReason(e.target.value);
                      setRideShareDecisionError(null);
                    }}
                    placeholder="Contoh: Kapasitas kendaraan sudah penuh / rute tidak searah..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                </div>
              )}

              {rideShareDecisionError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 font-medium text-rose-700">
                  {rideShareDecisionError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={
                    submittingRideShareId === rideShareDecision.rideShare.id
                  }
                  onClick={() => {
                    setRideShareDecision(null);
                    setRideShareRejectReason('');
                    setRideShareDecisionError(null);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    submittingRideShareId === rideShareDecision.rideShare.id
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-60 ${
                    rideShareDecision.action === 'APPROVE'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {submittingRideShareId === rideShareDecision.rideShare.id && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {rideShareDecision.action === 'APPROVE'
                    ? 'Ya, Setujui & Kirim ke Driver'
                    : 'Ya, Tolak Pengajuan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Perpanjang Waktu Peminjaman */}
      {extendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="font-mono text-xs font-semibold text-amber-600">
                  {extendTarget.bookingCode}
                </p>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                  Perpanjang Waktu Peminjaman
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {extendTarget.destination}
                  {extendTarget.vehicleName
                    ? ` • ${extendTarget.vehicleName}${
                        extendTarget.plateNumber
                          ? ` (${extendTarget.plateNumber})`
                          : ''
                      }`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExtendTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmExtend} className="mt-4 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <p className="text-slate-500">Jadwal Peminjaman Saat Ini:</p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {formatDateRange(
                    extendTarget.startTime,
                    extendTarget.endTime
                  )}
                </p>
                {extendTarget.isOverdue && (
                  <p className="mt-1 font-semibold text-rose-600">
                    Status: {formatOverdueDuration(extendTarget.overdueMinutes)}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tambah Durasi Cepat
                </label>
                <div className="mt-1.5 grid grid-cols-4 gap-2">
                  {[
                    { label: '+30 Menit', mins: 30 },
                    { label: '+1 Jam', mins: 60 },
                    { label: '+2 Jam', mins: 120 },
                    { label: '+3 Jam', mins: 180 },
                  ].map((opt) => (
                    <button
                      key={opt.mins}
                      type="button"
                      onClick={() => applyQuickExtend(opt.mins)}
                      className="rounded-lg border border-blue-200 bg-blue-50/70 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Estimasi Waktu Kembali Baru
                </label>
                <input
                  type="datetime-local"
                  value={newEndAtInput}
                  onChange={(e) => {
                    setNewEndAtInput(e.target.value);
                    setExtendError(null);
                  }}
                  required
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Alasan Penambahan Waktu
                </label>
                <textarea
                  rows={3}
                  value={extendReason}
                  onChange={(e) => {
                    setExtendReason(e.target.value);
                    setExtendError(null);
                  }}
                  placeholder="Contoh: Pertemuan dengan klien masih berlangsung / kondisi lalu lintas padat..."
                  required
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {extendError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                  {extendError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={submittingExtend}
                  onClick={() => setExtendTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingExtend}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
                >
                  {submittingExtend && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {submittingExtend ? 'Menyimpan...' : 'Simpan Perpanjangan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Pembatalan */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Batalkan Pengajuan {cancelTarget.bookingCode}?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Jadwal kendaraan ke{' '}
              <strong className="text-slate-900">
                {cancelTarget.destination}
              </strong>{' '}
              akan dibatalkan dan unit akan dilepas kembali untuk karyawan lain.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={submittingId === cancelTarget.id}
                onClick={handleConfirmCancel}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {submittingId === cancelTarget.id
                  ? 'Membatalkan...'
                  : 'Ya, Batalkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}