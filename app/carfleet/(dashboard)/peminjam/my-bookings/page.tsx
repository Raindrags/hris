'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  MapPin,
  Plus,
  PlusCircle,
  RefreshCw,
  Search,
  Share2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { FleetApiResponse, FleetBooking } from '@/app/carfleet/types/fleet';
import { useFleetEvent, useFleetRealtime } from '@/app/carfleet/components/carfleet/FleetRealtimeProvider';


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

interface NormalizedBooking {
  id: string;
  bookingCode: string;
  status: string;
  destination: string;
  purpose: string;
  pickupLocation: string;
  startTime: string | null;
  endTime: string | null;
  vehicleId: string | null;
  vehicleName: string | null;
  plateNumber: string | null;
  seatCapacity: number;
  occupiedSeats: number;
  allowRideshare: boolean;
  driverMode: 'WITH_DRIVER' | 'SELF_DRIVE';
  driverName: string | null;
  driverPhone: string | null;
  gaNotes: string | null;
  rejectionReason: string | null;
  isOverdue: boolean;
  overdueMinutes: number;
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

const FALLBACK_STATUS_META: StatusMeta = {
  label: 'Status Tidak Dikenal',
  badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
};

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

  const vehicle = rec.vehicle as Record<string, any> | null | undefined;
  const driver = rec.driver as Record<string, any> | null | undefined;

  const vehicleId: string | null = rec.vehicleId || vehicle?.id || null;
  const vehicleName: string | null = rec.vehicleName || vehicle?.name || null;
  const plateNumber: string | null =
    rec.plateNumber || vehicle?.plateNumber || null;

  const seatCapacity = Number(rec.seatCapacity ?? vehicle?.capacity ?? 0);
  const basePassengers = Number(rec.passengerCount ?? rec.passengers ?? 1);
  const occupiedSeats =
    rec.rideshareJoinedCount !== undefined
      ? Number(rec.passengerCount ?? 0) + Number(rec.rideshareJoinedCount ?? 0)
      : basePassengers;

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
    vehicleId,
    vehicleName,
    plateNumber,
    seatCapacity,
    occupiedSeats,
    allowRideshare,
    driverMode,
    driverName,
    driverPhone,
    gaNotes: noteText,
    rejectionReason: rec.rejectionReason ? String(rec.rejectionReason) : null,
    isOverdue,
    overdueMinutes,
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
        const msg =
          !Array.isArray(json) && (json.message || json.error)
            ? json.message || json.error
            : 'Gagal memuat daftar peminjaman kendaraan.';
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

  // Real-time update saat rekan kerja bergabung/membatalkan tumpangan rideshare pada booking user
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

  const bookings = useMemo(
    () => rawBookings.map((item) => normalizeBooking(item, nowMs)),
    [rawBookings, nowMs]
  );

  // Tutup modal aksi jika status booking berubah secara real-time dan tidak lagi memenuhi syarat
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
  }, [bookings, cancelTarget, extendTarget]);

  const overdueBookings = useMemo(
    () => bookings.filter((b) => b.isOverdue),
    [bookings]
  );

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
        (item.plateNumber ?? '').toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [bookings, activeStatus, searchQuery]);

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
          json.message || json.error || 'Gagal memperbarui status rideshare.'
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
          json.message || json.error || 'Gagal membatalkan pengajuan booking.'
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
          json.message ||
            json.error ||
            'Gagal memperpanjang waktu. Jadwal kemungkinan bentrok dengan peminjaman berikutnya.'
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
            pengaturan rideshare perjalanan Anda.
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
              placeholder="Cari kode, tujuan, atau plat..."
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

                <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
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
                          : `${item.occupiedSeats} penumpang`}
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
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Detail Peminjaman */}
      {selectedBooking && selectedStatusMeta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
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