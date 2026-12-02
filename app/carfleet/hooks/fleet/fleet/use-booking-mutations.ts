'use client';

import { CreateBookingPayload } from '@/app/carfleet/types/fleet';
import { useState } from 'react';

export function useCreateBooking() {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const createBooking = async (payload: CreateBookingPayload) => {
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/fleet/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Gagal mengajukan booking kendaraan');
      }
      return data;
    } finally {
      setIsSubmitting(false);
    }
  };

  return { createBooking, isSubmitting };
}