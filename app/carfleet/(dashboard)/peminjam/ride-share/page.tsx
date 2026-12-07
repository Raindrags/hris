'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  FleetApiResponse,
  JoinRidesharePayload,
  RideshareTrip,
} from '@/app/carfleet/types/fleet';

function getOccupiedSeats(trip: RideshareTrip) {
  const joinedSeats = trip.passengers.reduce((sum, p) => sum + p.seats, 0);
  return trip.hostSeatsUsed + joinedSeats;
}

function getAvailableSeats(trip: RideshareTrip) {
  return Math.max(0, trip.totalSeats - getOccupiedSeats(trip));
}

function formatSchedule(startIso: string, endIso: string) {
  const start = new Date(startIso);
  const end = new Date(endIso);

  const dateText = start.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const startTime = start.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const endTime = end.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return { dateText, timeRange: `${startTime} - ${endTime} WIB` };
}

export default function RideshareBoardPage() {
  const [trips, setTrips] = useState<RideshareTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'BOARD' | 'MY_RIDES'>('BOARD');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(true);

  const [joinTarget, setJoinTarget] = useState<RideshareTrip | null>(null);
  const [requestedSeats, setRequestedSeats] = useState(1);
  const [pickupNote, setPickupNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [leavingId, setLeavingId] = useState<string | null>(null);

  const fetchTrips = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/fleet/rideshare', {
        cache: 'no-store',
      });
      const json: RideshareTrip[] | FleetApiResponse<RideshareTrip[]> =
        await res.json().catch(() => ({}));

      if (!res.ok) {
        const msg =
          !Array.isArray(json) && (json.message || json.error)
            ? json.message || json.error
            : 'Gagal memuat daftar perjalanan rideshare.';
        throw new Error(msg);
      }

      const items = Array.isArray(json)
        ? json
        : Array.isArray(json.data)
          ? json.data
          : [];
      setTrips(items);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat menghubungi server.';
      setErrorMessage(msg);
      setTrips([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTrips();
  }, [fetchTrips]);

  const myJoinedCount = useMemo(
    () => trips.filter((t) => t.joinedByMe).length,
    [trips]
  );

  const filteredTrips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return trips.filter((trip) => {
      if (viewMode === 'MY_RIDES' && !trip.joinedByMe) return false;
      if (
        viewMode === 'BOARD' &&
        onlyAvailable &&
        getAvailableSeats(trip) === 0 &&
        !trip.joinedByMe
      ) {
        return false;
      }

      if (!q) return true;
      return (
        trip.destination.toLowerCase().includes(q) ||
        trip.origin.toLowerCase().includes(q) ||
        trip.hostName.toLowerCase().includes(q) ||
        trip.hostDepartment.toLowerCase().includes(q) ||
        trip.vehicleName.toLowerCase().includes(q) ||
        trip.bookingCode.toLowerCase().includes(q)
      );
    });
  }, [trips, viewMode, onlyAvailable, searchQuery]);

  function openJoinModal(trip: RideshareTrip) {
    setJoinTarget(trip);
    setRequestedSeats(1);
    setPickupNote('');
  }

  async function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!joinTarget) return;

    const available = getAvailableSeats(joinTarget);
    if (requestedSeats < 1 || requestedSeats > available) {
      toast.error(`Kursi tersisa hanya ${available}.`);
      return;
    }

    const payload: JoinRidesharePayload = {
      seats: requestedSeats,
      pickupNote: pickupNote.trim() || undefined,
    };

    setSubmitting(true);
    try {
      const res = await fetch(`/api/fleet/rideshare/${joinTarget.id}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json: FleetApiResponse<RideshareTrip> = await res
        .json()
        .catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          json.message || json.error || 'Gagal mengajukan tumpangan rideshare.'
        );
      }

      toast.success(
        `Berhasil bergabung rideshare ke ${joinTarget.destination}.`
      );
      setJoinTarget(null);
      await fetchTrips();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Tidak dapat memproses permintaan rideshare.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLeaveTrip(trip: RideshareTrip) {
    setLeavingId(trip.id);

    try {
      const res = await fetch(`/api/fleet/rideshare/${trip.id}/join`, {
        method: 'DELETE',
      });

      const json: FleetApiResponse<unknown> = await res
        .json()
        .catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          json.message || json.error || 'Gagal membatalkan tumpangan.'
        );
      }

      toast.success(`Tumpangan pada ${trip.bookingCode} dibatalkan.`);
      await fetchTrips();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal membatalkan tumpangan.'
      );
    } finally {
      setLeavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-50 via-white to-indigo-50/70 p-5 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
              <Sparkles className="h-3.5 w-3.5" />
              Berbagi Armada Dinas
            </div>
            <h2 className="mt-2 text-lg font-semibold text-slate-900">
              Bursa Rideshare
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Temukan perjalanan dinas rekan kerja yang searah untuk menghemat
              ketersediaan armada tanpa perlu membuat booking baru.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setViewMode('BOARD')}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                viewMode === 'BOARD'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bursa Tersedia ({trips.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('MY_RIDES')}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                viewMode === 'MY_RIDES'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tumpangan Saya ({myJoinedCount})
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari tujuan, lokasi jemput, host, atau mobil..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        {viewMode === 'BOARD' && (
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            Hanya tampilkan kursi tersedia
          </label>
        )}
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-60 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : errorMessage ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/50 px-6 py-12 text-center">
          <AlertCircle className="h-9 w-9 text-rose-500" />
          <p className="mt-3 text-sm font-semibold text-rose-900">
            Gagal memuat Bursa Rideshare
          </p>
          <p className="mt-1 max-w-md text-xs text-rose-700">{errorMessage}</p>
          <button
            type="button"
            onClick={fetchTrips}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Coba Lagi
          </button>
        </div>
      ) : filteredTrips.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <Users className="h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            {viewMode === 'MY_RIDES'
              ? 'Anda belum bergabung pada perjalanan rideshare mana pun'
              : trips.length === 0
                ? 'Belum ada perjalanan rideshare yang dibuka saat ini'
                : 'Tidak ada perjalanan rideshare yang cocok'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {viewMode === 'MY_RIDES'
              ? 'Pilih tab Bursa Tersedia untuk mencari perjalanan dinas yang searah.'
              : 'Coba ubah kata kunci pencarian atau matikan filter kursi tersedia.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredTrips.map((trip) => {
            const occupied = getOccupiedSeats(trip);
            const available = getAvailableSeats(trip);
            const fillPercent =
              trip.totalSeats > 0
                ? Math.min(100, Math.round((occupied / trip.totalSeats) * 100))
                : 100;
            const { dateText, timeRange } = formatSchedule(
              trip.departureTime,
              trip.returnTime
            );

            return (
              <div
                key={trip.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                        {trip.bookingCode}
                      </span>
                      <p className="mt-1.5 text-xs text-slate-500">
                        Host:{' '}
                        <strong className="font-semibold text-slate-800">
                          {trip.hostName}
                        </strong>{' '}
                        • {trip.hostDepartment}
                      </p>
                    </div>

                    {trip.joinedByMe ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Tergabung ({trip.mySeats} kursi)
                      </span>
                    ) : available > 0 ? (
                      <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                        {available} kursi tersedia
                      </span>
                    ) : (
                      <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
                        Kursi Penuh
                      </span>
                    )}
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{trip.origin}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {trip.destination}
                    </p>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span className="font-medium text-slate-800">
                        {dateText}
                      </span>
                      <span className="text-slate-300">|</span>
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      <span>{timeRange}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Car className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        <strong className="font-medium text-slate-800">
                          {trip.vehicleName}
                        </strong>{' '}
                        ({trip.plateNumber})
                        {trip.driverName
                          ? ` • Driver: ${trip.driverName}`
                          : ' • Lepas Kunci'}
                      </span>
                    </div>
                  </div>

                  {trip.notes && (
                    <p className="text-xs leading-relaxed text-slate-500">
                      &ldquo;{trip.notes}&rdquo;
                    </p>
                  )}

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Kapasitas Kursi</span>
                      <span className="font-medium text-slate-700">
                        {occupied} / {trip.totalSeats} terisi
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${
                          available === 0 ? 'bg-slate-400' : 'bg-blue-600'
                        }`}
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="text-xs text-slate-500">
                    {trip.passengers.length > 0 ? (
                      <span>
                        Penumpang:{' '}
                        <strong className="font-medium text-slate-700">
                          {trip.passengers.map((p) => p.name).join(', ')}
                        </strong>
                      </span>
                    ) : (
                      <span>Belum ada penumpang lain</span>
                    )}
                  </div>

                  {trip.joinedByMe ? (
                    <button
                      type="button"
                      disabled={leavingId === trip.id}
                      onClick={() => handleLeaveTrip(trip)}
                      className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                    >
                      {leavingId === trip.id
                        ? 'Membatalkan...'
                        : 'Batalkan Tumpangan'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={available === 0}
                      onClick={() => openJoinModal(trip)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      {available > 0 ? 'Ajukan Menumpang' : 'Penuh'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {joinTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-600">
                  {joinTarget.bookingCode}
                </p>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                  Ajukan Menumpang Rideshare
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setJoinTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleJoinSubmit} className="mt-4 space-y-4">
              <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                <p className="font-semibold text-slate-900">
                  {joinTarget.destination}
                </p>
                <p className="mt-1">
                  Host: {joinTarget.hostName} • {joinTarget.vehicleName} (
                  {joinTarget.plateNumber})
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Jumlah Kursi yang Dibutuhkan
                </label>
                <select
                  value={requestedSeats}
                  onChange={(e) => setRequestedSeats(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  {Array.from(
                    { length: getAvailableSeats(joinTarget) },
                    (_, idx) => idx + 1
                  ).map((num) => (
                    <option key={num} value={num}>
                      {num} kursi
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Catatan Titik Jemput / Turun (Opsional)
                </label>
                <textarea
                  rows={3}
                  value={pickupNote}
                  onChange={(e) => setPickupNote(e.target.value)}
                  placeholder="Contoh: Ikut berangkat saja, turun di exit tol terdekat."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setJoinTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting ? 'Mengirim...' : 'Konfirmasi Menumpang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}