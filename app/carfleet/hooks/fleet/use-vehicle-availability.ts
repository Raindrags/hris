'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BusyInterval } from '../../types/fleet';

function normalizeAvailabilityResponse(data: unknown): BusyInterval[] {
  const rawList: BusyInterval[] = [];

  if (Array.isArray(data)) {
    rawList.push(...(data as BusyInterval[]));
  } else if (data && typeof data === 'object') {
    const payload = data as {
      intervals?: unknown;
      data?: unknown;
      pendingIntervals?: unknown;
      pendingBookings?: unknown;
    };

    const mainItems = Array.isArray(payload.intervals)
      ? payload.intervals
      : Array.isArray(payload.data)
        ? payload.data
        : [];
    rawList.push(...(mainItems as BusyInterval[]));

    const extraPending = [
      ...(Array.isArray(payload.pendingIntervals)
        ? payload.pendingIntervals
        : []),
      ...(Array.isArray(payload.pendingBookings)
        ? payload.pendingBookings
        : []),
    ];

    for (const item of extraPending) {
      if (item && typeof item === 'object') {
        rawList.push({
          ...(item as BusyInterval),
          isPending: true,
        });
      }
    }
  }

  const seen = new Set<string>();
  return rawList.filter((item) => {
    if (!item?.startAt || !item?.endAt) return false;
    const key = `${item.id ?? ''}-${item.type ?? ''}-${item.startAt}-${item.endAt}-${item.status ?? ''}-${item.isPending ? 'P' : 'C'}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function useVehicleAvailability(
  vehicleId: string | null,
  month: string // "YYYY-MM"
) {
  const [intervals, setIntervals] = useState<BusyInterval[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const requestIdRef = useRef(0);

  const fetchAvailability = useCallback(async () => {
    const currentRequestId = ++requestIdRef.current;

    if (!vehicleId) {
      setIntervals([]);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const res = await fetch(
        `/api/fleet/vehicles/${vehicleId}/availability?month=${encodeURIComponent(month)}`,
        { cache: 'no-store' }
      );
      if (currentRequestId !== requestIdRef.current) return;

      if (!res.ok) {
        setIntervals([]);
        return;
      }

      const data = await res.json();
      if (currentRequestId !== requestIdRef.current) return;

      setIntervals(normalizeAvailabilityResponse(data));
    } catch {
      if (currentRequestId === requestIdRef.current) {
        setIntervals([]);
      }
    } finally {
      if (currentRequestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [vehicleId, month]);

  useEffect(() => {
    fetchAvailability();
  }, [fetchAvailability]);

  return { intervals, isLoading, refresh: fetchAvailability };
}