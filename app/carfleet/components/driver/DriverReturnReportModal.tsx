"use client";

import { useEffect, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { toast } from "sonner";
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
import { Textarea } from "@/components/ui/textarea";
import type {
  DriverBookingItem,
  ReturnReportPayload,
} from "@/app/carfleet/types/driver-fleet";

interface DriverReturnReportModalProps {
  booking: DriverBookingItem | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (
    bookingId: string,
    payload: ReturnReportPayload,
  ) => Promise<boolean>;
}

function formatKm(val: number | null | undefined): string {
  if (val === null || val === undefined) return "-";
  return `${Number(val).toLocaleString("id-ID")} km`;
}

function formatRupiah(val: number | null | undefined): string {
  const num = Number(val) || 0;
  return `Rp ${num.toLocaleString("id-ID")}`;
}

export function DriverReturnReportModal({
  booking,
  submitting,
  onClose,
  onSubmit,
}: DriverReturnReportModalProps) {
  const startKm = booking?.startKm ?? booking?.vehicle?.currentKm ?? 0;
  const startFuelBar = booking?.vehicle?.currentFuelBar ?? 6;
  const startEtoll = booking?.vehicle?.etollBalance ?? 0;

  const [endKm, setEndKm] = useState<string>(String(startKm));
  const [endFuelBar, setEndFuelBar] = useState<string>(
    String(Math.max(0, startFuelBar - 1)),
  );
  const [fuelBarDiff, setFuelBarDiff] = useState<string>(
    String(Math.max(0, startFuelBar - 1) - startFuelBar),
  );
  const [fuelCost, setFuelCost] = useState<string>("");
  const [remainingEtoll, setRemainingEtoll] = useState<string>(
    String(startEtoll),
  );
  const [etollCost, setEtollCost] = useState<string>("0");
  const [returnCondition, setReturnCondition] = useState<string>(
    "Baik, bersih, tidak ada kerusakan.",
  );

  useEffect(() => {
    if (!booking) return;
    const initKm = booking.startKm ?? booking.vehicle?.currentKm ?? 0;
    const initBar = booking.vehicle?.currentFuelBar ?? 6;
    const initEtoll = booking.vehicle?.etollBalance ?? 0;
    const suggestedEndBar = Math.max(0, initBar - 1);

    setEndKm(String(initKm));
    setEndFuelBar(String(suggestedEndBar));
    setFuelBarDiff(String(suggestedEndBar - initBar));
    setFuelCost("");
    setRemainingEtoll(String(initEtoll));
    setEtollCost("0");
    setReturnCondition("Baik, bersih, tidak ada kerusakan.");
  }, [booking]);

  if (!booking) return null;

  const handleEndFuelBarChange = (val: string) => {
    setEndFuelBar(val);
    if (val.trim() === "") return;
    const num = Number(val);
    if (!Number.isNaN(num)) {
      setFuelBarDiff(String(num - startFuelBar));
    }
  };

  const handleRemainingEtollChange = (val: string) => {
    setRemainingEtoll(val);
    if (val.trim() === "") return;
    const rem = Number(val);
    if (!Number.isNaN(rem) && startEtoll >= rem) {
      setEtollCost(String(startEtoll - rem));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedEndKm = Number(endKm);
    const parsedFuelDiff = Number(fuelBarDiff);
    const parsedRemainingEtoll = Number(remainingEtoll);

    if (Number.isNaN(parsedEndKm) || parsedEndKm < startKm) {
      toast.error(
        `KM akhir (${endKm}) tidak boleh lebih kecil dari KM awal (${startKm})!`,
      );
      return;
    }

    if (fuelBarDiff.trim() === "" || Number.isNaN(parsedFuelDiff)) {
      toast.error("Selisih bar BBM wajib diisi (contoh: -2, 0, atau 2).");
      return;
    }

    if (
      remainingEtoll.trim() === "" ||
      Number.isNaN(parsedRemainingEtoll) ||
      parsedRemainingEtoll < 0
    ) {
      toast.error("Sisa E-Tol wajib diisi dengan angka valid.");
      return;
    }

    if (!returnCondition.trim()) {
      toast.error("Kondisi terakhir kendaraan wajib diisi.");
      return;
    }

    await onSubmit(booking.id, {
      endKm: parsedEndKm,
      fuelBarDiff: parsedFuelDiff,
      endFuelBar: endFuelBar.trim() === "" ? null : Number(endFuelBar),
      fuelCost: fuelCost.trim() === "" ? null : Number(fuelCost),
      remainingEtoll: parsedRemainingEtoll,
      etollCost: etollCost.trim() === "" ? null : Number(etollCost),
      returnCondition: returnCondition.trim(),
    });
  };

  return (
    <Dialog open={Boolean(booking)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <ClipboardCheck className="h-4 w-4 text-emerald-600" />
            Laporan Pengembalian — {booking.code || booking.id}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {booking.destination} •{" "}
            {booking.vehicle
              ? `${booking.vehicle.name} (${booking.vehicle.plateNumber})`
              : "Kendaraan Operasional"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Ringkasan Referensi Awal Kendaraan */}
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div>
              <span className="block text-[11px] text-slate-400">KM Awal</span>
              <span className="font-bold text-slate-900">
                {formatKm(startKm)}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-400">
                Bar BBM Awal
              </span>
              <span className="font-bold text-slate-900">
                {startFuelBar} / 8 bar
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-400">
                Saldo E-Tol Awal
              </span>
              <span className="font-bold text-slate-900">
                {formatRupiah(startEtoll)}
              </span>
            </div>
          </div>

          {/* Kilometer Akhir */}
          <div className="space-y-1.5">
            <Label
              htmlFor="ret-end-km"
              className="text-xs font-semibold text-slate-700"
            >
              Kilometer Akhir (endKm) *
            </Label>
            <Input
              id="ret-end-km"
              type="number"
              min={startKm}
              value={endKm}
              onChange={(e) => setEndKm(e.target.value)}
              className="rounded-xl text-sm font-bold"
              required
            />
          </div>

          {/* Bar BBM Akhir & Selisih Bar BBM */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="ret-end-bar"
                className="text-xs font-semibold text-slate-700"
              >
                Bar BBM Akhir (Skala 0–8)
              </Label>
              <Input
                id="ret-end-bar"
                type="number"
                min={0}
                max={8}
                step={1}
                value={endFuelBar}
                onChange={(e) => handleEndFuelBarChange(e.target.value)}
                className="rounded-xl text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label
                htmlFor="ret-fuel-diff"
                className="text-xs font-semibold text-slate-700"
              >
                Selisih Bar BBM (bar) *
              </Label>
              <Input
                id="ret-fuel-diff"
                type="number"
                min={-8}
                max={8}
                step={1}
                value={fuelBarDiff}
                onChange={(e) => setFuelBarDiff(e.target.value)}
                placeholder="Contoh: -2, 0, atau 3"
                className="rounded-xl text-sm font-bold"
                required
              />
              <p className="text-[10px] text-slate-400">
                Negatif jika berkurang (cth: -2), positif jika bertambah (cth:
                +2).
              </p>
            </div>
          </div>

          {/* Biaya Pengisian BBM (Opsional) */}
          <div className="space-y-1.5">
            <Label
              htmlFor="ret-fuel-cost"
              className="text-xs font-semibold text-slate-700"
            >
              Biaya Pengisian BBM (Rp){" "}
              <span className="font-normal text-slate-400">
                (boleh dikosongkan)
              </span>
            </Label>
            <Input
              id="ret-fuel-cost"
              type="number"
              min={0}
              value={fuelCost}
              onChange={(e) => setFuelCost(e.target.value)}
              placeholder="Kosongkan jika tidak mengisi BBM"
              className="rounded-xl text-sm"
            />
          </div>

          {/* Sisa E-Tol & Biaya E-Tol Terpakai */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="ret-etoll-rem"
                className="text-xs font-semibold text-slate-700"
              >
                Sisa E-Tol (Rp) *
              </Label>
              <Input
                id="ret-etoll-rem"
                type="number"
                min={0}
                value={remainingEtoll}
                onChange={(e) => handleRemainingEtollChange(e.target.value)}
                placeholder="Contoh: 225000"
                className="rounded-xl text-sm font-semibold"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label
                htmlFor="ret-etoll-used"
                className="text-xs font-semibold text-slate-700"
              >
                Biaya E-Tol Terpakai (Rp){" "}
                <span className="font-normal text-slate-400">(opsional)</span>
              </Label>
              <Input
                id="ret-etoll-used"
                type="number"
                min={0}
                value={etollCost}
                onChange={(e) => setEtollCost(e.target.value)}
                placeholder="Otomatis dari selisih saldo"
                className="rounded-xl text-sm"
              />
            </div>
          </div>

          {/* Kondisi Terakhir Kendaraan */}
          <div className="space-y-1.5">
            <Label
              htmlFor="ret-condition"
              className="text-xs font-semibold text-slate-700"
            >
              Kondisi Terakhir Kendaraan *
            </Label>
            <Textarea
              id="ret-condition"
              rows={2}
              value={returnCondition}
              onChange={(e) => setReturnCondition(e.target.value)}
              placeholder="Contoh: Baik, bodi aman, kabin bersih"
              className="rounded-xl text-sm"
              required
            />
          </div>

          <DialogFooter className="gap-2 pt-2 sm:justify-end">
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
              className="rounded-xl bg-emerald-600 text-xs font-bold hover:bg-emerald-700"
            >
              {submitting ? "Menyimpan..." : "Simpan & Selesaikan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}