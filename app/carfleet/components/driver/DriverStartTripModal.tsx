"use client";

import { useEffect, useState } from "react";
import { Navigation } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  DriverBookingItem,
  StartTripPayload,
} from "@/app/carfleet/types/driver-fleet";

interface DriverStartTripModalProps {
  booking: DriverBookingItem | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (bookingId: string, payload: StartTripPayload) => Promise<boolean>;
}

export function DriverStartTripModal({
  booking,
  submitting,
  onClose,
  onSubmit,
}: DriverStartTripModalProps) {
  const defaultKm = booking?.startKm ?? booking?.vehicle?.currentKm ?? 0;
  const [startKm, setStartKm] = useState<string>(String(defaultKm));

  useEffect(() => {
    if (booking) {
      const autoKm = booking.startKm ?? booking.vehicle?.currentKm ?? 0;
      setStartKm(String(autoKm));
    }
  }, [booking]);

  if (!booking) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedKm = Number(startKm);
    await onSubmit(booking.id, {
      startKm: Number.isNaN(parsedKm) ? defaultKm : parsedKm,
    });
  };

  return (
    <Dialog open={Boolean(booking)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Navigation className="h-4 w-4 text-indigo-600" />
            Mulai Perjalanan — {booking.code || booking.id}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {booking.destination} •{" "}
            {booking.vehicle
              ? `${booking.vehicle.name} (${booking.vehicle.plateNumber})`
              : "Kendaraan Operasional"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            Odometer awal sudah otomatis terisi dari pemakaian terakhir. Ubah
            hanya jika ada selisih di dashboard mobil.
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="driver-start-km"
              className="text-xs font-semibold text-slate-700"
            >
              Odometer Awal (opsional koreksi)
            </Label>
            <Input
              id="driver-start-km"
              type="number"
              min={0}
              value={startKm}
              onChange={(e) => setStartKm(e.target.value)}
              className="rounded-xl text-sm font-bold"
              required
            />
          </div>

          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl text-xs"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 text-xs font-bold hover:bg-indigo-700"
            >
              {submitting ? "Memproses..." : "Berangkat Sekarang"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}