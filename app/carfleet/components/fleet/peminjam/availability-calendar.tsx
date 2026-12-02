'use client';

import { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';


import { cn } from '@/lib/utils';
import { BusyInterval, DayAvailability, TimeSlot, Vehicle } from '@/app/carfleet/types/fleet';
import { buildMonthGrid, computeDayAvailability, formatDateKey } from '@/app/carfleet/lib/fleet-calendar';
import { FreeSlotPills } from './free-slot-pills';

interface AvailabilityCalendarProps {
  selectedVehicle: Vehicle | null;
  currentMonth: Date;
  onChangeMonth: (nextMonth: Date) => void;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  intervals: BusyInterval[];
  isLoading: boolean;
  startTime: string;
  endTime: string;
  onSelectFreeSlot: (slot: TimeSlot) => void;
}

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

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
  const todayKey = formatDateKey(new Date());
  const year = currentMonth.getFullYear();
  const monthIndex = currentMonth.getMonth();

  const days = useMemo(
    () => buildMonthGrid(year, monthIndex),
    [year, monthIndex]
  );

  const availabilityMap = useMemo(() => {
    const map = new Map<string, DayAvailability>();
    if (!selectedVehicle) return map;

    for (const d of days) {
      const key = formatDateKey(d);
      map.set(key, computeDayAvailability(key, intervals));
    }
    return map;
  }, [days, intervals, selectedVehicle]);

  const selectedAvailability = selectedVehicle
    ? availabilityMap.get(selectedDate) ??
      computeDayAvailability(selectedDate, intervals)
    : null;

  const monthLabel = currentMonth.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });

  const handlePrevMonth = () => onChangeMonth(new Date(year, monthIndex - 1, 1));
  const handleNextMonth = () => onChangeMonth(new Date(year, monthIndex + 1, 1));

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 space-y-0 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">
            2. Kalender Ketersediaan{' '}
            {selectedVehicle
              ? `- ${selectedVehicle.name} (${selectedVehicle.plateNumber})`
              : '- Mode Pilihkan Admin GA'}
          </CardTitle>
          <p className="mt-0.5 text-xs text-slate-500">
            Klik tanggal untuk melihat rincian booking dan memilih slot jam
            kosong.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={handlePrevMonth}
            aria-label="Bulan sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-36 text-center text-sm font-semibold capitalize text-slate-800">
            {monthLabel}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={handleNextMonth}
            aria-label="Bulan berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {/* Legenda Warna Status Kalender */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Tersedia Penuh
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-5 rounded-full bg-gradient-to-r from-amber-500 from-50% to-emerald-200 to-50%" />
            Terisi Sebagian (Ada Jam Kosong)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-5 rounded-full bg-rose-500" />
            Penuh Seharian / Servis
          </span>
          {isLoading && (
            <span className="ml-auto text-blue-600">Memuat jadwal...</span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Grid Tanggal Bulanan */}
          <div className="lg:col-span-7">
            <div className="mb-1.5 grid grid-cols-7 text-center text-xs font-semibold text-slate-500">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-1">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {days.map((dateObj) => {
                const key = formatDateKey(dateObj);
                const isCurrentMonth = dateObj.getMonth() === monthIndex;
                const isPast = key < todayKey;
                const isSelected = key === selectedDate;
                const avail = availabilityMap.get(key);
                const status = avail?.status ?? 'AVAILABLE';

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={isPast}
                    onClick={() => onSelectDate(key)}
                    className={cn(
                      'relative flex h-16 flex-col justify-between rounded-lg border p-1.5 text-left transition-all',
                      !isCurrentMonth && 'opacity-40',
                      isPast && 'cursor-not-allowed bg-slate-50 opacity-40',
                      !isPast &&
                        status === 'AVAILABLE' &&
                        'border-slate-200 bg-white hover:border-emerald-400 hover:bg-emerald-50/40',
                      !isPast &&
                        selectedVehicle &&
                        status === 'PARTIAL' &&
                        'border-amber-200 bg-amber-50/60 hover:border-amber-400',
                      !isPast &&
                        selectedVehicle &&
                        (status === 'FULL' || status === 'MAINTENANCE') &&
                        'border-rose-200 bg-rose-50/70 hover:border-rose-400',
                      isSelected &&
                        'border-blue-600 ring-2 ring-blue-600/25'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          'text-xs font-semibold',
                          key === todayKey
                            ? 'rounded bg-blue-600 px-1.5 py-0.5 text-white'
                            : 'text-slate-800'
                        )}
                      >
                        {dateObj.getDate()}
                      </span>
                      {selectedVehicle && !isPast && status === 'PARTIAL' && (
                        <span className="hidden text-[10px] font-medium text-amber-700 sm:inline">
                          {avail?.freeSlots.length} slot
                        </span>
                      )}
                    </div>

                    {/* Indikator Bar Status */}
                    {selectedVehicle && !isPast && (
                      <div className="w-full">
                        {status === 'AVAILABLE' && (
                          <div className="h-1.5 w-full rounded-full bg-emerald-200" />
                        )}
                        {status === 'PARTIAL' && (
                          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-emerald-200">
                            <div className="w-1/2 bg-amber-500" />
                          </div>
                        )}
                        {(status === 'FULL' || status === 'MAINTENANCE') && (
                          <div className="h-1.5 w-full rounded-full bg-rose-500" />
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Panel Detail Tanggal & Slot Jam Kosong */}
          <div className="lg:col-span-5">
            {selectedVehicle ? (
              <FreeSlotPills
                selectedDate={selectedDate}
                availability={selectedAvailability}
                activeStartTime={startTime}
                activeEndTime={endTime}
                onSelectSlot={onSelectFreeSlot}
              />
            ) : (
              <div className="flex h-full flex-col justify-center gap-2 rounded-xl border border-dashed bg-blue-50/40 p-5 text-sm text-slate-600">
                <div className="flex items-center gap-2 font-semibold text-blue-800">
                  <Info className="h-4 w-4" />
                  Mode Pilihkan Admin GA
                </div>
                <p className="text-xs leading-relaxed">
                  Kamu memilih opsi <strong>Serahkan ke Admin GA</strong>. Pilih
                  tanggal di kalender, lalu isi jam berangkat dan kembali di
                  form bawah. Admin GA akan mengalokasikan unit yang tersedia.
                </p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}