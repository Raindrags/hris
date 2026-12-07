'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Calendar,
  Car,
  CheckCircle2,
  Eye,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Share2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { BookingStatus, FleetApiResponse, FleetBooking } from '@/app/carfleet/types/fleet';


const STATUS_META: Record<
  BookingStatus,
  { label: string; badgeClass: string }
> = {
  PENDING: {
    label: 'Menunggu GA',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  APPROVED: {
    label: 'Disetujui',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  ONGOING: {
    label: 'Sedang Berjalan',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  COMPLETED: {
    label: 'Selesai',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  REJECTED: {
    label: 'Ditolak',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  CANCELLED: {
    label: 'Dibatalkan',
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-200',
  },
};

const FILTER_TABS: { key: 'ALL' | BookingStatus; label: string }[] = [
  { key: 'ALL', label: 'Semua' },
  { key: 'PENDING', label: 'Menunggu GA' },
  { key: 'APPROVED', label: 'Disetujui' },
  { key: 'ONGOING', label: 'Berjalan' },
  { key: 'COMPLETED', label: 'Selesai' },
  { key: 'CANCELLED', label: 'Dibatalkan' },
];

function formatDateRange(startIso: string, endIso: string) {
  const start = new Date(startIso);
  const end = new Date(endIso);

  const datePart = start.toLocaleDateString('id-ID', {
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

  return `${datePart} • ${startClock} - ${endClock} WIB`;
}

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState<FleetBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [activeStatus, setActiveStatus] = useState<'ALL' | BookingStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<FleetBooking | null>(
    null
  );
  const [cancelTarget, setCancelTarget] = useState<FleetBooking | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/fleet/bookings?mine=true', {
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
      setBookings(items);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat menghubungi server.';
      setErrorMessage(msg);
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const stats = useMemo(() => {
    return {
      total: bookings.length,
      pending: bookings.filter((b) => b.status === 'PENDING').length,
      active: bookings.filter(
        (b) => b.status === 'APPROVED' || b.status === 'ONGOING'
      ).length,
      completed: bookings.filter((b) => b.status === 'COMPLETED').length,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return bookings.filter((item) => {
      const matchStatus =
        activeStatus === 'ALL' ? true : item.status === activeStatus;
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

  async function handleToggleRideshare(item: FleetBooking) {
    const nextValue = !item.allowRideshare;
    setSubmittingId(item.id);

    try {
      const res = await fetch(`/api/fleet/bookings/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ allowRideshare: nextValue }),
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
      await fetchBookings();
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
      const res = await fetch(`/api/fleet/bookings/${cancelTarget.id}/cancel`, {
        method: 'PATCH',
      });

      const json: FleetApiResponse<FleetBooking> = await res
        .json()
        .catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          json.message || json.error || 'Gagal membatalkan pengajuan booking.'
        );
      }

      toast.success(`Booking ${cancelTarget.bookingCode} berhasil dibatalkan.`);
      setCancelTarget(null);
      if (selectedBooking?.id === cancelTarget.id) {
        setSelectedBooking(null);
      }
      await fetchBookings();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal membatalkan pengajuan.'
      );
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Booking Saya</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Pantau status persetujuan Admin GA, detail unit kendaraan, dan
            pengaturan rideshare perjalanan Anda.
          </p>
        </div>

        <Link
          href="/fleet/peminjam"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Buat Booking Baru
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Pengajuan</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {stats.total}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4">
          <p className="text-xs font-medium text-amber-700">Menunggu GA</p>
          <p className="mt-1.5 text-2xl font-bold text-amber-900">
            {stats.pending}
          </p>
        </div>
        <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-4">
          <p className="text-xs font-medium text-blue-700">
            Disetujui / Berjalan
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
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveStatus(tab.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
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
            onClick={fetchBookings}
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
            const meta = STATUS_META[item.status];
            const canCancel =
              item.status === 'PENDING' || item.status === 'APPROVED';
            const canToggleRideshare =
              item.status === 'PENDING' || item.status === 'APPROVED';
            const remainingSeats = Math.max(
              0,
              item.seatCapacity -
                item.passengerCount -
                item.rideshareJoinedCount
            );

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
              >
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
                      {item.allowRideshare && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                          <Share2 className="h-3 w-3" />
                          Rideshare Aktif ({remainingSeats} kursi sisa)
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
                            </strong>{' '}
                            ({item.plateNumber})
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
                        {item.passengerCount + item.rideshareJoinedCount}/
                        {item.seatCapacity} kursi terisi
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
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
                      onClick={() => setSelectedBooking(item)}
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

      {selectedBooking && (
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
                onClick={() => setSelectedBooking(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status</span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    STATUS_META[selectedBooking.status].badgeClass
                  }`}
                >
                  {STATUS_META[selectedBooking.status].label}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Titik Jemput</span>
                <span className="text-right font-medium text-slate-900">
                  {selectedBooking.pickupLocation}
                </span>
              </div>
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
                    ? `${selectedBooking.vehicleName} (${selectedBooking.plateNumber})`
                    : 'Menunggu penugasan Admin GA'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Driver</span>
                <span className="text-right font-medium text-slate-900">
                  {selectedBooking.driverMode === 'WITH_DRIVER'
                    ? selectedBooking.driverName
                      ? `${selectedBooking.driverName} (${selectedBooking.driverPhone ?? '-'})`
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
                    Catatan Admin GA
                  </p>
                  <p className="mt-1 text-xs text-blue-900">
                    {selectedBooking.gaNotes}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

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