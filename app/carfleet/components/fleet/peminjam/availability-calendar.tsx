"use client";

import { useMemo } from "react";
import {
  AlertCircle,
  Car,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  computeDayAvailability,
  formatDateKey,
} from "@/app/carfleet/lib/fleet-calendar";
import {
  BusyInterval,
  DayAvailability,
  TimeSlot,
} from "@/app/carfleet/types/fleet";
import { FreeSlotPills } from "./free-slot-pills";

interface VehicleSummary {
  id: string;
  name: string;
  plateNumber: string;
  [key: string]: unknown;
}

interface AvailabilityCalendarProps {
  selectedVehicle: VehicleSummary | null;
  currentMonth: Date;
  onChangeMonth: (month: Date) => void;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  intervals: BusyInterval[];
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
    const map = new Map<string, DayAvailability>();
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
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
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
          <span className="h-2 w-2 rounded-full bg-amber-500" />
          <span>Ada Pengajuan Pending</span>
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
                const status = info?.status ?? "AVAILABLE";
                const pendingCount = Array.isArray(info?.pendingSlots)
                  ? info.pendingSlots.length
                  : 0;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    disabled={isPastDate}
                    title={
                      isPastDate
                        ? "Tanggal sudah terlewat (tidak dapat dipilih)"
                        : pendingCount > 0
                          ? `Ada ${pendingCount} pengajuan booking belum disetujui`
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
                    {/* Baris Atas: Angka Tanggal, Penanda Pending & Hari Ini */}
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

                      <div className="flex items-center gap-1">
                        {!isPastDate &&
                          cell.isCurrentMonth &&
                          !isLoading &&
                          pendingCount > 0 && (
                            <span
                              title={`${pendingCount} pengajuan belum disetujui`}
                              className="h-2 w-2 shrink-0 rounded-full bg-amber-500"
                            />
                          )}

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

          {/* Kolom Kanan: Rincian Jadwal Terisi, Pengajuan Pending & Slot Jam Kosong */}
          <div className="lg:col-span-5">
            {!selectedDate ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500">
                  Tanggal Terpilih
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">
                  Belum ada tanggal dipilih
                </p>
                <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-white px-3 py-3 text-xs text-slate-500">
                  Pilih tanggal peminjaman (hari ini atau setelahnya) pada
                  kalender di samping untuk melihat jam booking, tujuan,
                  pengajuan yang belum disetujui, dan slot jam kosong.
                </div>
              </div>
            ) : isSelectedDatePast ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-xs text-rose-700">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    Tanggal yang dipilih sudah terlewat. Silakan pilih tanggal
                    hari ini atau setelahnya.
                  </span>
                </div>
              </div>
            ) : isLoading ? (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
                <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
                <div className="h-16 w-full animate-pulse rounded-lg bg-slate-200" />
                <div className="h-10 w-full animate-pulse rounded-lg bg-slate-200" />
              </div>
            ) : (
              <FreeSlotPills
                selectedDate={selectedDate}
                availability={selectedDayInfo}
                activeStartTime={startTime}
                activeEndTime={endTime}
                onSelectSlot={onSelectFreeSlot}
              />
            )}
          </div>
        </div>
      )}
    </section>
  );
}