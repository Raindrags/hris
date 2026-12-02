'use client';

import { CalendarCheck2, Clock, Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { DayAvailability, TimeSlot } from '@/app/carfleet/types/fleet';

interface FreeSlotPillsProps {
  selectedDate: string;
  availability: DayAvailability | null;
  activeStartTime: string;
  activeEndTime: string;
  onSelectSlot: (slot: TimeSlot) => void;
}

export function FreeSlotPills({
  selectedDate,
  availability,
  activeStartTime,
  activeEndTime,
  onSelectSlot,
}: FreeSlotPillsProps) {
  const formattedDate = new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
    'id-ID',
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
  );

  return (
    <div className="space-y-4 rounded-xl border bg-slate-50/80 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-slate-500">Tanggal Terpilih</p>
          <h3 className="text-sm font-semibold text-slate-900">
            {formattedDate}
          </h3>
        </div>

        {availability && (
          <Badge
            variant="outline"
            className={cn(
              availability.status === 'AVAILABLE' &&
                'border-emerald-200 bg-emerald-50 text-emerald-700',
              availability.status === 'PARTIAL' &&
                'border-amber-200 bg-amber-50 text-amber-800',
              (availability.status === 'FULL' ||
                availability.status === 'MAINTENANCE') &&
                'border-rose-200 bg-rose-50 text-rose-700'
            )}
          >
            {availability.status === 'AVAILABLE' && 'Tersedia Penuh'}
            {availability.status === 'PARTIAL' && 'Ada Jam Kosong'}
            {availability.status === 'FULL' && 'Penuh Seharian'}
            {availability.status === 'MAINTENANCE' && 'Jadwal Servis'}
          </Badge>
        )}
      </div>

      {/* Daftar Jadwal Sudah Dibooking */}
      {availability && availability.busySlots.length > 0 && (
        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <Lock className="h-3.5 w-3.5 text-rose-500" />
            Sudah Terisi:
          </p>
          <div className="space-y-1.5">
            {availability.busySlots.map((slot) => (
              <div
                key={`${slot.id}-${slot.startTime}`}
                className="flex items-center justify-between rounded-lg border border-rose-100 bg-white px-3 py-2 text-xs"
              >
                <span className="truncate font-medium text-slate-800">
                  {slot.title}
                </span>
                <span className="shrink-0 font-semibold text-rose-600">
                  {slot.startTime} - {slot.endTime}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pill Slot Jam Kosong yang Bisa Diklik */}
      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <Clock className="h-3.5 w-3.5 text-emerald-600" />
          Pilih Cepat Slot Jam Kosong:
        </p>

        {!availability || availability.freeSlots.length === 0 ? (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            Tidak ada jam kosong pada tanggal ini. Silakan pilih tanggal lain
            atau unit kendaraan lain.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {availability.freeSlots.map((slot) => {
              const isSelected =
                activeStartTime === slot.start && activeEndTime === slot.end;
              return (
                <Button
                  key={`${slot.start}-${slot.end}`}
                  type="button"
                  size="sm"
                  variant={isSelected ? 'default' : 'outline'}
                  onClick={() => onSelectSlot(slot)}
                  className={cn(
                    'h-8 gap-1.5 text-xs',
                    !isSelected &&
                      'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800'
                  )}
                >
                  <CalendarCheck2 className="h-3.5 w-3.5" />
                  {slot.label}
                </Button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}