'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bus,
  CalendarClock,
  Car,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ClockAlert,
  Fuel,
  Gauge,
  History,
  KeyRound,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Play,
  RefreshCw,
  Repeat,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type {
  BookingActivityLog,
  BookingExtension,
  BookingLogsResponse,
  BookingStatus,
  DriverBooking,
  DriverRoutineSchedule,
  DriverTasksResponse,
} from '@/app/carfleet/types/driver';

type DriverTab = 'active' | 'shuttle' | 'history';

interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

const DAY_MAP: Record<number, string> = {
  1: 'Sen',
  2: 'Sel',
  3: 'Rab',
  4: 'Kam',
  5: 'Jum',
  6: 'Sab',
  7: 'Min',
};

const STATUS_BADGE_MAP: Record<BookingStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  APPROVED: 'bg-sky-100 text-sky-800 border-sky-200',
  CONFIRMED: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  KEY_HANDED_OVER: 'bg-purple-100 text-purple-800 border-purple-200',
  ON_TRIP: 'bg-blue-600 text-white border-blue-700',
  COMPLETED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  REJECTED: 'bg-rose-100 text-rose-800 border-rose-200',
  CANCELLED: 'bg-slate-200 text-slate-700 border-slate-300',
};

function formatDateTime(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatTimeOnly(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function formatKm(num?: number | null): string {
  if (num === null || num === undefined) return '-';
  return `${Number(num).toLocaleString('id-ID')} km`;
}

function formatRupiah(num?: number | null): string {
  return `Rp ${(Number(num) || 0).toLocaleString('id-ID')}`;
}

function formatFuelBarDiff(diff?: number | null): string {
  if (diff === null || diff === undefined) return '-';
  if (diff > 0) return `+${diff} bar`;
  if (diff < 0) return `${diff} bar`;
  return '0 bar (Tetap)';
}

function toLocalDateTimeInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function getOverdueMinutes(booking: DriverBooking, nowMs: number): number {
  if (!['ON_TRIP', 'KEY_HANDED_OVER'].includes(booking.status)) return 0;
  const diff = nowMs - new Date(booking.endAt).getTime();
  return diff > 0 ? Math.floor(diff / 60000) : 0;
}

function sanitizePhoneToWa(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

export default function DriverPortalPage() {
  const [data, setData] = useState<DriverTasksResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DriverTab>('active');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Modal: Mulai Perjalanan
  const [startTarget, setStartTarget] = useState<DriverBooking | null>(null);
  const [startKmInput, setStartKmInput] = useState<string>('');
  const [startNoteInput, setStartNoteInput] = useState<string>('');
  const [submittingStart, setSubmittingStart] = useState(false);

  // Modal: Pengembalian Unit
  const [returnTarget, setReturnTarget] = useState<DriverBooking | null>(null);
  const [endKmInput, setEndKmInput] = useState<string>('');
  const [fuelBarDiffInput, setFuelBarDiffInput] = useState<string>('0');
  const [fuelCostInput, setFuelCostInput] = useState<string>('0');
  const [remainingEtollInput, setRemainingEtollInput] = useState<string>('0');
  const [etollCostInput, setEtollCostInput] = useState<string>('0');
  const [returnConditionInput, setReturnConditionInput] = useState<string>('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  // Modal: Perpanjang Durasi
  const [extendTarget, setExtendTarget] = useState<DriverBooking | null>(null);
  const [newEndAtInput, setNewEndAtInput] = useState<string>('');
  const [extendReasonInput, setExtendReasonInput] = useState<string>('');
  const [submittingExtend, setSubmittingExtend] = useState(false);

  // Drawer: Timeline Log
  const [drawerBooking, setDrawerBooking] = useState<DriverBooking | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerLogs, setDrawerLogs] = useState<BookingActivityLog[]>([]);
  const [drawerExtensions, setDrawerExtensions] = useState<BookingExtension[]>([]);

  const pushToast = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const fetchDriverTasks = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/driver/tasks', { cache: 'no-store' });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json?.message || 'Gagal memuat data tugas driver.');
      }

      // Mendukung format response langsung atau terbungkus { data: ... }
      const payload: DriverTasksResponse = json?.data ?? json;
      setData({
        driver: payload.driver,
        bookings: Array.isArray(payload.bookings) ? payload.bookings : [],
        routineSchedules: Array.isArray(payload.routineSchedules)
          ? payload.routineSchedules
          : [],
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan jaringan.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDriverTasks();
  }, [fetchDriverTasks]);

  // Update clock tiap 60 detik untuk perhitungan overdue real-time
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const bookings = useMemo(() => data?.bookings ?? [], [data]);
  const routines = useMemo(() => data?.routineSchedules ?? [], [data]);

  const activeBookings = useMemo(
    () =>
      bookings
        .filter((b) =>
          ['ON_TRIP', 'KEY_HANDED_OVER', 'CONFIRMED', 'APPROVED'].includes(b.status)
        )
        .sort((a, b) => {
          const priority: Record<string, number> = {
            ON_TRIP: 1,
            KEY_HANDED_OVER: 2,
            CONFIRMED: 3,
            APPROVED: 4,
          };
          return (
            (priority[a.status] ?? 9) - (priority[b.status] ?? 9) ||
            new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
          );
        }),
    [bookings]
  );

  const historyBookings = useMemo(
    () =>
      bookings
        .filter((b) => ['COMPLETED', 'CANCELLED', 'REJECTED'].includes(b.status))
        .sort(
          (a, b) =>
            new Date(b.actualReturnAt || b.endAt).getTime() -
            new Date(a.actualReturnAt || a.endAt).getTime()
        ),
    [bookings]
  );

  const stats = useMemo(() => {
    const onTrip = bookings.filter((b) => b.status === 'ON_TRIP').length;
    const keyHanded = bookings.filter((b) => b.status === 'KEY_HANDED_OVER').length;
    const scheduled = bookings.filter((b) =>
      ['APPROVED', 'CONFIRMED'].includes(b.status)
    ).length;
    const completed = bookings.filter((b) => b.status === 'COMPLETED').length;
    const overdue = bookings.filter((b) => getOverdueMinutes(b, nowMs) > 0).length;
    return { onTrip, keyHanded, scheduled, completed, overdue };
  }, [bookings, nowMs]);

  // --- Handlers Modal Mulai Perjalanan ---
  const openStartModal = (b: DriverBooking) => {
    setStartTarget(b);
    const defaultStartKm = b.startKm ?? b.vehicle?.currentKm ?? 0;
    setStartKmInput(String(defaultStartKm));
    setStartNoteInput('');
  };

  const handleStartTripSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startTarget) return;

    const parsedKm = Number(startKmInput);
    if (!Number.isFinite(parsedKm) || parsedKm < 0) {
      pushToast('Kilometer awal tidak valid.', 'error');
      return;
    }

    setSubmittingStart(true);
    try {
      const res = await fetch(
        `/api/driver/bookings/${encodeURIComponent(startTarget.id)}/start`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            startKm: parsedKm,
            note: startNoteInput.trim() || undefined,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || 'Gagal memulai perjalanan.');

      pushToast(`Perjalanan ${startTarget.id} dimulai (KM Awal: ${formatKm(parsedKm)}).`, 'success');
      setStartTarget(null);
      await fetchDriverTasks(true);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Gagal memulai perjalanan.', 'error');
    } finally {
      setSubmittingStart(false);
    }
  };

  // --- Handlers Modal Pengembalian ---
  const openReturnModal = (b: DriverBooking) => {
    setReturnTarget(b);
    const baseKm = b.startKm ?? b.vehicle?.currentKm ?? 0;
    setEndKmInput(String(baseKm));
    setFuelBarDiffInput('0');
    setFuelCostInput('0');
    const prevEtoll = b.vehicle?.etollBalance ?? 0;
    setRemainingEtollInput(String(prevEtoll));
    setEtollCostInput('0');
    setReturnConditionInput('Baik, bersih, tidak ada kendala.');
  };

  const handleRemainingEtollChange = (val: string) => {
    setRemainingEtollInput(val);
    const prevBalance = returnTarget?.vehicle?.etollBalance ?? 0;
    const rem = Number(val);
    if (Number.isFinite(rem) && prevBalance > 0) {
      const used = Math.max(0, prevBalance - rem);
      setEtollCostInput(String(used));
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;

    const startKm = returnTarget.startKm ?? returnTarget.vehicle?.currentKm ?? 0;
    const endKm = Number(endKmInput);

    if (!Number.isFinite(endKm) || endKm < startKm) {
      pushToast(
        `KM akhir (${endKm}) tidak boleh lebih kecil dari KM awal (${startKm}).`,
        'error'
      );
      return;
    }

    if (!returnConditionInput.trim()) {
      pushToast('Mohon isi catatan kondisi kendaraan saat kembali.', 'error');
      return;
    }

    setSubmittingReturn(true);
    try {
      const res = await fetch(
        `/api/driver/bookings/${encodeURIComponent(returnTarget.id)}/return`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            endKm,
            fuelBarDiff: Number(fuelBarDiffInput) || 0,
            fuelCost: Number(fuelCostInput) || 0,
            remainingEtoll: Number(remainingEtollInput) || 0,
            etollCost: Number(etollCostInput) || 0,
            returnCondition: returnConditionInput.trim(),
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || 'Gagal menyimpan data pengembalian.');

      pushToast(`Unit untuk ${returnTarget.id} berhasil dikembalikan & dicatat.`, 'success');
      setReturnTarget(null);
      await fetchDriverTasks(true);
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Gagal mengirim pengembalian.',
        'error'
      );
    } finally {
      setSubmittingReturn(false);
    }
  };

  // --- Handlers Modal Perpanjang Durasi ---
  const openExtendModal = (b: DriverBooking) => {
    setExtendTarget(b);
    const suggested = new Date(
      Math.max(new Date(b.endAt).getTime(), Date.now()) + 60 * 60 * 1000
    );
    setNewEndAtInput(toLocalDateTimeInputValue(suggested.toISOString()));
    setExtendReasonInput('');
  };

  const handleExtendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extendTarget) return;

    const nextDate = new Date(newEndAtInput);
    if (Number.isNaN(nextDate.getTime()) || nextDate.getTime() <= new Date(extendTarget.endAt).getTime()) {
      pushToast('Waktu selesai baru harus lebih besar dari jadwal sebelumnya.', 'error');
      return;
    }

    setSubmittingExtend(true);
    try {
      const res = await fetch(
        `/api/driver/bookings/${encodeURIComponent(extendTarget.id)}/extend`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            newEndAt: nextDate.toISOString(),
            reason: extendReasonInput.trim(),
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || 'Gagal memperpanjang durasi.');

      pushToast(`Durasi ${extendTarget.id} berhasil diperpanjang.`, 'success');
      setExtendTarget(null);
      await fetchDriverTasks(true);
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Gagal memproses perpanjangan.',
        'error'
      );
    } finally {
      setSubmittingExtend(false);
    }
  };

  // --- Handler Drawer Timeline Log ---
  const openTimelineDrawer = async (b: DriverBooking) => {
    setDrawerBooking(b);
    setDrawerLoading(true);
    setDrawerLogs([]);
    setDrawerExtensions([]);

    try {
      const res = await fetch(
        `/api/driver/bookings/${encodeURIComponent(b.id)}/logs`,
        { cache: 'no-store' }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || 'Gagal memuat timeline.');

      const payload: BookingLogsResponse = json?.data ?? json;
      setDrawerLogs(Array.isArray(payload.logs) ? payload.logs : []);
      setDrawerExtensions(Array.isArray(payload.extensions) ? payload.extensions : []);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Gagal memuat timeline.', 'error');
    } finally {
      setDrawerLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 antialiased">
      {/* Header Halaman Driver */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-sm">
              <Navigation className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-slate-900 text-base sm:text-lg leading-tight">
                Portal Tugas Driver
              </h1>
              <p className="text-xs text-slate-500">
                {data?.driver
                  ? `${data.driver.name}${data.driver.divisi ? ` • ${data.driver.divisi}` : ''}`
                  : 'Operasional Armada & Pengembalian Unit'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchDriverTasks(true)}
            disabled={refreshing || loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Segarkan Data
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Error State */}
        {errorMsg && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-rose-800">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Gagal mengambil data dari server</div>
                <div className="text-xs mt-0.5">{errorMsg}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => fetchDriverTasks()}
              className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 self-start sm:self-auto"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Sedang Jalan (ON TRIP)</span>
              <Navigation className="w-4 h-4 text-blue-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-slate-900">{stats.onTrip}</span>
              {stats.overdue > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                  {stats.overdue} Overdue
                </span>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Kunci Diterima (Siap Jalan)</span>
              <KeyRound className="w-4 h-4 text-purple-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900">
              {stats.keyHanded}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Jadwal Mendatang</span>
              <CalendarClock className="w-4 h-4 text-sky-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900">
              {stats.scheduled}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Perjalanan Selesai</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900">
              {stats.completed}
            </div>
          </div>
        </section>

        {/* Tabs Navigasi Driver */}
        <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'active'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Car className="w-3.5 h-3.5" />
            Tugas Aktif ({activeBookings.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('shuttle')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'shuttle'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            Jadwal Shuttle Rutin ({routines.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'history'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Riwayat Selesai ({historyBookings.length})
          </button>
        </div>

        {/* Loading Skeleton */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-slate-200 p-5 animate-pulse space-y-4"
              >
                <div className="h-4 w-40 bg-slate-200 rounded" />
                <div className="h-5 w-72 bg-slate-200 rounded" />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="h-14 bg-slate-100 rounded-xl" />
                  <div className="h-14 bg-slate-100 rounded-xl" />
                  <div className="h-14 bg-slate-100 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            {/* TAB 1: TUGAS AKTIF */}
            {activeTab === 'active' && (
              <section className="space-y-4">
                {activeBookings.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
                    <Car className="w-8 h-8 text-slate-300 mx-auto" />
                    <div className="text-sm font-bold text-slate-700">
                      Tidak ada tugas perjalanan aktif
                    </div>
                    <p className="text-xs text-slate-400">
                      Penugasan baru dari Admin GA akan muncul otomatis di sini.
                    </p>
                  </div>
                ) : (
                  activeBookings.map((b) => {
                    const overdueMins = getOverdueMinutes(b, nowMs);
                    const isOverdue = overdueMins > 0;

                    return (
                      <article
                        key={b.id}
                        className={`bg-white rounded-2xl border shadow-xs overflow-hidden ${
                          isOverdue
                            ? 'border-rose-300 ring-1 ring-rose-200'
                            : 'border-slate-200'
                        }`}
                      >
                        {/* Banner Overdue */}
                        {isOverdue && (
                          <div className="bg-rose-600 text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                              <ClockAlert className="w-4 h-4 shrink-0" />
                              <span>
                                Jadwal melewati batas waktu ({overdueMins} menit). Segera
                                isi pengembalian unit atau perpanjang durasi.
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => openReturnModal(b)}
                                className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-xs"
                              >
                                Isi Pengembalian
                              </button>
                              <button
                                type="button"
                                onClick={() => openExtendModal(b)}
                                className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold"
                              >
                                Perpanjang Durasi
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="p-5 space-y-4">
                          {/* Baris Atas */}
                          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-extrabold text-slate-900 text-sm">
                                  {b.id}
                                </span>
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                    STATUS_BADGE_MAP[b.status]
                                  }`}
                                >
                                  {b.status.replace(/_/g, ' ')}
                                </span>
                                {b.originalEndAt && (
                                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                                    Diperpanjang
                                  </span>
                                )}
                              </div>
                              <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                                <MapPin className="w-4 h-4 text-indigo-600 shrink-0" />
                                {b.destination}
                              </h2>
                              {b.purpose && (
                                <p className="text-xs text-slate-500">{b.purpose}</p>
                              )}
                            </div>

                            {/* Tombol Aksi Utama Driver */}
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => openTimelineDrawer(b)}
                                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                Timeline Log
                              </button>

                              {b.status === 'KEY_HANDED_OVER' && (
                                <button
                                  type="button"
                                  onClick={() => openStartModal(b)}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs"
                                >
                                  <Play className="w-3.5 h-3.5" />
                                  Mulai Perjalanan
                                </button>
                              )}

                              {b.status === 'ON_TRIP' && (
                                <>
                                  {!isOverdue && (
                                    <button
                                      type="button"
                                      onClick={() => openExtendModal(b)}
                                      className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold"
                                    >
                                      Perpanjang Durasi
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => openReturnModal(b)}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
                                  >
                                    <ClipboardCheck className="w-3.5 h-3.5" />
                                    Selesai &amp; Kembalikan Unit
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Info Grid */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 rounded-xl p-3.5 text-xs border border-slate-100">
                            <div>
                              <span className="text-slate-400 block mb-0.5">Armada</span>
                              <span className="font-bold text-slate-900">
                                {b.vehicle
                                  ? `${b.vehicle.name} (${b.vehicle.plateNumber})`
                                  : 'Menunggu Alokasi GA'}
                              </span>
                              {b.vehicle && (
                                <span className="block text-[11px] text-slate-500 mt-0.5">
                                  KM Terakhir: {formatKm(b.startKm ?? b.vehicle.currentKm)} •
                                  E-Tol: {formatRupiah(b.vehicle.etollBalance)}
                                </span>
                              )}
                            </div>

                            <div>
                              <span className="text-slate-400 block mb-0.5">Jadwal</span>
                              <span className="font-bold text-slate-900">
                                {formatDateTime(b.startAt)}
                              </span>
                              <span className="block text-[11px] text-slate-500 mt-0.5">
                                s/d {formatDateTime(b.endAt)}
                              </span>
                            </div>

                            <div>
                              <span className="text-slate-400 block mb-0.5">
                                PIC &amp; Penumpang
                              </span>
                              <span className="font-bold text-slate-900 flex items-center gap-1">
                                <User className="w-3.5 h-3.5 text-slate-400" />
                                {b.picName} ({b.passengers} org)
                              </span>
                              <a
                                href={`https://wa.me/${sanitizePhoneToWa(b.contactNumber)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline mt-0.5"
                              >
                                <Phone className="w-3 h-3" />
                                {b.contactNumber}
                              </a>
                            </div>

                            <div>
                              <span className="text-slate-400 block mb-0.5">Catatan</span>
                              <span className="text-slate-700">
                                {b.note || 'Tidak ada catatan khusus.'}
                              </span>
                            </div>
                          </div>

                          {/* Info status menunggu serah kunci */}
                          {['APPROVED', 'CONFIRMED'].includes(b.status) && (
                            <div className="rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-2.5 text-xs text-sky-900 flex items-center gap-2">
                              <KeyRound className="w-4 h-4 text-sky-600 shrink-0" />
                              <span>
                                Menunggu serah terima kunci dari <strong>Admin GA</strong>.
                                Setelah kunci diserahkan, tombol <strong>Mulai Perjalanan</strong>{' '}
                                akan aktif.
                              </span>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </section>
            )}

            {/* TAB 2: JADWAL SHUTTLE RUTIN */}
            {activeTab === 'shuttle' && (
              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {routines.length === 0 ? (
                  <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-400">
                    Tidak ada jadwal shuttle rutin yang ditugaskan kepada Anda.
                  </div>
                ) : (
                  routines.map((rt: DriverRoutineSchedule) => (
                    <div
                      key={rt.id}
                      className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                            <Bus className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-bold text-slate-900 text-sm">{rt.name}</h3>
                            <p className="text-xs text-slate-500">
                              {rt.vehicle
                                ? `${rt.vehicle.name} (${rt.vehicle.plateNumber})`
                                : '-'}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            rt.isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {rt.isActive ? 'AKTIF' : 'NON-AKTIF'}
                        </span>
                      </div>

                      <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-2 text-xs">
                        <div className="flex items-start gap-2 text-slate-700">
                          <MapPin className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                          <span>{rt.route}</span>
                        </div>
                        <div className="flex items-center justify-between text-slate-600 pt-1 border-t border-slate-200/70">
                          <span className="flex items-center gap-1 font-semibold">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {rt.startTime} – {rt.endTime} WIB
                          </span>
                          {rt.vehicle && (
                            <span className="flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              {rt.approvedRideShareSeats ?? 0} / {rt.vehicle.capacity} kursi
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                          const active = rt.activeDays.includes(day);
                          return (
                            <span
                              key={day}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                active
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              {DAY_MAP[day]}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </section>
            )}

            {/* TAB 3: RIWAYAT SELESAI */}
            {activeTab === 'history' && (
              <section className="space-y-3">
                {historyBookings.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-400">
                    Belum ada riwayat perjalanan selesai.
                  </div>
                ) : (
                  historyBookings.map((b) => {
                    const distance =
                      b.startKm !== null && b.endKm !== null ? b.endKm - b.startKm : null;

                    return (
                      <div
                        key={b.id}
                        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-sm text-slate-900">
                                {b.id}
                              </span>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  STATUS_BADGE_MAP[b.status]
                                }`}
                              >
                                {b.status}
                              </span>
                            </div>
                            <h3 className="font-bold text-slate-900 text-sm mt-0.5">
                              {b.destination}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => openTimelineDrawer(b)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 self-start sm:self-auto"
                          >
                            Lihat Log
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 rounded-xl p-3 text-xs">
                          <div>
                            <span className="text-slate-400 block">Armada</span>
                            <span className="font-semibold text-slate-800">
                              {b.vehicle ? `${b.vehicle.name} (${b.vehicle.plateNumber})` : '-'}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">KM Awal → Akhir</span>
                            <span className="font-semibold text-slate-800">
                              {formatKm(b.startKm)} → {formatKm(b.endKm)}
                              {distance !== null && ` (${distance.toLocaleString('id-ID')} km)`}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">BBM &amp; E-Tol</span>
                            <span className="font-semibold text-slate-800">
                              {formatRupiah(b.fuelCost)} / {formatRupiah(b.etollCost)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Kembali Aktual</span>
                            <span className="font-semibold text-slate-800">
                              {formatDateTime(b.actualReturnAt || b.endAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </section>
            )}
          </>
        )}
      </main>

      {/* =================================================================== */}
      {/* MODAL 1: MULAI PERJALANAN (AUTO-FILL START KM)                      */}
      {/* =================================================================== */}
      {startTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-bold text-slate-900 text-sm">
                Mulai Perjalanan — {startTarget.id}
              </h3>
              <button
                type="button"
                onClick={() => setStartTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleStartTripSubmit} className="p-5 space-y-4">
              <div className="rounded-xl bg-indigo-50 border border-indigo-100 p-3 text-xs text-indigo-900 space-y-1">
                <div className="font-bold">
                  {startTarget.vehicle?.name} ({startTarget.vehicle?.plateNumber})
                </div>
                <div>Tujuan: {startTarget.destination}</div>
                <div>PIC: {startTarget.picName}</div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kilometer Awal (Auto-fill dari Odometer Unit) *
                </label>
                <div className="relative">
                  <Gauge className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="number"
                    min={0}
                    required
                    value={startKmInput}
                    onChange={(e) => setStartKmInput(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Keberangkatan (Opsional)
                </label>
                <input
                  type="text"
                  value={startNoteInput}
                  onChange={(e) => setStartNoteInput(e.target.value)}
                  placeholder="Contoh: Kondisi unit bersih, BBM 6 bar"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStartTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingStart}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  {submittingStart && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Konfirmasi Berangkat
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: FORM PENGEMBALIAN UNIT                                     */}
      {/* =================================================================== */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-bold text-slate-900 text-sm">
                Pengembalian Kendaraan — {returnTarget.id}
              </h3>
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleReturnSubmit}
              className="p-5 space-y-4 max-h-[80vh] overflow-y-auto"
            >
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400 block">Unit</span>
                  <strong>
                    {returnTarget.vehicle?.name} ({returnTarget.vehicle?.plateNumber})
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block">KM Awal / Saldo E-Tol</span>
                  <strong>
                    {formatKm(returnTarget.startKm ?? returnTarget.vehicle?.currentKm)} •{' '}
                    {formatRupiah(returnTarget.vehicle?.etollBalance)}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kilometer Akhir (endKm) *
                  </label>
                  <input
                    type="number"
                    min={returnTarget.startKm ?? returnTarget.vehicle?.currentKm ?? 0}
                    required
                    value={endKmInput}
                    onChange={(e) => setEndKmInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Jarak tempuh:{' '}
                    <strong>
                      {Math.max(
                        0,
                        (Number(endKmInput) || 0) -
                          (returnTarget.startKm ?? returnTarget.vehicle?.currentKm ?? 0)
                      ).toLocaleString('id-ID')}{' '}
                      km
                    </strong>
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Selisih Bar BBM (fuelBarDiff)
                  </label>
                  <div className="relative">
                    <Fuel className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="number"
                      min={-10}
                      max={10}
                      value={fuelBarDiffInput}
                      onChange={(e) => setFuelBarDiffInput(e.target.value)}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Isi minus jika berkurang (mis. -2), plus jika diisi (+2).
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Biaya Isi BBM (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={fuelCostInput}
                    onChange={(e) => setFuelCostInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sisa Saldo E-Tol (Rp)
                  </label>
                  <div className="relative">
                    <Wallet className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="number"
                      min={0}
                      value={remainingEtollInput}
                      onChange={(e) => handleRemainingEtollChange(e.target.value)}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Biaya E-Tol Terpakai (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={etollCostInput}
                    onChange={(e) => setEtollCostInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kondisi Kendaraan Saat Kembali *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={returnConditionInput}
                    onChange={(e) => setReturnConditionInput(e.target.value)}
                    placeholder="Contoh: Baik, bersih, tidak ada lecet, kunci & STNK lengkap."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setReturnTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingReturn}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  {submittingReturn && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Simpan Pengembalian
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 3: PERPANJANG DURASI                                          */}
      {/* =================================================================== */}
      {extendTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-bold text-slate-900 text-sm">
                Perpanjang Durasi — {extendTarget.id}
              </h3>
              <button
                type="button"
                onClick={() => setExtendTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleExtendSubmit} className="p-5 space-y-4">
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                Jadwal selesai saat ini:{' '}
                <strong>{formatDateTime(extendTarget.endAt)}</strong>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Estimasi Selesai Baru *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={newEndAtInput}
                  onChange={(e) => setNewEndAtInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Alasan Perpanjangan *
                </label>
                <textarea
                  rows={3}
                  required
                  value={extendReasonInput}
                  onChange={(e) => setExtendReasonInput(e.target.value)}
                  placeholder="Contoh: Rapat dinas belum selesai / macet di jalan tol"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setExtendTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingExtend}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  {submittingExtend && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Ajukan Perpanjangan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* DRAWER: DETAIL & TIMELINE LOG                                       */}
      {/* =================================================================== */}
      {drawerBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-md h-full shadow-2xl border-l border-slate-200 flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Timeline {drawerBooking.id}
                </h3>
                <p className="text-xs text-slate-500 truncate max-w-[260px]">
                  {drawerBooking.destination}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerBooking(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-5">
              {/* Ringkasan */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{drawerBooking.id}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      STATUS_BADGE_MAP[drawerBooking.status]
                    }`}
                  >
                    {drawerBooking.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="text-slate-600">
                  <strong>PIC:</strong> {drawerBooking.picName} ({drawerBooking.passengers}{' '}
                  org)
                </div>
                <div className="text-slate-600">
                  <strong>Armada:</strong>{' '}
                  {drawerBooking.vehicle
                    ? `${drawerBooking.vehicle.name} (${drawerBooking.vehicle.plateNumber})`
                    : '-'}
                </div>
                <div className="text-slate-600">
                  <strong>Jadwal:</strong> {formatDateTime(drawerBooking.startAt)} →{' '}
                  {formatTimeOnly(drawerBooking.endAt)}
                </div>

                {drawerBooking.endKm !== null && (
                  <div className="pt-2 mt-2 border-t border-slate-200 grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-slate-400 block">KM Awal → Akhir</span>
                      <strong>
                        {formatKm(drawerBooking.startKm)} → {formatKm(drawerBooking.endKm)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Selisih Bar BBM</span>
                      <strong>{formatFuelBarDiff(drawerBooking.fuelBarDiff)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Biaya BBM</span>
                      <strong>{formatRupiah(drawerBooking.fuelCost)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Sisa / Biaya E-Tol</span>
                      <strong>
                        {formatRupiah(drawerBooking.remainingEtoll)} (
                        {formatRupiah(drawerBooking.etollCost)})
                      </strong>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-400 block">Kondisi Akhir</span>
                      <strong>{drawerBooking.returnCondition || '-'}</strong>
                    </div>
                  </div>
                )}
              </div>

              {drawerLoading ? (
                <div className="flex items-center justify-center py-8 text-xs text-slate-500 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Memuat log aktivitas...
                </div>
              ) : (
                <>
                  {drawerExtensions.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Riwayat Perpanjangan
                      </h4>
                      {drawerExtensions.map((ext) => (
                        <div
                          key={ext.id}
                          className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-amber-900">
                              {ext.isAdminOverride ? 'Admin Override' : 'Perpanjangan'}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                              {ext.status}
                            </span>
                          </div>
                          <div className="text-amber-800">
                            {formatTimeOnly(ext.previousEndAt)} →{' '}
                            <strong>{formatDateTime(ext.newEndAt)}</strong>
                          </div>
                          <div className="text-slate-600">
                            Alasan: {ext.reason || '-'}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Log Aktivitas
                    </h4>
                    {drawerLogs.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Belum ada aktivitas tercatat.
                      </p>
                    ) : (
                      <div className="relative border-l-2 border-slate-200 ml-2 pl-4 space-y-4">
                        {drawerLogs.map((log) => (
                          <div key={log.id} className="relative">
                            <span className="absolute -left-[22px] top-1 w-2.5 h-2.5 rounded-full bg-indigo-500 ring-4 ring-white" />
                            <div className="text-[11px] font-bold text-slate-800">
                              {log.action}
                            </div>
                            <div className="text-xs text-slate-600 mt-0.5">
                              {log.description}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-1">
                              {formatDateTime(log.createdAt)} •{' '}
                              {log.actorName || 'Sistem'}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-xs font-medium ${
              t.type === 'success'
                ? 'bg-emerald-600 text-white border-emerald-700'
                : t.type === 'error'
                ? 'bg-rose-600 text-white border-rose-700'
                : t.type === 'warning'
                ? 'bg-amber-500 text-slate-950 border-amber-600'
                : 'bg-slate-900 text-white border-slate-800'
            }`}
          >
            {t.type === 'warning' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : t.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}