"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ChevronsUpDown, Search, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import { fleetApi } from "@/app/carfleet/lib/fleet-api";
import type {
  Booking,
  FleetUser,
  KeyHandoverLog,
  MaintenanceLog,
  MaintenanceType,
  Vehicle,
  VehicleActiveStatus,
  VehicleActivityStatus,
  VehicleType,
} from "@/app/carfleet/types/admin-fleet";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

/* ============================================================================
 * KOMPONEN BANTU: SEARCHABLE DRIVER PICKER (UI/UX RAPI & ANTI-OVERFLOW)
 * ========================================================================== */
function DriverCombobox({
  drivers,
  value,
  onSelect,
  placeholder = "Pilih driver...",
  emptyOptionLabel = "Tanpa Driver (Opsional)",
}: {
  drivers: FleetUser[];
  value: string;
  onSelect: (userId: string, driver: FleetUser | null) => void;
  placeholder?: string;
  emptyOptionLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const safeDrivers = useMemo(
    () => (Array.isArray(drivers) ? drivers : []),
    [drivers],
  );

  const hasDedicatedDrivers = useMemo(
    () => safeDrivers.some((d) => d.role === "DRIVER"),
    [safeDrivers],
  );

  const [onlyDriverRole, setOnlyDriverRole] = useState<boolean>(false);

  useEffect(() => {
    setOnlyDriverRole(hasDedicatedDrivers);
  }, [hasDedicatedDrivers]);

  const selectedDriver = useMemo(
    () => safeDrivers.find((d) => d.id === value) ?? null,
    [safeDrivers, value],
  );

  const filteredDrivers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return safeDrivers
      .filter((d) => {
        if (onlyDriverRole && hasDedicatedDrivers && d.role !== "DRIVER") {
          return false;
        }
        if (!q) return true;
        return (
          d.name.toLowerCase().includes(q) ||
          (d.divisi && d.divisi.toLowerCase().includes(q)) ||
          (d.phone && d.phone.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.role === "DRIVER" && b.role !== "DRIVER") return -1;
        if (a.role !== "DRIVER" && b.role === "DRIVER") return 1;
        return a.name.localeCompare(b.name);
      });
  }, [safeDrivers, search, onlyDriverRole, hasDedicatedDrivers]);

  const getInitials = (name: string) =>
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setSearch("");
      }}
    >
      <PopoverTrigger
        className={cn(
          buttonVariants({ variant: "outline" }),
          "h-9 w-full justify-between rounded-xl px-3 text-xs font-normal",
          !selectedDriver && "text-slate-500",
        )}
      >
        <span className="truncate text-left">
          {selectedDriver ? selectedDriver.name : placeholder}
        </span>
        <span className="ml-2 flex shrink-0 items-center gap-1">
          {selectedDriver && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Hapus pilihan driver"
              onClick={(e) => {
                e.stopPropagation();
                onSelect("", null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  onSelect("", null);
                }
              }}
              className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronsUpDown className="h-3.5 w-3.5 opacity-50" />
        </span>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-80 overflow-hidden rounded-2xl border border-slate-200 p-0 shadow-lg sm:w-96"
      >
        {/* Kotak Pencarian */}
        <div className="border-b border-slate-100 bg-slate-50/80 p-2.5 space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, divisi, atau no. HP..."
              className="h-8 rounded-xl bg-white pl-8 pr-7 text-xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {hasDedicatedDrivers && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOnlyDriverRole(true)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition",
                  onlyDriverRole
                    ? "bg-indigo-600 text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100",
                )}
              >
                Khusus Driver
              </button>
              <button
                type="button"
                onClick={() => setOnlyDriverRole(false)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition",
                  !onlyDriverRole
                    ? "bg-indigo-600 text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100",
                )}
              >
                Semua Staff ({safeDrivers.length})
              </button>
            </div>
          )}
        </div>

        {/* Daftar Pilihan dengan Scroll Rapi */}
        <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto">
          <button
            type="button"
            onClick={() => {
              onSelect("", null);
              setOpen(false);
            }}
            className={cn(
              "flex w-full items-center justify-between px-3 py-2.5 text-left text-xs transition hover:bg-slate-50",
              !value && "bg-indigo-50/50 font-semibold text-indigo-700",
            )}
          >
            <span>{emptyOptionLabel}</span>
            {!value && <Check className="h-3.5 w-3.5 text-indigo-600" />}
          </button>

          {filteredDrivers.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-400">
              Nama tidak ditemukan.
            </div>
          ) : (
            filteredDrivers.map((d) => {
              const isSelected = d.id === value;
              return (
                <button
                  type="button"
                  key={d.id}
                  onClick={() => {
                    onSelect(d.id, d);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left transition hover:bg-slate-50",
                    isSelected && "bg-indigo-50/60",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">
                      {getInitials(d.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {d.name}
                        </p>
                        {d.role === "DRIVER" && (
                          <span className="inline-flex shrink-0 items-center rounded-md bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                            <UserCheck className="mr-0.5 h-2.5 w-2.5" />
                            DRIVER
                          </span>
                        )}
                      </div>
                      {(d.divisi || d.phone) && (
                        <p className="truncate text-[11px] text-slate-500">
                          {[d.divisi, d.phone].filter(Boolean).join(" • ")}
                        </p>
                      )}
                    </div>
                  </div>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-indigo-600" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* ============================================================================
 * 1. DIALOG APPROVE BOOKING (ALOKASI ARMADA / ALTERNATIF & DRIVER)
 * ========================================================================== */
export function ApproveBookingDialog({
  booking,
  vehicles,
  drivers,
  onClose,
  onSuccess,
}: {
  booking: Booking | null;
  vehicles: Vehicle[];
  drivers: FleetUser[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [vehicleId, setVehicleId] = useState("");
  const [driverId, setDriverId] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const safeDrivers = Array.isArray(drivers) ? drivers : [];
  const selectedVehicle = vehicles.find((v) => v.id === vehicleId);

  useEffect(() => {
    if (booking) {
      setVehicleId(
        booking.vehicleId ||
          vehicles.find((v) => v.activeStatus === "ACTIVE")?.id ||
          "",
      );
      setDriverId(booking.driverId || "");
      setNote(booking.note || "");
    }
  }, [booking, vehicles]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !vehicleId) return;
    setSubmitting(true);
    try {
      const driver = safeDrivers.find((d) => d.id === driverId);
      const isAlternative = Boolean(
        booking.vehicleId && booking.vehicleId !== vehicleId,
      );
      await fleetApi.approveBooking(booking.id, {
        vehicleId,
        driverId: driverId || null,
        driverName: driver?.name || null,
        isPendingAlternative: isAlternative,
        note: note.trim() || undefined,
      });
      toast.success(`Booking ${booking.id} berhasil disetujui.`);
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyetujui booking.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={Boolean(booking)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Setujui Booking {booking?.id}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <Label>Pilih Armada</Label>
            <Select
              value={vehicleId || null}
              onValueChange={(v) => setVehicleId(v ?? "")}
            >
              <SelectTrigger className="w-full rounded-xl">
                <SelectValue placeholder="Pilih unit kendaraan">
                  {selectedVehicle
                    ? `${selectedVehicle.name} (${selectedVehicle.plateNumber})`
                    : "Pilih unit kendaraan"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {vehicles
                  .filter((v) => v.activeStatus === "ACTIVE")
                  .map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.name} ({v.plateNumber}) — {v.capacity} kursi
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Driver</Label>
            <DriverCombobox
              drivers={safeDrivers}
              value={driverId}
              onSelect={(id) => setDriverId(id)}
              placeholder="Self-Drive (Tanpa Driver)"
              emptyOptionLabel="Self-Drive (Tanpa Driver)"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Catatan GA (Opsional)</Label>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan pengalihan unit atau instruksi pengambilan kunci"
              className="rounded-xl"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting || !vehicleId}
              className="bg-indigo-600"
            >
              {submitting ? "Menyimpan..." : "Setujui Booking"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================================
 * 2. DIALOG TOLAK BOOKING
 * ========================================================================== */
export function RejectBookingDialog({
  booking,
  onClose,
  onSuccess,
}: {
  booking: Booking | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !reason.trim()) return;
    setSubmitting(true);
    try {
      await fleetApi.rejectBooking(booking.id, {
        rejectionReason: reason.trim(),
      });
      toast.success(`Booking ${booking.id} ditolak.`);
      setReason("");
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menolak booking.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={Boolean(booking)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Tolak Booking {booking?.id}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Alasan Penolakan *</Label>
            <Textarea
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Seluruh armada terpakai untuk agenda dinas luar kota"
              className="rounded-xl"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" variant="destructive" disabled={submitting}>
              {submitting ? "Memproses..." : "Tolak Pengajuan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================================
 * 3. DIALOG SERAHKAN KUNCI (AUTO-FILL START KM DARI ARMADA)
 * ========================================================================== */
export function HandoverKeyDialog({
  booking,
  vehicles,
  onClose,
  onSuccess,
}: {
  booking: Booking | null;
  vehicles: Vehicle[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [takerName, setTakerName] = useState("");
  const [startKm, setStartKm] = useState(0);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (booking) {
      const v =
        booking.vehicle || vehicles.find((x) => x.id === booking.vehicleId);
      setTakerName(
        booking.driver?.name || booking.driverName || booking.picName,
      );
      setStartKm(v?.currentKm || 0);
      setNotes("");
    }
  }, [booking, vehicles]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    setSubmitting(true);
    try {
      await fleetApi.handoverKeyForBooking(booking.id, {
        takerName: takerName.trim(),
        startKm: Number(startKm),
        notes: notes.trim() || undefined,
      });
      toast.success(`Kunci untuk ${booking.id} diserahkan.`);
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mencatat serah kunci.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={Boolean(booking)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Serahkan Kunci — {booking?.id}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nama Penerima Kunci *</Label>
            <Input
              required
              value={takerName}
              onChange={(e) => setTakerName(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label>KM Awal (Auto-fill Odometer Terakhir) *</Label>
            <Input
              required
              type="number"
              min={0}
              value={startKm}
              onChange={(e) => setStartKm(Number(e.target.value))}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Kelengkapan / Catatan</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="STNK, kartu e-toll, kondisi awal..."
              className="rounded-xl"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-purple-600 hover:bg-purple-700"
            >
              {submitting ? "Menyimpan..." : "Konfirmasi Serah Kunci"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================================
 * 4. DIALOG CATAT PENGEMBALIAN KENDARAAN
 * ========================================================================== */
export function ReturnVehicleDialog({
  booking,
  vehicles,
  onClose,
  onSuccess,
}: {
  booking: Booking | null;
  vehicles: Vehicle[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const vehicle = booking
    ? booking.vehicle || vehicles.find((v) => v.id === booking.vehicleId)
    : null;

  const maxFuelBar = vehicle?.maxFuelBar ?? 8;

  const [endKm, setEndKm] = useState(0);
  const [currentFuelBar, setCurrentFuelBar] = useState(5);
  const [fuelCost, setFuelCost] = useState(0);
  const [remainingEtoll, setRemainingEtoll] = useState(0);
  const [returnCondition, setReturnCondition] = useState(
    "Baik, bersih, tidak ada kendala.",
  );
  const [returnedBy, setReturnedBy] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (booking) {
      const nextMax = vehicle?.maxFuelBar ?? 8;
      setEndKm((booking.startKm || vehicle?.currentKm || 0) + 10);
      setCurrentFuelBar(
        Math.min(vehicle?.currentFuelBar ?? Math.ceil(nextMax / 2), nextMax),
      );
      setFuelCost(0);
      setRemainingEtoll(vehicle?.etollBalance ?? 0);
      setReturnedBy(
        booking.driver?.name || booking.driverName || booking.picName,
      );
    }
  }, [booking, vehicle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    const minKm = booking.startKm ?? vehicle?.currentKm ?? 0;
    if (endKm < minKm) {
      toast.error(`KM akhir tidak boleh lebih kecil dari KM awal (${minKm}).`);
      return;
    }
    if (currentFuelBar < 0 || currentFuelBar > maxFuelBar) {
      toast.error(
        `Bar BBM akhir harus berada di antara 0 sampai ${maxFuelBar} bar.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const prevBar = vehicle?.currentFuelBar ?? currentFuelBar;
      const prevEtoll = vehicle?.etollBalance ?? remainingEtoll;
      await fleetApi.returnBookingVehicle(booking.id, {
        endKm: Number(endKm),
        currentFuelBar: Number(currentFuelBar),
        fuelBarDiff: Number(currentFuelBar) - prevBar,
        fuelCost: Number(fuelCost) || 0,
        remainingEtoll: Number(remainingEtoll) || 0,
        etollCost: Math.max(0, prevEtoll - (Number(remainingEtoll) || 0)),
        returnCondition: returnCondition.trim(),
        returnedBy: returnedBy.trim(),
      });
      toast.success(`Pengembalian ${booking.id} berhasil dicatat.`);
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mencatat pengembalian.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={Boolean(booking)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Pengembalian Armada — {booking?.id}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <Label>
              KM Akhir (Awal: {booking?.startKm ?? vehicle?.currentKm ?? 0}) *
            </Label>
            <Input
              required
              type="number"
              value={endKm}
              onChange={(e) => setEndKm(Number(e.target.value))}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label>Bar BBM Akhir (0–{maxFuelBar}) *</Label>
            <Input
              required
              type="number"
              min={0}
              max={maxFuelBar}
              value={currentFuelBar}
              onChange={(e) => setCurrentFuelBar(Number(e.target.value))}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label>Biaya Pengisian BBM (Rp)</Label>
            <Input
              type="number"
              min={0}
              value={fuelCost}
              onChange={(e) => setFuelCost(Number(e.target.value))}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label>Sisa Saldo E-Toll (Rp)</Label>
            <Input
              type="number"
              min={0}
              value={remainingEtoll}
              onChange={(e) => setRemainingEtoll(Number(e.target.value))}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Dikembalikan Oleh *</Label>
            <Input
              required
              value={returnedBy}
              onChange={(e) => setReturnedBy(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Kondisi Kendaraan *</Label>
            <Textarea
              required
              value={returnCondition}
              onChange={(e) => setReturnCondition(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <DialogFooter className="sm:col-span-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {submitting ? "Menyimpan..." : "Selesaikan & Terima Unit"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================================
 * 5. DIALOG ADMIN OVERRIDE PERPANJANG DURASI
 * ========================================================================== */
export function ExtendBookingDialog({
  booking,
  onClose,
  onSuccess,
}: {
  booking: Booking | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [newEndAt, setNewEndAt] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (booking) {
      const base = new Date(
        Math.max(Date.now(), new Date(booking.endAt).getTime()),
      );
      base.setHours(base.getHours() + 2);
      const localIso = new Date(
        base.getTime() - base.getTimezoneOffset() * 60000,
      )
        .toISOString()
        .slice(0, 16);
      setNewEndAt(localIso);
      setReason("");
    }
  }, [booking]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !newEndAt) return;
    setSubmitting(true);
    try {
      await fleetApi.extendBookingAsAdmin(booking.id, {
        newEndAt: new Date(newEndAt).toISOString(),
        reason: reason.trim() || "Perpanjangan langsung oleh Admin GA",
        isAdminOverride: true,
      });
      toast.success(`Durasi booking ${booking.id} berhasil diperpanjang.`);
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memperpanjang booking.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={Boolean(booking)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Admin Override Perpanjang — {booking?.id}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Batas Waktu Baru *</Label>
            <Input
              required
              type="datetime-local"
              value={newEndAt}
              onChange={(e) => setNewEndAt(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Alasan Perpanjangan *</Label>
            <Textarea
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Rapat di Dinas Pendidikan mundur 2 jam"
              className="rounded-xl"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {submitting ? "Menyimpan..." : "Simpan Perpanjangan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================================
 * 6. DIALOG TAMBAH / EDIT ARMADA
 * ========================================================================== */
export function VehicleFormDialog({
  open,
  vehicle,
  onClose,
  onSuccess,
}: {
  open: boolean;
  vehicle: Vehicle | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [name, setName] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [type, setType] = useState<VehicleType>("MOBIL");
  const [capacity, setCapacity] = useState(7);
  const [currentKm, setCurrentKm] = useState(0);
  const [maxFuelBar, setMaxFuelBar] = useState(8);
  const [currentFuelBar, setCurrentFuelBar] = useState(6);
  const [etollBalance, setEtollBalance] = useState(0);
  const [activeStatus, setActiveStatus] =
    useState<VehicleActiveStatus>("ACTIVE");
  const [activityStatus, setActivityStatus] =
    useState<VehicleActivityStatus>("AVAILABLE");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (vehicle) {
      const initialMax = vehicle.maxFuelBar ?? 8;
      setName(vehicle.name);
      setPlateNumber(vehicle.plateNumber);
      setType(vehicle.type);
      setCapacity(vehicle.capacity);
      setCurrentKm(vehicle.currentKm ?? 0);
      setMaxFuelBar(initialMax);
      setCurrentFuelBar(
        Math.min(vehicle.currentFuelBar ?? initialMax, initialMax),
      );
      setEtollBalance(vehicle.etollBalance ?? 0);
      setActiveStatus(vehicle.activeStatus);
      setActivityStatus(vehicle.activityStatus);
    } else {
      setName("");
      setPlateNumber("");
      setType("MOBIL");
      setCapacity(7);
      setCurrentKm(0);
      setMaxFuelBar(8);
      setCurrentFuelBar(6);
      setEtollBalance(0);
      setActiveStatus("ACTIVE");
      setActivityStatus("AVAILABLE");
    }
  }, [vehicle, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedMaxFuel = Math.max(1, Number(maxFuelBar) || 8);
    const normalizedCurrentFuel = Math.max(0, Number(currentFuelBar) || 0);

    if (normalizedCurrentFuel > normalizedMaxFuel) {
      toast.error(
        `Bar BBM saat ini (${normalizedCurrentFuel}) tidak boleh melebihi batas maksimal (${normalizedMaxFuel} bar).`,
      );
      return;
    }

    setSubmitting(true);
    const payload = {
      name: name.trim(),
      plateNumber: plateNumber.trim().toUpperCase(),
      type,
      capacity: Number(capacity),
      currentKm: Number(currentKm),
      maxFuelBar: normalizedMaxFuel,
      currentFuelBar: normalizedCurrentFuel,
      etollBalance: Number(etollBalance),
      activeStatus,
      activityStatus,
    };

    try {
      if (vehicle) {
        await fleetApi.updateVehicle(vehicle.id, payload);
        toast.success("Data armada diperbarui.");
      } else {
        await fleetApi.createVehicle(payload);
        toast.success("Armada baru ditambahkan.");
      }
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan armada.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>
            {vehicle ? "Edit Armada" : "Tambah Armada Baru"}
          </DialogTitle>
        </DialogHeader>
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <Label>Nama Kendaraan *</Label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Toyota Innova Zenix"
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label>Nomor Polisi *</Label>
            <Input
              required
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value)}
              placeholder="BK 1234 AB"
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label>Tipe</Label>
            <Select
              value={type}
              onValueChange={(v) => {
                if (!v) return;
                const nextType = v as VehicleType;
                setType(nextType);
                if (!vehicle) {
                  const suggestedMax =
                    nextType === "MOTOR" ? 4 : nextType === "BUS" ? 10 : 8;
                  setMaxFuelBar(suggestedMax);
                  setCurrentFuelBar((prev) => Math.min(prev, suggestedMax));
                }
              }}
            >
              <SelectTrigger className="w-full rounded-xl">
                <SelectValue>{type}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MOBIL">MOBIL</SelectItem>
                <SelectItem value="BUS">BUS</SelectItem>
                <SelectItem value="MOTOR">MOTOR</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Kapasitas Kursi *</Label>
            <Input
              required
              type="number"
              min={1}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              className="rounded-xl"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Odometer (KM)</Label>
              <Input
                type="number"
                min={0}
                value={currentKm}
                onChange={(e) => setCurrentKm(Number(e.target.value))}
                className="rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <Label>Maksimal Bar BBM *</Label>
              <Input
                required
                type="number"
                min={1}
                max={20}
                value={maxFuelBar}
                onChange={(e) => {
                  const nextMax = Math.max(
                    1,
                    Math.min(20, Number(e.target.value) || 1),
                  );
                  setMaxFuelBar(nextMax);
                  if (currentFuelBar > nextMax) {
                    setCurrentFuelBar(nextMax);
                  }
                }}
                className="rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <Label>BBM Saat Ini (0–{maxFuelBar} Bar)</Label>
              <Input
                type="number"
                min={0}
                max={maxFuelBar}
                value={currentFuelBar}
                onChange={(e) => setCurrentFuelBar(Number(e.target.value))}
                className="rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <Label>Saldo E-Toll (Rp)</Label>
              <Input
                type="number"
                min={0}
                value={etollBalance}
                onChange={(e) => setEtollBalance(Number(e.target.value))}
                className="rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label>Status Aktif</Label>
            <Select
              value={activeStatus}
              onValueChange={(v) => {
                if (v) setActiveStatus(v as VehicleActiveStatus);
              }}
            >
              <SelectTrigger className="w-full rounded-xl">
                <SelectValue>{activeStatus}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                <SelectItem value="MAINTENANCE">MAINTENANCE</SelectItem>
                <SelectItem value="NON_ACTIVE">NON_ACTIVE</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Status Aktivitas</Label>
            <Select
              value={activityStatus}
              onValueChange={(v) => {
                if (v) setActivityStatus(v as VehicleActivityStatus);
              }}
            >
              <SelectTrigger className="w-full rounded-xl">
                <SelectValue>{activityStatus}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="AVAILABLE">AVAILABLE</SelectItem>
                <SelectItem value="IN_USE">IN_USE</SelectItem>
                <SelectItem value="SHUTTLE_BUS">SHUTTLE_BUS</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter className="sm:col-span-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-indigo-600"
            >
              {submitting ? "Menyimpan..." : "Simpan Armada"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================================
 * 7. DIALOG JADWALKAN MAINTENANCE
 * ========================================================================== */
export function MaintenanceFormDialog({
  open,
  vehicles,
  drivers,
  onClose,
  onSuccess,
}: {
  open: boolean;
  vehicles: Vehicle[];
  drivers: FleetUser[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [vehicleId, setVehicleId] = useState("");
  const [type, setType] = useState<MaintenanceType>("SERVIS");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [driverId, setDriverId] = useState("");
  const [driverName, setDriverName] = useState("");
  const [repairType, setRepairType] = useState("");
  const [kilometer, setKilometer] = useState(0);
  const [cost, setCost] = useState(0);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedVehicle = vehicles.find((v) => v.id === vehicleId);

  useEffect(() => {
    if (open) {
      setVehicleId("");
      setType("SERVIS");
      setStartAt("");
      setEndAt("");
      setDriverId("");
      setDriverName("");
      setRepairType("");
      setKilometer(0);
      setCost(0);
      setDescription("");
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleId || !startAt || !endAt) return;
    setSubmitting(true);
    try {
      await fleetApi.createMaintenance({
        vehicleId,
        type,
        status: "SCHEDULED",
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        driverName: driverName.trim() || null,
        repairType: repairType.trim(),
        kilometer: Number(kilometer) || null,
        cost: Number(cost) || null,
        description: description.trim() || null,
      });
      toast.success("Jadwal maintenance berhasil dibuat.");
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan maintenance.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Jadwalkan Maintenance Armada</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <Label>Armada *</Label>
            <Select
              value={vehicleId || null}
              onValueChange={(val) => {
                const nextId = val ?? "";
                setVehicleId(nextId);
                const v = vehicles.find((x) => x.id === nextId);
                if (v) setKilometer(v.currentKm);
              }}
            >
              <SelectTrigger className="w-full rounded-xl">
                <SelectValue placeholder="Pilih armada">
                  {selectedVehicle
                    ? `${selectedVehicle.name} (${selectedVehicle.plateNumber})`
                    : "Pilih armada"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {vehicles.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name} ({v.plateNumber})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Kategori *</Label>
            <Select
              value={type}
              onValueChange={(v) => {
                if (v) setType(v as MaintenanceType);
              }}
            >
              <SelectTrigger className="w-full rounded-xl">
                <SelectValue>{type}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SERVIS">SERVIS</SelectItem>
                <SelectItem value="PERBAIKAN">PERBAIKAN</SelectItem>
                <SelectItem value="PAJAK_KIR">PAJAK_KIR</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Mulai *</Label>
            <Input
              required
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label>Estimasi Selesai *</Label>
            <Input
              required
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Jenis Pengerjaan *</Label>
            <Input
              required
              value={repairType}
              onChange={(e) => setRepairType(e.target.value)}
              placeholder="Contoh: Servis 40.000 KM & Ganti Oli"
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label>Driver Pengantar</Label>
            <DriverCombobox
              drivers={drivers}
              value={driverId}
              onSelect={(id, driver) => {
                setDriverId(id);
                setDriverName(driver?.name ?? "");
              }}
              placeholder="Pilih driver pengantar..."
              emptyOptionLabel="Tidak Ada Driver Pengantar"
            />
          </div>
          <div className="space-y-1">
            <Label>Estimasi Biaya (Rp)</Label>
            <Input
              type="number"
              min={0}
              value={cost}
              onChange={(e) => setCost(Number(e.target.value))}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Keterangan</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <DialogFooter className="sm:col-span-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-indigo-600"
            >
              {submitting ? "Menyimpan..." : "Simpan Jadwal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================================
 * 8. DIALOG CATAT KUNCI KELUAR & TERIMA KUNCI KEMBALI
 * ========================================================================== */
export function CreateKeyLogDialog({
  open,
  vehicles,
  bookings,
  maintenances,
  onClose,
  onSuccess,
}: {
  open: boolean;
  vehicles: Vehicle[];
  bookings: Booking[];
  maintenances: MaintenanceLog[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [vehicleId, setVehicleId] = useState("");
  const [referenceType, setReferenceType] = useState<"BOOKING" | "MAINTENANCE">(
    "BOOKING",
  );
  const [referenceId, setReferenceId] = useState("");
  const [takerName, setTakerName] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedVehicle = vehicles.find((v) => v.id === vehicleId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleId || !referenceId) return;
    setSubmitting(true);
    try {
      await fleetApi.createKeyLog({
        vehicleId,
        referenceType,
        referenceId,
        takerName: takerName.trim(),
        notes: notes.trim() || undefined,
      });
      toast.success("Log kunci keluar berhasil dicatat.");
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mencatat log kunci.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Catat Serah Terima Kunci</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <Label>Armada *</Label>
            <Select
              value={vehicleId || null}
              onValueChange={(v) => setVehicleId(v ?? "")}
            >
              <SelectTrigger className="w-full rounded-xl">
                <SelectValue placeholder="Pilih armada">
                  {selectedVehicle
                    ? `${selectedVehicle.name} (${selectedVehicle.plateNumber})`
                    : "Pilih armada"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {vehicles.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name} ({v.plateNumber})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Jenis Referensi *</Label>
            <Select
              value={referenceType}
              onValueChange={(v) => {
                if (v) setReferenceType(v as "BOOKING" | "MAINTENANCE");
              }}
            >
              <SelectTrigger className="w-full rounded-xl">
                <SelectValue>{referenceType}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BOOKING">BOOKING</SelectItem>
                <SelectItem value="MAINTENANCE">MAINTENANCE</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>ID Referensi *</Label>
            <Input
              required
              list="ref-suggestions"
              value={referenceId}
              onChange={(e) => setReferenceId(e.target.value)}
              placeholder="Pilih atau ketik ID Booking / Maintenance"
              className="rounded-xl"
            />
            <datalist id="ref-suggestions">
              {referenceType === "BOOKING"
                ? bookings.map((b) => <option key={b.id} value={b.id} />)
                : maintenances.map((m) => <option key={m.id} value={m.id} />)}
            </datalist>
          </div>
          <div className="space-y-1">
            <Label>Nama Pengambil Kunci *</Label>
            <Input
              required
              value={takerName}
              onChange={(e) => setTakerName(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label>Catatan</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-indigo-600"
            >
              {submitting ? "Menyimpan..." : "Simpan Log"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ReturnKeyLogDialog({
  keyLog,
  onClose,
  onSuccess,
}: {
  keyLog: KeyHandoverLog | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [returnedBy, setReturnedBy] = useState("");
  const [returnCondition, setReturnCondition] = useState(
    "Kunci utama, STNK & e-toll lengkap.",
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (keyLog) setReturnedBy(keyLog.takerName);
  }, [keyLog]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyLog) return;
    setSubmitting(true);
    try {
      await fleetApi.returnKeyLog(keyLog.id, {
        returnedBy: returnedBy.trim(),
        returnCondition: returnCondition.trim(),
      });
      toast.success("Kunci telah diterima kembali di pos GA.");
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal mencatat pengembalian kunci.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={Boolean(keyLog)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Terima Pengembalian Kunci</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <Label>Dikembalikan Oleh *</Label>
            <Input
              required
              value={returnedBy}
              onChange={(e) => setReturnedBy(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label>Kondisi Kunci &amp; Kelengkapan *</Label>
            <Textarea
              required
              value={returnCondition}
              onChange={(e) => setReturnCondition(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {submitting ? "Menyimpan..." : "Konfirmasi Terima"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================================
 * 9. DIALOG TAMBAH JADWAL RUTIN / SHUTTLE BUS
 * ========================================================================== */
const DAYS = [
  { id: 1, label: "Sen" },
  { id: 2, label: "Sel" },
  { id: 3, label: "Rab" },
  { id: 4, label: "Kam" },
  { id: 5, label: "Jum" },
  { id: 6, label: "Sab" },
  { id: 7, label: "Min" },
];

export function RoutineFormDialog({
  open,
  vehicles,
  drivers,
  onClose,
  onSuccess,
}: {
  open: boolean;
  vehicles: Vehicle[];
  drivers: FleetUser[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [name, setName] = useState("");
  const [route, setRoute] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [userId, setUserId] = useState("");
  const [startTime, setStartTime] = useState("06:30");
  const [endTime, setEndTime] = useState("07:45");
  const [activeDays, setActiveDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [submitting, setSubmitting] = useState(false);

  const selectedVehicle = vehicles.find((v) => v.id === vehicleId);

  useEffect(() => {
    if (open) {
      setName("");
      setRoute("");
      setVehicleId("");
      setUserId("");
      setStartTime("06:30");
      setEndTime("07:45");
      setActiveDays([1, 2, 3, 4, 5]);
    }
  }, [open]);

  const toggleDay = (dayId: number) => {
    setActiveDays((prev) =>
      prev.includes(dayId)
        ? prev.filter((d) => d !== dayId)
        : [...prev, dayId].sort((a, b) => a - b),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleId || activeDays.length === 0) {
      toast.error("Pilih armada dan minimal 1 hari aktif.");
      return;
    }
    setSubmitting(true);
    try {
      await fleetApi.createRoutine({
        name: name.trim(),
        route: route.trim(),
        vehicleId,
        userId: userId || null,
        activeDays,
        startTime,
        endTime,
        isActive: true,
      });
      toast.success("Jadwal rutin berhasil dibuat.");
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal membuat jadwal rutin.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Tambah Jadwal Rutin / Shuttle</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <Label>Nama Jadwal *</Label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Shuttle Pagi Karyawan"
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label>Rute Perjalanan *</Label>
            <Input
              required
              value={route}
              onChange={(e) => setRoute(e.target.value)}
              placeholder="Ringroad → Gatot Subroto → Kantor Pusat"
              className="rounded-xl"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Armada *</Label>
              <Select
                value={vehicleId || null}
                onValueChange={(v) => setVehicleId(v ?? "")}
              >
                <SelectTrigger className="w-full rounded-xl">
                  <SelectValue placeholder="Pilih armada">
                    {selectedVehicle
                      ? `${selectedVehicle.name} (${selectedVehicle.plateNumber})`
                      : "Pilih armada"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {vehicles.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.name} ({v.plateNumber})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Driver</Label>
              <DriverCombobox
                drivers={drivers}
                value={userId}
                onSelect={(id) => setUserId(id)}
                placeholder="Pilih driver..."
                emptyOptionLabel="Tanpa Driver (Opsional)"
              />
            </div>
            <div className="space-y-1">
              <Label>Jam Mulai *</Label>
              <Input
                required
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <Label>Jam Selesai *</Label>
              <Input
                required
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="rounded-xl"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Hari Aktif *</Label>
            <div className="flex flex-wrap gap-3 pt-1">
              {DAYS.map((d) => (
                <label
                  key={d.id}
                  className="flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                >
                  <Checkbox
                    checked={activeDays.includes(d.id)}
                    onCheckedChange={() => toggleDay(d.id)}
                  />
                  {d.label}
                </label>
              ))}
            </div>
          </div>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-indigo-600"
            >
              {submitting ? "Menyimpan..." : "Simpan Jadwal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}