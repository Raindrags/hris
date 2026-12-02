'use client';

import { useCallback, useEffect, useState } from 'react';
import { Vehicle } from '../../types/fleet';

export function useVehicles() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchVehicles = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await fetch('/api/fleet/vehicles', { cache: 'no-store' });
      if (!res.ok) throw new Error('Gagal memuat daftar kendaraan');
      const data = await res.json();
      setVehicles(Array.isArray(data) ? data : data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  return { vehicles, isLoading, error, refresh: fetchVehicles };
}