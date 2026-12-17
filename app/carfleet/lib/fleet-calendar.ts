import { BusyInterval, DayAvailability, TimeSlot } from "../types/fleet";

const DAY_START_MIN = 6 * 60;  // 06:00
const DAY_END_MIN = 21 * 60;   // 21:00
const MIN_FREE_SLOT_MIN = 60;  // Minimal 1 jam kosong agar bisa dipinjam

const PENDING_STATUS_REGEX =
  /^(PENDING|PENDING_APPROVAL|PENDING_ALTERNATIVE|WAITING_APPROVAL|REQUESTED|SUBMITTED|MENUNGGU)/i;

function isPendingInterval(item: BusyInterval): boolean {
  if (item.isPending === true) return true;
  const status = (item.status ?? '').trim().toUpperCase();
  if (status) {
    return PENDING_STATUS_REGEX.test(status);
  }
  const title = (item.title ?? '').trim();
  return /\[pending\]|\(pending\)|\bmenunggu\s+(persetujuan|approval)\b|\bbelum\s+disetujui\b/i.test(
    title
  );
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMonthParam(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function computeDayAvailability(
  dateKey: string,
  intervals: BusyInterval[]
): DayAvailability {
  const safeIntervals = Array.isArray(intervals) ? intervals : [];
  const dayStartDate = new Date(`${dateKey}T00:00:00`);
  const dayEndDate = new Date(`${dateKey}T23:59:59`);

  type EnrichedSlot = BusyInterval & {
    startMin: number;
    endMin: number;
    startTime: string;
    endTime: string;
  };

  const dayBusy: EnrichedSlot[] = [];
  const dayPending: EnrichedSlot[] = [];

  for (const item of safeIntervals) {
    if (!item?.startAt || !item?.endAt) continue;

    const normalizedStatus = (item.status ?? '').trim().toUpperCase();
    if (normalizedStatus === 'REJECTED' || normalizedStatus === 'CANCELLED') {
      continue;
    }

    const start = new Date(item.startAt);
    const end = new Date(item.endAt);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue;
    if (end <= dayStartDate || start >= dayEndDate) continue;

    const clampedStart = start < dayStartDate ? dayStartDate : start;
    const clampedEnd = end > dayEndDate ? dayEndDate : end;

    const startMin = clampedStart.getHours() * 60 + clampedStart.getMinutes();
    const endMin =
      clampedEnd.getHours() === 23 && clampedEnd.getMinutes() === 59
        ? DAY_END_MIN
        : clampedEnd.getHours() * 60 + clampedEnd.getMinutes();

    if (endMin <= startMin) continue;

    const enriched: EnrichedSlot = {
      ...item,
      startMin,
      endMin,
      startTime: minutesToTime(startMin),
      endTime: minutesToTime(endMin),
    };

    if (isPendingInterval(item)) {
      dayPending.push(enriched);
    } else {
      dayBusy.push(enriched);
    }
  }

  dayBusy.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  dayPending.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  const busySlots = dayBusy.map(({ startMin: _s, endMin: _e, ...rest }) => rest);
  const pendingSlots = dayPending.map(
    ({ startMin: _s, endMin: _e, ...rest }) => rest
  );

  if (dayBusy.length === 0) {
    return {
      date: dateKey,
      status: 'AVAILABLE',
      busySlots: [],
      pendingSlots,
      freeSlots: [
        {
          start: minutesToTime(DAY_START_MIN),
          end: minutesToTime(DAY_END_MIN),
          label: '06:00 - 21:00 (Seharian)',
        },
      ],
    };
  }

  const hasFullMaintenance = dayBusy.some(
    (b) =>
      b.type === 'MAINTENANCE' &&
      b.startMin <= DAY_START_MIN + 60 &&
      b.endMin >= DAY_END_MIN - 60
  );

  // Gabungkan interval sibuk yang saling tumpang tindih
  const sorted = [...dayBusy]
    .map((b) => ({
      start: Math.max(DAY_START_MIN, b.startMin),
      end: Math.min(DAY_END_MIN, b.endMin),
    }))
    .filter((b) => b.end > b.start)
    .sort((a, b) => a.start - b.start);

  const merged: Array<{ start: number; end: number }> = [];
  for (const seg of sorted) {
    const last = merged[merged.length - 1];
    if (!last || seg.start > last.end) {
      merged.push({ ...seg });
    } else {
      last.end = Math.max(last.end, seg.end);
    }
  }

  // Hitung celah jam kosong (free slots)
  const freeSlots: TimeSlot[] = [];
  let cursor = DAY_START_MIN;

  for (const seg of merged) {
    if (seg.start - cursor >= MIN_FREE_SLOT_MIN) {
      const s = minutesToTime(cursor);
      const e = minutesToTime(seg.start);
      freeSlots.push({ start: s, end: e, label: `${s} - ${e}` });
    }
    cursor = Math.max(cursor, seg.end);
  }

  if (DAY_END_MIN - cursor >= MIN_FREE_SLOT_MIN) {
    const s = minutesToTime(cursor);
    const e = minutesToTime(DAY_END_MIN);
    freeSlots.push({ start: s, end: e, label: `${s} - ${e}` });
  }

  const status = hasFullMaintenance
    ? 'MAINTENANCE'
    : freeSlots.length === 0
      ? 'FULL'
      : 'PARTIAL';

  return {
    date: dateKey,
    status,
    busySlots,
    pendingSlots,
    freeSlots,
  };
}

export function hasTimeConflict(
  busySlots: DayAvailability['busySlots'],
  startTime: string,
  endTime: string
): BusyInterval | null {
  const reqStart = timeToMinutes(startTime);
  const reqEnd = timeToMinutes(endTime);
  if (reqEnd <= reqStart) return null;

  for (const slot of busySlots) {
    const slotStart = timeToMinutes(slot.startTime);
    const slotEnd = timeToMinutes(slot.endTime);
    if (reqStart < slotEnd && reqEnd > slotStart) {
      return slot;
    }
  }
  return null;
}

export function buildMonthGrid(year: number, monthIndex: number): Date[] {
  const firstDay = new Date(year, monthIndex, 1);
  // Mulai hari Senin (Sen = 0 ... Min = 6)
  const startOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(year, monthIndex, 1 - startOffset);

  return Array.from({ length: 42 }, (_, idx) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + idx);
    return d;
  });
}