'use client';

import { useCallback, useEffect, useState } from 'react';
import { BusyInterval } from '../../types/fleet';

export function useVehicleAvailability(
  vehicleId: string | null,
  month: string // "YYYY-MM"
) {
  const [intervals, setIntervals] = useState<BusyInterval[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchAvailability = useCallback(async () => {
    if (!vehicleId) {
      setIntervals([]);
      return;
    }

    try {
      setIsLoading(true);
      const res = await fetch(
        `/api/fleet/vehicles/${vehicleId}/availability?month=${encodeURIComponent(month)}`,
        { cache: 'no-store' }
      );
      if (!res.ok) {
        setIntervals([]);
        return;
      }
      const data = await res.json();
      setIntervals(Array.isArray(data) ? data : data.intervals ?? []);
    } catch {
      setIntervals([]);
    } finally {
      setIsLoading(false);
    }
  }, [vehicleId, month]);

  useEffect(() => {
    fetchAvailability();
  }, [fetchAvailability]);

  return { intervals, isLoading, refresh: fetchAvailability };
}