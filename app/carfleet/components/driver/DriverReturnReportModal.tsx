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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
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
  const maxFuelBar =
    (booking?.vehicle as { maxFuelBar?: number } | null | undefined)
      ?.maxFuelBar ?? 8;
  const startFuelBar = Math.min(
    booking?.vehicle?.currentFuelBar ?? Math.ceil(maxFuelBar / 2),
    maxFuelBar,
  );
  const startEtoll = booking?.vehicle?.etollBalance ?? 0;

  const [endKm, setEndKm] = useState<string>(String(startKm));
  const [endFuelBar, setEndFuelBar] = useState<string>(
    String(Math.max(0, startFuelBar - 1)),
  );
  const [fuelBarDiff, setFuelBarDiff] = useState<string>(
    String(Math.max(0, startFuelBar - 1) - startFuelBar),
  );
  const [fuelCost, setFuelCost] = useState<string>("");
  const [useEtoll, setUseEtoll] = useState<boolean>(false);
  const [usedEtollInput, setUsedEtollInput] = useState<string>("");
  const [etollTopupInput, setEtollTopupInput] = useState<string>("");
  const [returnCondition, setReturnCondition] = useState<string>(
    "Baik, bersih, tidak ada kerusakan.",
  );

  useEffect(() => {
    if (!booking) return;
    const initKm = booking.startKm ?? booking.vehicle?.currentKm ?? 0;
    const initMaxBar =
      (booking.vehicle as { maxFuelBar?: number } | null | undefined)
        ?.maxFuelBar ?? 8;
    const initBar = Math.min(
      booking.vehicle?.currentFuelBar ?? Math.ceil(initMaxBar / 2),
      initMaxBar,
    );
    const suggestedEndBar = Math.max(0, initBar - 1);

    setEndKm(String(initKm));
    setEndFuelBar(String(suggestedEndBar));
    setFuelBarDiff(String(suggestedEndBar - initBar));
    setFuelCost("");
    setUseEtoll(false);
    setUsedEtollInput("");
    setEtollTopupInput("");
    setReturnCondition("Baik, bersih, tidak ada kerusakan.");
  }, [booking]);

  if (!booking) return null;

  const parsedUsedEtoll = useEtoll
    ? Math.max(0, Number(usedEtollInput) || 0)
    : 0;
  const parsedEtollTopup = useEtoll
    ? Math.max(0, Number(etollTopupInput) || 0)
    : 0;
  const availableEtollBalance = startEtoll + parsedEtollTopup;
  const calculatedRemainingEtoll = useEtoll
    ? Math.max(0, availableEtollBalance - parsedUsedEtoll)
    : startEtoll;
  const isEtollOverBalance =
    useEtoll && parsedUsedEtoll > availableEtollBalance;

  const handleEndFuelBarChange = (val: string) => {
    setEndFuelBar(val);
    if (val.trim() === "") return;
    const num = Number(val);
    if (!Number.isNaN(num)) {
      setFuelBarDiff(String(num - startFuelBar));
    }
  };

  const handleToggleUseEtoll = (checked: boolean) => {
    setUseEtoll(checked);
    if (!checked) {
      setUsedEtollInput("");
      setEtollTopupInput("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedEndKm = Number(endKm);
    const parsedFuelDiff = Number(fuelBarDiff);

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

    if (useEtoll) {
      const rawUsed = Number(usedEtollInput);
      if (
        usedEtollInput.trim() === "" ||
        Number.isNaN(rawUsed) ||
        rawUsed < 0
      ) {
        toast.error("Saldo E-Tol yang dipakai wajib diisi dengan angka valid.");
        return;
      }

      if (isEtollOverBalance) {
        toast.error(
          `Saldo E-Tol yang dipakai (${formatRupiah(parsedUsedEtoll)}) melebihi saldo tersedia (${formatRupiah(availableEtollBalance)}).`,
        );
        return;
      }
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
      remainingEtoll: calculatedRemainingEtoll,
      etollCost: useEtoll ? parsedEtollTopup : 0,
      returnCondition: returnCondition.trim(),
    });
  };

  return (
    <Dialog open={Boolean(booking)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] overflow-x-hidden overflow-y-auto rounded-2xl border-slate-200 bg-white p-6 text-slate-900 shadow-xl sm:max-w-2xl">
        <DialogHeader className="min-w-0 pr-10">
          <DialogTitle className="flex min-w-0 items-center gap-2 text-base font-bold text-slate-900">
            <ClipboardCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="truncate">
              Laporan Pengembalian — {booking.code || booking.id}
            </span>
          </DialogTitle>
          <DialogDescription className="truncate text-xs text-slate-500">
            {booking.destination} •{" "}
            {booking.vehicle
              ? `${booking.vehicle.name} (${booking.vehicle.plateNumber})`
              : "Kendaraan Operasional"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Ringkasan Referensi Awal Kendaraan */}
          <div className="grid grid-cols-3 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="min-w-0">
              <span className="block text-[11px] text-slate-500">KM Awal</span>
              <span className="font-bold text-slate-900">
                {formatKm(startKm)}
              </span>
            </div>
            <div className="min-w-0">
              <span className="block text-[11px] text-slate-500">
                Bar BBM Awal
              </span>
              <span className="font-bold text-slate-900">
                {startFuelBar} / {maxFuelBar} bar
              </span>
            </div>
            <div className="min-w-0">
              <span className="block text-[11px] text-slate-500">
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
              className="w-full rounded-xl border-slate-200 bg-white text-sm font-bold text-slate-900"
              required
            />
          </div>

          {/* Bar BBM Akhir & Selisih Bar BBM */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label
                htmlFor="ret-end-bar"
                className="text-xs font-semibold text-slate-700"
              >
                Bar BBM Akhir (Skala 0–{maxFuelBar})
              </Label>
              <Input
                id="ret-end-bar"
                type="number"
                min={0}
                max={maxFuelBar}
                step={1}
                value={endFuelBar}
                onChange={(e) => handleEndFuelBarChange(e.target.value)}
                className="w-full rounded-xl border-slate-200 bg-white text-sm text-slate-900"
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label
                htmlFor="ret-fuel-diff"
                className="text-xs font-semibold text-slate-700"
              >
                Selisih Bar BBM (bar) *
              </Label>
              <Input
                id="ret-fuel-diff"
                type="number"
                min={-maxFuelBar}
                max={maxFuelBar}
                step={1}
                value={fuelBarDiff}
                onChange={(e) => setFuelBarDiff(e.target.value)}
                placeholder="Contoh: -2, 0, atau 3"
                className="w-full rounded-xl border-slate-200 bg-white text-sm font-bold text-slate-900 placeholder:text-slate-400"
                required
              />
              <p className="text-[10px] text-slate-500">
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
              className="w-full rounded-xl border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>

          {/* Toggle Menggunakan E-Toll */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <Label
                  htmlFor="ret-use-etoll"
                  className="cursor-pointer text-xs font-bold text-slate-900"
                >
                  Menggunakan E-Toll
                </Label>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Aktifkan jika perjalanan menggunakan kartu e-toll kendaraan.
                </p>
              </div>
              <Switch
                id="ret-use-etoll"
                checked={useEtoll}
                onCheckedChange={handleToggleUseEtoll}
                className="shrink-0 border border-slate-300 shadow-xs data-[checked]:border-emerald-600 data-[checked]:bg-emerald-600 data-[state=checked]:border-emerald-600 data-[state=checked]:bg-emerald-600 data-[unchecked]:bg-slate-300 data-[state=unchecked]:bg-slate-300 [&_[data-slot=switch-thumb]]:bg-white [&>span]:bg-white [&>span]:shadow-sm"
              />
            </div>

            {useEtoll && (
              <div className="space-y-3 border-t border-slate-200 pt-3">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="min-w-0 space-y-1.5">
                    <Label
                      htmlFor="ret-etoll-used"
                      className="text-xs font-semibold text-slate-700"
                    >
                      Saldo E-Tol yang Dipakai (Rp) *
                    </Label>
                    <Input
                      id="ret-etoll-used"
                      type="number"
                      min={0}
                      value={usedEtollInput}
                      onChange={(e) => setUsedEtollInput(e.target.value)}
                      placeholder="Contoh: 25000"
                      className="w-full rounded-xl border-slate-200 bg-white text-sm font-semibold text-slate-900 placeholder:text-slate-400"
                      required={useEtoll}
                    />
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <Label
                      htmlFor="ret-etoll-topup"
                      className="text-xs font-semibold text-slate-700"
                    >
                      Biaya Pengisian E-Tol (Rp){" "}
                      <span className="font-normal text-slate-400">
                        (opsional)
                      </span>
                    </Label>
                    <Input
                      id="ret-etoll-topup"
                      type="number"
                      min={0}
                      value={etollTopupInput}
                      onChange={(e) => setEtollTopupInput(e.target.value)}
                      placeholder="Kosongkan jika tidak isi"
                      className="w-full rounded-xl border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400"
                    />
                  </div>
                </div>

                <div
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[11px]",
                    isEtollOverBalance
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : "border-emerald-200 bg-emerald-50 text-emerald-800",
                  )}
                >
                  <span>
                    Sisa E-Tol Akhir (Saldo Sebelum{" "}
                    {parsedEtollTopup > 0 ? "+ Pengisian " : ""}- Dipakai):
                  </span>
                  <strong className="text-xs font-extrabold">
                    {formatRupiah(calculatedRemainingEtoll)}
                  </strong>
                </div>
              </div>
            )}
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
              className="w-full rounded-xl border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400"
              required
            />
          </div>

          <DialogFooter className="gap-2 pt-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border-slate-200 bg-white text-xs text-slate-700 hover:bg-slate-100"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting || isEtollOverBalance}
              className="rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700"
            >
              {submitting ? "Menyimpan..." : "Simpan & Selesaikan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}