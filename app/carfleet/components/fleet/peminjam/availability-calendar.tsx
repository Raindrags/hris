"use client";

import React, { useMemo } from "react";
import {
  AlertCircle,
  Calendar as CalendarIcon,
  Car,
  ChevronLeft,
  ChevronRight,
  Clock,
} from "lucide-react";
import {
  computeDayAvailability,
  formatDateKey,
} from "@/app/carfleet/lib/fleet-calendar";
import { TimeSlot } from "@/app/carfleet/types/fleet";

interface VehicleSummary {
  id: string;
  name: string;
  plateNumber: string;
  [key: string]: any;
}

interface AvailabilityCalendarProps {
  selectedVehicle: VehicleSummary | null;
  currentMonth: Date;
  onChangeMonth: (month: Date) => void;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  intervals: any[];
  isLoading: boolean;
  startTime: string;
  endTime: string;
  onSelectFreeSlot: (slot: TimeSlot) => void;
}

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function formatMonthTitle(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatFullSelectedDate(dateKey: string): string {
  if (!dateKey) return "Belum ada tanggal dipilih";
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  const dateObj = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(dateObj);
}

function buildCalendarDays(currentMonth: Date) {
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const firstDayOfMonth = new Date(year, month, 1);
  // Konversi hari Minggu (0) menjadi 7 agar Senin menjadi awal minggu (1)
  const startWeekday =
    firstDayOfMonth.getDay() === 0 ? 7 : firstDayOfMonth.getDay();
  const leadingDaysCount = startWeekday - 1;

  const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((leadingDaysCount + daysInCurrentMonth) / 7) * 7;

  const cells: Array<{
    date: Date;
    dateKey: string;
    dayNumber: number;
    isCurrentMonth: boolean;
  }> = [];

  for (let i = 0; i < totalCells; i++) {
    const dayOffset = i - leadingDaysCount + 1;
    const cellDate = new Date(year, month, dayOffset);
    cells.push({
      date: cellDate,
      dateKey: formatDateKey(cellDate),
      dayNumber: cellDate.getDate(),
      isCurrentMonth: cellDate.getMonth() === month,
    });
  }

  return cells;
}

export function AvailabilityCalendar({
  selectedVehicle,
  currentMonth,
  onChangeMonth,
  selectedDate,
  onSelectDate,
  intervals,
  isLoading,
  startTime,
  endTime,
  onSelectFreeSlot,
}: AvailabilityCalendarProps) {
  const todayKey = useMemo(() => formatDateKey(new Date()), []);

  const minMonthStart = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }, []);

  const canGoPrevMonth = useMemo(() => {
    return (
      currentMonth.getFullYear() > minMonthStart.getFullYear() ||
      (currentMonth.getFullYear() === minMonthStart.getFullYear() &&
        currentMonth.getMonth() > minMonthStart.getMonth())
    );
  }, [currentMonth, minMonthStart]);

  const calendarCells = useMemo(
    () => buildCalendarDays(currentMonth),
    [currentMonth],
  );

  const dayAvailabilityMap = useMemo(() => {
    const map = new Map<string, any>();
    if (!selectedVehicle) return map;

    for (const cell of calendarCells) {
      if (cell.isCurrentMonth && cell.dateKey >= todayKey) {
        map.set(cell.dateKey, computeDayAvailability(cell.dateKey, intervals));
      }
    }
    return map;
  }, [calendarCells, intervals, selectedVehicle, todayKey]);

  const isSelectedDatePast = Boolean(selectedDate) && selectedDate < todayKey;

  const selectedDayInfo = useMemo(() => {
    if (!selectedVehicle || !selectedDate || isSelectedDatePast) return null;
    return (
      dayAvailabilityMap.get(selectedDate) ??
      computeDayAvailability(selectedDate, intervals)
    );
  }, [
    dayAvailabilityMap,
    intervals,
    isSelectedDatePast,
    selectedDate,
    selectedVehicle,
  ]);

  const handlePrevMonth = () => {
    if (!canGoPrevMonth) return;
    onChangeMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1),
    );
  };

  const handleNextMonth = () => {
    onChangeMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1),
    );
  };

  const freeSlots: TimeSlot[] = Array.isArray(selectedDayInfo?.freeSlots)
    ? selectedDayInfo.freeSlots
    : [];

  const busyItems: any[] = Array.isArray(selectedDayInfo?.busyIntervals)
    ? selectedDayInfo.busyIntervals
    : Array.isArray(selectedDayInfo?.bookings)
      ? selectedDayInfo.bookings
      : [];

  const dayStatus: string = selectedDayInfo?.status || "AVAILABLE";

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      {/* Header Kalender */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 sm:text-lg">
            {selectedVehicle
              ? `2. Kalender Ketersediaan - ${selectedVehicle.name} (${selectedVehicle.plateNumber})`
              : "2. Kalender Ketersediaan Kendaraan"}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Klik tanggal mulai hari ini atau setelahnya untuk melihat rincian
            booking dan memilih slot jam kosong.
          </p>
        </div>

        {/* Navigasi Bulan */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handlePrevMonth}
            disabled={!canGoPrevMonth}
            aria-label="Bulan sebelumnya"
            title={
              canGoPrevMonth
                ? "Bulan sebelumnya"
                : "Tidak dapat memilih bulan sebelum bulan berjalan"
            }
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <span className="min-w-[130px] text-center text-sm font-bold capitalize text-slate-800">
            {formatMonthTitle(currentMonth)}
          </span>

          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Bulan berikutnya"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Legenda Status */}
      <div className="mt-4 flex flex-wrap items-center gap-5 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          <span>Tersedia Penuh</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2.5 w-5 overflow-hidden rounded-full">
            <span className="w-1/2 bg-amber-400" />
            <span className="w-1/2 bg-emerald-400" />
          </span>
          <span>Terisi Sebagian (Ada Jam Kosong)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-4 rounded-full bg-rose-500" />
          <span>Penuh Seharian / Servis</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-4 rounded-full bg-slate-200" />
          <span className="text-slate-400">Tanggal Terlewat</span>
        </div>
      </div>

      {/* Konten Utama: Grid Kalender & Panel Detail Tanggal Terpilih */}
      {!selectedVehicle ? (
        <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 py-12 text-center">
          <Car className="h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-700">
            Pilih kendaraan terlebih dahulu
          </p>
          <p className="text-xs text-slate-500">
            Jadwal ketersediaan akan otomatis ditampilkan setelah unit dipilih.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Kolom Kiri: Grid Tanggal */}
          <div className="lg:col-span-7">
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-1.5 text-xs font-semibold text-slate-600"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell) => {
                const isPastDate = cell.dateKey < todayKey;
                const isSelected =
                  !isPastDate &&
                  Boolean(selectedDate) &&
                  selectedDate === cell.dateKey;
                const isToday = cell.dateKey === todayKey;
                const info =
                  cell.isCurrentMonth && !isPastDate
                    ? dayAvailabilityMap.get(cell.dateKey)
                    : null;
                const status: string = info?.status || "AVAILABLE";

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    disabled={isPastDate}
                    title={
                      isPastDate
                        ? "Tanggal sudah terlewat (tidak dapat dipilih)"
                        : undefined
                    }
                    onClick={() => {
                      if (isPastDate) return;
                      if (!cell.isCurrentMonth) {
                        onChangeMonth(
                          new Date(
                            cell.date.getFullYear(),
                            cell.date.getMonth(),
                            1,
                          ),
                        );
                      }
                      onSelectDate(cell.dateKey);
                    }}
                    className={`group relative flex h-16 flex-col justify-between rounded-xl border p-2 text-left transition sm:h-[70px] ${
                      isPastDate
                        ? "cursor-not-allowed border-slate-100 bg-slate-50/70 opacity-55"
                        : isSelected
                          ? "border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/20"
                          : cell.isCurrentMonth
                            ? "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                            : "border-slate-100 bg-slate-50/30 hover:bg-slate-50"
                    }`}
                  >
                    {/* Baris Atas: Angka Tanggal & Penanda Halus Hari Ini */}
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`inline-flex items-center gap-1 text-xs ${
                          isPastDate
                            ? "font-medium text-slate-400"
                            : !cell.isCurrentMonth
                              ? "font-medium text-slate-300"
                              : isSelected
                                ? "font-bold text-blue-700"
                                : "font-semibold text-slate-700"
                        }`}
                      >
                        {cell.dayNumber}
                        {isToday && !isSelected && cell.isCurrentMonth && (
                          <span
                            title="Hari ini"
                            className="h-1.5 w-1.5 rounded-full bg-slate-400"
                          />
                        )}
                      </span>

                      {isToday && cell.isCurrentMonth && (
                        <span
                          className={`text-[9px] font-medium ${
                            isSelected ? "text-blue-600" : "text-slate-400"
                          }`}
                        >
                          Hari ini
                        </span>
                      )}
                    </div>

                    {/* Baris Bawah: Indikator Ketersediaan */}
                    {cell.isCurrentMonth && (
                      <div className="w-full">
                        {isPastDate ? (
                          <div className="h-1.5 w-full rounded-full bg-slate-200" />
                        ) : isLoading ? (
                          <div className="h-1.5 w-full animate-pulse rounded-full bg-slate-200" />
                        ) : status === "FULL" || status === "MAINTENANCE" ? (
                          <div className="h-1.5 w-full rounded-full bg-rose-500" />
                        ) : status === "PARTIAL" ? (
                          <div className="flex h-1.5 w-full overflow-hidden rounded-full">
                            <span className="w-1/2 bg-amber-400" />
                            <span className="w-1/2 bg-emerald-400" />
                          </div>
                        ) : (
                          <div className="h-1.5 w-full rounded-full bg-emerald-400" />
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Kolom Kanan: Rincian Tanggal Terpilih & Slot Jam Kosong */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Tanggal Terpilih
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900 sm:text-base">
                    {formatFullSelectedDate(selectedDate)}
                  </p>
                </div>

                {selectedDate && !isSelectedDatePast && (
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      dayStatus === "FULL" || dayStatus === "MAINTENANCE"
                        ? "border-rose-200 bg-rose-50 text-rose-700"
                        : dayStatus === "PARTIAL"
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {dayStatus === "FULL" || dayStatus === "MAINTENANCE"
                      ? "Penuh / Servis"
                      : dayStatus === "PARTIAL"
                        ? "Terisi Sebagian"
                        : "Tersedia Penuh"}
                  </span>
                )}
              </div>

              {/* Pilih Cepat Slot Jam Kosong */}
              <div className="mt-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <Clock className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Pilih Cepat Slot Jam Kosong:</span>
                </div>

                {!selectedDate ? (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-white px-3 py-3 text-xs text-slate-500">
                    Pilih tanggal peminjaman (hari ini atau setelahnya) pada
                    kalender di samping.
                  </div>
                ) : isSelectedDatePast ? (
                  <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2.5 text-xs text-rose-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>
                      Tanggal yang dipilih sudah terlewat. Silakan pilih tanggal
                      hari ini atau setelahnya.
                    </span>
                  </div>
                ) : freeSlots.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2.5 text-xs text-rose-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>
                      Tidak ada slot jam kosong pada tanggal ini. Silakan pilih
                      tanggal lain.
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {freeSlots.map((slot, idx) => {
                      const isSlotActive =
                        startTime === slot.start && endTime === slot.end;
                      const isFullDay =
                        slot.start === "06:00" && slot.end === "21:00";

                      return (
                        <button
                          key={`${slot.start}-${slot.end}-${idx}`}
                          type="button"
                          onClick={() => onSelectFreeSlot(slot)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                            isSlotActive
                              ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                              : "border-emerald-200 bg-emerald-50/60 text-emerald-800 hover:border-emerald-400 hover:bg-emerald-50"
                          }`}
                        >
                          <CalendarIcon className="h-3.5 w-3.5" />
                          <span>
                            {slot.start} - {slot.end}
                            {isFullDay ? " (Seharian)" : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Jadwal Terisi di Tanggal Ini (Jika Ada) */}
              {busyItems.length > 0 && (
                <div className="mt-4 border-t border-slate-200/80 pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Jadwal Sudah Terisi
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {busyItems.map((item: any, idx: number) => (
                      <li
                        key={item.id || idx}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
                      >
                        <span className="truncate font-medium">
                          {item.label || item.purpose || "Terpakai"}
                        </span>
                        <span className="ml-2 shrink-0 font-mono text-[11px] font-semibold text-amber-700">
                          {item.start} - {item.end}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}