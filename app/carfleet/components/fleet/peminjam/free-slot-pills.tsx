'use client';

import { useMemo } from 'react';
import {
  CalendarCheck2,
  Clock,
  Hourglass,
  Lock,
  MapPin,
  User,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { DayAvailability, TimeSlot } from '@/app/carfleet/types/fleet';

export interface BookingSlotDetail {
  id: string;
  title?: string;
  startTime: string;
  endTime: string;
  status?: string | null;
  type?: string | null;
  recordType?: string | null;
  destination?: string | null;
  purpose?: string | null;
  picName?: string | null;
  borrowerName?: string | null;
  requesterName?: string | null;
  isPending?: boolean;
}

interface ExtendedDayAvailability
  extends Omit<DayAvailability, 'busySlots' | 'pendingSlots'> {
  busySlots: BookingSlotDetail[];
  pendingSlots?: BookingSlotDetail[];
}

interface FreeSlotPillsProps {
  selectedDate: string;
  availability: DayAvailability | null;
  activeStartTime: string;
  activeEndTime: string;
  onSelectSlot: (slot: TimeSlot) => void;
  pendingSlots?: BookingSlotDetail[];
}

const PENDING_STATUS_REGEX =
  /^(PENDING|PENDING_APPROVAL|PENDING_ALTERNATIVE|WAITING_APPROVAL|REQUESTED|SUBMITTED|MENUNGGU)/i;

const MAINTENANCE_TYPE_REGEX = /(MAINTENANCE|SERVIS|PERBAIKAN|PAJAK)/i;
const ROUTINE_TYPE_REGEX = /(ROUTINE|SHUTTLE)/i;
const KEY_HANDED_OVER_STATUS_REGEX = /(KEY_HANDED_OVER|KUNCI_DISERAHKAN)/i;
const IN_USE_STATUS_REGEX = /(IN_USE|ON_TRIP|ONGOING|DIGUNAKAN)/i;

function parseTimeToMinutes(time?: string | null): number | null {
  if (!time) return null;
  const match = time.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (Number.isNaN(hh) || Number.isNaN(mm) || mm < 0 || mm > 59) return null;
  if (hh < 0 || hh > 24 || (hh === 24 && mm > 0)) return null;
  return hh * 60 + mm;
}

function isTimeOverlapping(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const a1 = parseTimeToMinutes(startA);
  const a2 = parseTimeToMinutes(endA);
  const b1 = parseTimeToMinutes(startB);
  const b2 = parseTimeToMinutes(endB);
  if (a1 === null || a2 === null || b1 === null || b2 === null) return false;
  return a1 < b2 && b1 < a2;
}

function isPendingSlot(slot: BookingSlotDetail): boolean {
  if (typeof slot.isPending === 'boolean') return slot.isPending;
  const status = (slot.status ?? '').trim().toUpperCase();
  if (status) {
    return PENDING_STATUS_REGEX.test(status);
  }
  const title = (slot.title ?? '').trim();
  return /\[pending\]|\(pending\)|\bmenunggu\s+(persetujuan|approval)\b|\bbelum\s+disetujui\b/i.test(
    title
  );
}

function dedupeAndSortSlots(slots: BookingSlotDetail[]): BookingSlotDetail[] {
  const seen = new Set<string>();
  const result: BookingSlotDetail[] = [];

  for (const slot of slots) {
    const key = `${slot.id}-${slot.startTime}-${slot.endTime}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(slot);
  }

  return result.sort((a, b) => {
    const minA = parseTimeToMinutes(a.startTime) ?? 0;
    const minB = parseTimeToMinutes(b.startTime) ?? 0;
    if (minA !== minB) return minA - minB;
    return a.endTime.localeCompare(b.endTime);
  });
}

function cleanPendingPrefix(title: string): string {
  return title
    .replace(/^\[(pending|menunggu[^\]]*)\]\s*/i, '')
    .replace(/^\((pending|menunggu[^)]*)\)\s*/i, '')
    .trim();
}

function getSlotDisplayInfo(slot: BookingSlotDetail, pending: boolean) {
  const rawTitle = (slot.title ?? '').trim();
  const cleanedTitle = pending ? cleanPendingPrefix(rawTitle) : rawTitle;
  const rawDestination = (slot.destination ?? '').trim();
  const rawPurpose = (slot.purpose ?? '').trim();

  const requesterName =
    slot.picName?.trim() ||
    slot.borrowerName?.trim() ||
    slot.requesterName?.trim() ||
    '';

  const isTitleDuplicateOfDestinationAndRequester =
    Boolean(rawDestination) &&
    Boolean(cleanedTitle) &&
    Boolean(requesterName) &&
    cleanedTitle.toLowerCase() ===
      `${rawDestination} (${requesterName})`.toLowerCase();

  const primaryText = rawDestination || cleanedTitle || '-';
  let secondaryText = '';

  if (rawDestination) {
    if (
      rawPurpose &&
      rawPurpose.toLowerCase() !== rawDestination.toLowerCase()
    ) {
      secondaryText = rawPurpose;
    } else if (
      cleanedTitle &&
      cleanedTitle.toLowerCase() !== rawDestination.toLowerCase() &&
      !isTitleDuplicateOfDestinationAndRequester
    ) {
      secondaryText = cleanedTitle;
    }
  } else if (
    rawPurpose &&
    rawPurpose.toLowerCase() !== cleanedTitle.toLowerCase()
  ) {
    secondaryText = rawPurpose;
  }

  const typeKey = `${slot.type ?? ''} ${slot.recordType ?? ''} ${slot.status ?? ''}`;

  if (pending) {
    const isAlternative = (slot.status ?? '')
      .toUpperCase()
      .includes('ALTERNATIVE');
    return {
      labelPrefix: 'Tujuan:',
      primaryText,
      secondaryText,
      requesterName,
      statusLabel: isAlternative ? 'Pending Alternatif' : 'Belum Disetujui',
      statusClassName: 'border-amber-300 bg-amber-100 text-amber-900',
    };
  }

  if (MAINTENANCE_TYPE_REGEX.test(typeKey)) {
    return {
      labelPrefix: 'Keterangan:',
      primaryText,
      secondaryText,
      requesterName,
      statusLabel: 'Maintenance',
      statusClassName: 'border-rose-200 bg-rose-50 text-rose-700',
    };
  }

  if (ROUTINE_TYPE_REGEX.test(typeKey)) {
    return {
      labelPrefix: 'Rute:',
      primaryText,
      secondaryText,
      requesterName,
      statusLabel: 'Jadwal Rutin',
      statusClassName: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    };
  }

  if (KEY_HANDED_OVER_STATUS_REGEX.test(typeKey)) {
    return {
      labelPrefix: 'Tujuan:',
      primaryText,
      secondaryText,
      requesterName,
      statusLabel: 'Kunci Diserahkan',
      statusClassName: 'border-rose-200 bg-rose-50 text-rose-700',
    };
  }

  if (IN_USE_STATUS_REGEX.test(typeKey)) {
    return {
      labelPrefix: 'Tujuan:',
      primaryText,
      secondaryText,
      requesterName,
      statusLabel: 'Sedang Dipakai',
      statusClassName: 'border-rose-200 bg-rose-50 text-rose-700',
    };
  }

  return {
    labelPrefix: 'Tujuan:',
    primaryText,
    secondaryText,
    requesterName,
    statusLabel: 'Disetujui',
    statusClassName: 'border-rose-200 bg-rose-50 text-rose-700',
  };
}

export function FreeSlotPills({
  selectedDate,
  availability,
  activeStartTime,
  activeEndTime,
  onSelectSlot,
  pendingSlots: pendingSlotsProp,
}: FreeSlotPillsProps) {
  const formattedDate = useMemo(() => {
    if (!selectedDate) return 'Belum ada tanggal dipilih';
    const parsed = new Date(`${selectedDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return selectedDate;
    return parsed.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, [selectedDate]);

  const { confirmedSlots, pendingSlots } = useMemo(() => {
    const extAvailability =
      availability as unknown as ExtendedDayAvailability | null;
    const rawBusy = Array.isArray(extAvailability?.busySlots)
      ? extAvailability.busySlots
      : [];
    const rawPendingFromAvailability = Array.isArray(
      extAvailability?.pendingSlots
    )
      ? extAvailability.pendingSlots
      : [];
    const rawPendingFromProp = Array.isArray(pendingSlotsProp)
      ? pendingSlotsProp
      : [];

    const confirmedList: BookingSlotDetail[] = [];
    const pendingList: BookingSlotDetail[] = [
      ...rawPendingFromAvailability,
      ...rawPendingFromProp,
    ];

    for (const slot of rawBusy) {
      if (isPendingSlot(slot)) {
        pendingList.push(slot);
      } else {
        confirmedList.push(slot);
      }
    }

    return {
      confirmedSlots: dedupeAndSortSlots(confirmedList),
      pendingSlots: dedupeAndSortSlots(pendingList),
    };
  }, [availability, pendingSlotsProp]);

  const hasPendingOverlap = useMemo(() => {
    if (!availability || pendingSlots.length === 0) return false;
    return availability.freeSlots.some((freeSlot) =>
      pendingSlots.some((pending) =>
        isTimeOverlapping(
          freeSlot.start,
          freeSlot.end,
          pending.startTime,
          pending.endTime
        )
      )
    );
  }, [availability, pendingSlots]);

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-slate-900">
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

      {/* Daftar Jadwal Sudah Disetujui / Terisi */}
      {confirmedSlots.length > 0 && (
        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Lock className="h-3.5 w-3.5 text-rose-500" />
            Sudah Terisi ({confirmedSlots.length}):
          </p>
          <div className="space-y-2">
            {confirmedSlots.map((slot) => {
              const info = getSlotDisplayInfo(slot, false);
              return (
                <div
                  key={`${slot.id}-${slot.startTime}-${slot.endTime}`}
                  className="space-y-1.5 rounded-lg border border-rose-100 bg-white px-3 py-2.5 text-xs shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                      <Clock className="h-3 w-3 shrink-0" />
                      {slot.startTime} - {slot.endTime}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        'h-5 px-1.5 text-[10px] font-semibold',
                        info.statusClassName
                      )}
                    >
                      {info.statusLabel}
                    </Badge>
                  </div>

                  <div className="flex items-start gap-1.5 text-slate-800">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold text-slate-900">
                        <span className="font-medium text-slate-500">
                          {info.labelPrefix}{' '}
                        </span>
                        {info.primaryText}
                      </p>
                      {info.secondaryText && (
                        <p className="mt-0.5 break-words text-[11px] text-slate-500">
                          {info.secondaryText}
                        </p>
                      )}
                    </div>
                  </div>

                  {info.requesterName && (
                    <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <User className="h-3 w-3 shrink-0" />
                      <span className="truncate">{info.requesterName}</span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Daftar Pengajuan Booking Belum Disetujui */}
      {pendingSlots.length > 0 && (
        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
            <Hourglass className="h-3.5 w-3.5 text-amber-600" />
            Pengajuan Booking — Belum Disetujui ({pendingSlots.length}):
          </p>
          <div className="space-y-2">
            {pendingSlots.map((slot) => {
              const info = getSlotDisplayInfo(slot, true);
              return (
                <div
                  key={`pending-${slot.id}-${slot.startTime}-${slot.endTime}`}
                  className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2.5 text-xs shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-100/90 px-2 py-0.5 font-semibold text-amber-900">
                      <Clock className="h-3 w-3 shrink-0" />
                      {slot.startTime} - {slot.endTime}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        'h-5 px-1.5 text-[10px] font-semibold',
                        info.statusClassName
                      )}
                    >
                      {info.statusLabel}
                    </Badge>
                  </div>

                  <div className="flex items-start gap-1.5 text-slate-800">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold text-slate-900">
                        <span className="font-medium text-slate-600">
                          {info.labelPrefix}{' '}
                        </span>
                        {info.primaryText}
                      </p>
                      {info.secondaryText && (
                        <p className="mt-0.5 break-words text-[11px] text-slate-600">
                          {info.secondaryText}
                        </p>
                      )}
                    </div>
                  </div>

                  {info.requesterName && (
                    <p className="flex items-center gap-1.5 text-[11px] text-slate-600">
                      <User className="h-3 w-3 shrink-0" />
                      <span className="truncate">{info.requesterName}</span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-amber-700/90">
            Pengajuan di atas masih menunggu persetujuan Admin GA. Anda tetap
            dapat mengajukan booking pada jam yang sama — Admin GA akan
            menentukan prioritas berdasarkan tingkat kepentingan.
          </p>
        </div>
      )}

      {/* Pill Slot Jam Kosong yang Bisa Diklik */}
      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Clock className="h-3.5 w-3.5 text-emerald-600" />
          Pilih Cepat Slot Jam Kosong:
        </p>

        {!availability || availability.freeSlots.length === 0 ? (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            Tidak ada jam kosong pada tanggal ini. Silakan pilih tanggal lain
            atau unit kendaraan lain.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {availability.freeSlots.map((slot) => {
                const isSelected =
                  activeStartTime === slot.start && activeEndTime === slot.end;
                const overlappingPending = pendingSlots.filter((pending) =>
                  isTimeOverlapping(
                    slot.start,
                    slot.end,
                    pending.startTime,
                    pending.endTime
                  )
                );
                const pendingTooltip =
                  overlappingPending.length > 0
                    ? `Ada pengajuan belum disetujui: ${overlappingPending
                        .map((p) => {
                          const dest = p.destination?.trim() || p.title || '-';
                          return `${p.startTime}-${p.endTime} (${dest})`;
                        })
                        .join(', ')}`
                    : undefined;

                return (
                  <Button
                    key={`${slot.start}-${slot.end}`}
                    type="button"
                    size="sm"
                    variant={isSelected ? 'default' : 'outline'}
                    onClick={() => onSelectSlot(slot)}
                    title={pendingTooltip}
                    className={cn(
                      'h-8 gap-1.5 text-xs',
                      !isSelected &&
                        'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800'
                    )}
                  >
                    <CalendarCheck2 className="h-3.5 w-3.5" />
                    <span>{slot.label}</span>
                    {overlappingPending.length > 0 && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-amber-500"
                        aria-hidden="true"
                      />
                    )}
                  </Button>
                );
              })}
            </div>

            {hasPendingOverlap && (
              <p className="flex items-center gap-1.5 text-[11px] text-amber-700">
                <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                Slot bertanda titik kuning beririsan dengan pengajuan booking
                yang belum disetujui (tetap dapat dipilih; Admin GA akan
                menentukan prioritas).
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}