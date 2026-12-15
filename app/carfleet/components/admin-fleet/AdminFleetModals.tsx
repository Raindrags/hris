"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronsUpDown,
  ClipboardCheck,
  Search,
  UserCheck,
  X,
} from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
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
          "h-9 w-full justify-between rounded-xl border-slate-200 bg-white px-3 text-xs font-normal text-slate-900 hover:bg-slate-50",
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
        className="w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-lg sm:w-96"
      >
        {/* Kotak Pencarian */}
        <div className="space-y-2 border-b border-slate-100 bg-slate-50 p-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, divisi, atau no. HP..."
              className="h-8 rounded-xl border-slate-200 bg-white pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400"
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
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100",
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
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100",
                )}
              >
                Semua Staff ({safeDrivers.length})
              </button>
            </div>
          )}
        </div>

        {/* Daftar Pilihan dengan Scroll Rapi */}
        <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto bg-white">
          <button
            type="button"
            onClick={() => {
              onSelect("", null);
              setOpen(false);
            }}
            className={cn(
              "flex w-full items-center justify-between px-3 py-2.5 text-left text-xs text-slate-700 transition hover:bg-slate-50",
              !value && "bg-indigo-50/60 font-semibold text-indigo-700",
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
      <DialogContent className="rounded-2xl border-slate-200 bg-white text-slate-900 sm:max-w-md">
        <DialogHeader className="min-w-0 pr-10">
          <DialogTitle className="truncate text-slate-900">
            Setujui Booking {booking?.id}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <Label className="text-slate-700">Pilih Armada</Label>
            <Select
              value={vehicleId || null}
              onValueChange={(v) => setVehicleId(v ?? "")}
            >
              <SelectTrigger className="w-full rounded-xl border-slate-200 bg-white text-slate-900">
                <SelectValue placeholder="Pilih unit kendaraan">
                  {selectedVehicle
                    ? `${selectedVehicle.name} (${selectedVehicle.plateNumber})`
                    : "Pilih unit kendaraan"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="border-slate-200 bg-white text-slate-900">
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
            <Label className="text-slate-700">Driver</Label>
            <DriverCombobox
              drivers={safeDrivers}
              value={driverId}
              onSelect={(id) => setDriverId(id)}
              placeholder="Self-Drive (Tanpa Driver)"
              emptyOptionLabel="Self-Drive (Tanpa Driver)"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-slate-700">Catatan GA (Opsional)</Label>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan pengalihan unit atau instruksi pengambilan kunci"
              className="rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting || !vehicleId}
              className="bg-indigo-600 text-white hover:bg-indigo-700"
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
      <DialogContent className="rounded-2xl border-slate-200 bg-white text-slate-900 sm:max-w-md">
        <DialogHeader className="min-w-0 pr-10">
          <DialogTitle className="truncate text-slate-900">
            Tolak Booking {booking?.id}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-slate-700">Alasan Penolakan *</Label>
            <Textarea
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Seluruh armada terpakai untuk agenda dinas luar kota"
              className="rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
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
 * 3. DIALOG SERAHKAN KUNCI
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
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (booking) {
      setTakerName(
        booking.driver?.name || booking.driverName || booking.picName,
      );
      setNotes("");
    }
  }, [booking]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    setSubmitting(true);
    try {
      const vehicle =
        booking.vehicle || vehicles.find((x) => x.id === booking.vehicleId);
      await fleetApi.handoverKeyForBooking(booking.id, {
        takerName: takerName.trim(),
        startKm: Number(vehicle?.currentKm ?? 0),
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
      <DialogContent className="rounded-2xl border-slate-200 bg-white text-slate-900 sm:max-w-md">
        <DialogHeader className="min-w-0 pr-10">
          <DialogTitle className="truncate text-slate-900">
            Serahkan Kunci — {booking?.id}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-slate-700">Nama Penerima Kunci *</Label>
            <Input
              required
              value={takerName}
              onChange={(e) => setTakerName(e.target.value)}
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-slate-700">Kelengkapan / Catatan</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="STNK, kartu e-toll, kondisi awal..."
              className="rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-purple-600 text-white hover:bg-purple-700"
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

  const initialKm = booking?.startKm ?? vehicle?.currentKm ?? 0;
  const maxFuelBar = vehicle?.maxFuelBar ?? 8;
  const initialFuelBar = Math.min(
    vehicle?.currentFuelBar ?? Math.ceil(maxFuelBar / 2),
    maxFuelBar,
  );
  const initialEtoll = vehicle?.etollBalance ?? 0;
  const rawDestination = (
    (booking as { destination?: string } | null)?.destination ?? ""
  ).trim();
  const formattedDestination = rawDestination
    ? /^ke\s+/i.test(rawDestination)
      ? rawDestination
      : `ke ${rawDestination}`
    : "";

  const [endKm, setEndKm] = useState(0);
  const [currentFuelBar, setCurrentFuelBar] = useState(4);
  const [fuelCostInput, setFuelCostInput] = useState("");
  const [useEtoll, setUseEtoll] = useState(false);
  const [usedEtollInput, setUsedEtollInput] = useState("");
  const [etollTopupInput, setEtollTopupInput] = useState("");
  const [returnCondition, setReturnCondition] = useState(
    "Baik, bersih, tidak ada kerusakan.",
  );
  const [returnedBy, setReturnedBy] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (booking) {
      const nextInitialKm = booking.startKm ?? vehicle?.currentKm ?? 0;
      const nextMax = vehicle?.maxFuelBar ?? 8;
      const nextInitialFuel = Math.min(
        vehicle?.currentFuelBar ?? Math.ceil(nextMax / 2),
        nextMax,
      );

      setEndKm(nextInitialKm);
      setCurrentFuelBar(nextInitialFuel);
      setFuelCostInput("");
      setUseEtoll(false);
      setUsedEtollInput("");
      setEtollTopupInput("");
      setReturnCondition("Baik, bersih, tidak ada kerusakan.");
      setReturnedBy(
        booking.driver?.name || booking.driverName || booking.picName,
      );
    }
  }, [booking, vehicle]);

  const fuelBarDiff = Number(currentFuelBar) - initialFuelBar;
  const parsedUsedEtoll = useEtoll
    ? Math.max(0, Number(usedEtollInput) || 0)
    : 0;
  const parsedEtollTopup = useEtoll
    ? Math.max(0, Number(etollTopupInput) || 0)
    : 0;
  const availableEtollBalance = initialEtoll + parsedEtollTopup;
  const calculatedRemainingEtoll = useEtoll
    ? Math.max(0, availableEtollBalance - parsedUsedEtoll)
    : initialEtoll;
  const isEtollOverBalance =
    useEtoll && parsedUsedEtoll > availableEtollBalance;

  const handleToggleUseEtoll = (checked: boolean) => {
    setUseEtoll(checked);
    if (!checked) {
      setUsedEtollInput("");
      setEtollTopupInput("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;

    if (endKm < initialKm) {
      toast.error(
        `Kilometer akhir tidak boleh lebih kecil dari KM awal (${initialKm.toLocaleString("id-ID")} km).`,
      );
      return;
    }

    if (currentFuelBar < 0 || currentFuelBar > maxFuelBar) {
      toast.error(
        `Bar BBM akhir harus berada di antara 0 sampai ${maxFuelBar} bar.`,
      );
      return;
    }

    if (useEtoll && isEtollOverBalance) {
      toast.error(
        `Saldo E-Toll yang dipakai (Rp ${parsedUsedEtoll.toLocaleString("id-ID")}) melebihi saldo tersedia (Rp ${availableEtollBalance.toLocaleString("id-ID")}).`,
      );
      return;
    }

    setSubmitting(true);
    try {
      await fleetApi.returnBookingVehicle(booking.id, {
        endKm: Number(endKm),
        currentFuelBar: Number(currentFuelBar),
        fuelBarDiff,
        fuelCost: Math.max(0, Number(fuelCostInput) || 0),
        remainingEtoll: calculatedRemainingEtoll,
        etollCost: useEtoll ? parsedEtollTopup : 0,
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
      <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] overflow-x-hidden overflow-y-auto rounded-2xl border-slate-200 bg-white p-6 text-slate-900 shadow-xl sm:max-w-2xl">
        <DialogHeader className="min-w-0 space-y-1 pr-10">
          <DialogTitle className="flex min-w-0 items-center gap-2 text-base font-bold text-slate-900">
            <ClipboardCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="truncate">
              Pengembalian Armada — {booking?.id}
            </span>
          </DialogTitle>
          {(formattedDestination || vehicle) && (
            <p className="truncate text-xs text-slate-500">
              {formattedDestination}
              {formattedDestination && vehicle ? " • " : ""}
              {vehicle ? `${vehicle.name} (${vehicle.plateNumber})` : ""}
            </p>
          )}
        </DialogHeader>

        {/* Ringkasan Kondisi Awal */}
        <div className="grid grid-cols-3 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
          <div className="min-w-0">
            <span className="block text-[11px] font-medium text-slate-500">
              KM Awal
            </span>
            <span className="mt-0.5 block text-sm font-extrabold text-slate-900">
              {initialKm.toLocaleString("id-ID")} km
            </span>
          </div>
          <div className="min-w-0">
            <span className="block text-[11px] font-medium text-slate-500">
              Bar BBM Awal
            </span>
            <span className="mt-0.5 block text-sm font-extrabold text-slate-900">
              {initialFuelBar} / {maxFuelBar} bar
            </span>
          </div>
          <div className="min-w-0">
            <span className="block text-[11px] font-medium text-slate-500">
              Saldo E-Tol Awal
            </span>
            <span className="mt-0.5 block text-sm font-extrabold text-slate-900">
              Rp {initialEtoll.toLocaleString("id-ID")}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Kilometer Akhir */}
          <div className="space-y-1.5">
            <Label
              htmlFor="adminReturnEndKm"
              className="text-xs font-semibold text-slate-700"
            >
              Kilometer Akhir (endKm) *
            </Label>
            <Input
              id="adminReturnEndKm"
              required
              type="number"
              min={initialKm}
              value={endKm}
              onChange={(e) => setEndKm(Number(e.target.value))}
              className="w-full rounded-xl border-slate-200 bg-white font-bold text-slate-900"
            />
          </div>

          {/* Bar BBM Akhir & Selisih Bar BBM */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label
                htmlFor="adminReturnFuelBar"
                className="text-xs font-semibold text-slate-700"
              >
                Bar BBM Akhir (Skala 0–{maxFuelBar}) *
              </Label>
              <Input
                id="adminReturnFuelBar"
                required
                type="number"
                min={0}
                max={maxFuelBar}
                value={currentFuelBar}
                onChange={(e) => setCurrentFuelBar(Number(e.target.value))}
                className="w-full rounded-xl border-slate-200 bg-white font-bold text-slate-900"
              />
            </div>

            <div className="min-w-0 space-y-1.5">
              <Label
                htmlFor="adminReturnFuelDiff"
                className="text-xs font-semibold text-slate-700"
              >
                Selisih Bar BBM (bar) *
              </Label>
              <Input
                id="adminReturnFuelDiff"
                readOnly
                value={
                  fuelBarDiff > 0 ? `+${fuelBarDiff}` : String(fuelBarDiff)
                }
                className="w-full rounded-xl border-slate-200 bg-slate-100 font-bold text-slate-900"
              />
              <p className="text-[11px] leading-snug text-slate-500">
                Negatif jika berkurang (cth: -2), positif jika bertambah (cth:
                +2).
              </p>
            </div>
          </div>

          {/* Biaya Pengisian BBM */}
          <div className="space-y-1.5">
            <Label
              htmlFor="adminReturnFuelCost"
              className="text-xs font-semibold text-slate-700"
            >
              Biaya Pengisian BBM (Rp){" "}
              <span className="font-normal text-slate-400">
                (boleh dikosongkan)
              </span>
            </Label>
            <Input
              id="adminReturnFuelCost"
              type="number"
              min={0}
              value={fuelCostInput}
              onChange={(e) => setFuelCostInput(e.target.value)}
              placeholder="Kosongkan jika tidak mengisi BBM"
              className="w-full rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
            />
          </div>

          {/* Toggle Menggunakan E-Toll */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <Label
                  htmlFor="adminUseEtoll"
                  className="cursor-pointer text-xs font-bold text-slate-900"
                >
                  Menggunakan E-Toll
                </Label>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Aktifkan jika perjalanan menggunakan kartu e-toll kendaraan.
                </p>
              </div>
              <Switch
                id="adminUseEtoll"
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
                      htmlFor="adminUsedEtoll"
                      className="text-xs font-semibold text-slate-700"
                    >
                      Saldo E-Tol yang Dipakai (Rp) *
                    </Label>
                    <Input
                      id="adminUsedEtoll"
                      required={useEtoll}
                      type="number"
                      min={0}
                      value={usedEtollInput}
                      onChange={(e) => setUsedEtollInput(e.target.value)}
                      placeholder="Contoh: 25000"
                      className="w-full rounded-xl border-slate-200 bg-white font-semibold text-slate-900 placeholder:text-slate-400"
                    />
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <Label
                      htmlFor="adminTopupEtoll"
                      className="text-xs font-semibold text-slate-700"
                    >
                      Biaya Pengisian E-Tol (Rp){" "}
                      <span className="font-normal text-slate-400">
                        (opsional)
                      </span>
                    </Label>
                    <Input
                      id="adminTopupEtoll"
                      type="number"
                      min={0}
                      value={etollTopupInput}
                      onChange={(e) => setEtollTopupInput(e.target.value)}
                      placeholder="Kosongkan jika tidak isi"
                      className="w-full rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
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
                    Rp {calculatedRemainingEtoll.toLocaleString("id-ID")}
                  </strong>
                </div>
              </div>
            )}
          </div>

          {/* Dikembalikan Oleh & Kondisi Terakhir */}
          <div className="space-y-1.5">
            <Label
              htmlFor="adminReturnedBy"
              className="text-xs font-semibold text-slate-700"
            >
              Dikembalikan Oleh *
            </Label>
            <Input
              id="adminReturnedBy"
              required
              value={returnedBy}
              onChange={(e) => setReturnedBy(e.target.value)}
              className="w-full rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="adminReturnCondition"
              className="text-xs font-semibold text-slate-700"
            >
              Kondisi Terakhir Kendaraan *
            </Label>
            <Textarea
              id="adminReturnCondition"
              required
              rows={2}
              value={returnCondition}
              onChange={(e) => setReturnCondition(e.target.value)}
              className="w-full rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="rounded-xl border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting || isEtollOverBalance}
              className="rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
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
      <DialogContent className="rounded-2xl border-slate-200 bg-white text-slate-900 sm:max-w-md">
        <DialogHeader className="min-w-0 pr-10">
          <DialogTitle className="truncate text-slate-900">
            Admin Override Perpanjang — {booking?.id}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-slate-700">Batas Waktu Baru *</Label>
            <Input
              required
              type="datetime-local"
              value={newEndAt}
              onChange={(e) => setNewEndAt(e.target.value)}
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-slate-700">Alasan Perpanjangan *</Label>
            <Textarea
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Rapat di Dinas Pendidikan mundur 2 jam"
              className="rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-amber-600 text-white hover:bg-amber-700"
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
      <DialogContent className="rounded-2xl border-slate-200 bg-white text-slate-900 sm:max-w-lg">
        <DialogHeader className="min-w-0 pr-10">
          <DialogTitle className="truncate text-slate-900">
            {vehicle ? "Edit Armada" : "Tambah Armada Baru"}
          </DialogTitle>
        </DialogHeader>
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <Label className="text-slate-700">Nama Kendaraan *</Label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Toyota Innova Zenix"
              className="rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-slate-700">Nomor Polisi *</Label>
            <Input
              required
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value)}
              placeholder="BK 1234 AB"
              className="rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-slate-700">Tipe</Label>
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
              <SelectTrigger className="w-full rounded-xl border-slate-200 bg-white text-slate-900">
                <SelectValue>{type}</SelectValue>
              </SelectTrigger>
              <SelectContent className="border-slate-200 bg-white text-slate-900">
                <SelectItem value="MOBIL">MOBIL</SelectItem>
                <SelectItem value="BUS">BUS</SelectItem>
                <SelectItem value="MOTOR">MOTOR</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-slate-700">Kapasitas Kursi *</Label>
            <Input
              required
              type="number"
              min={1}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-slate-700">Odometer (KM)</Label>
              <Input
                type="number"
                min={0}
                value={currentKm}
                onChange={(e) => setCurrentKm(Number(e.target.value))}
                className="rounded-xl border-slate-200 bg-white text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-slate-700">Maksimal Bar BBM *</Label>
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
                className="rounded-xl border-slate-200 bg-white text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-slate-700">
                BBM Saat Ini (0–{maxFuelBar} Bar)
              </Label>
              <Input
                type="number"
                min={0}
                max={maxFuelBar}
                value={currentFuelBar}
                onChange={(e) => setCurrentFuelBar(Number(e.target.value))}
                className="rounded-xl border-slate-200 bg-white text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-slate-700">Saldo E-Toll (Rp)</Label>
              <Input
                type="number"
                min={0}
                value={etollBalance}
                onChange={(e) => setEtollBalance(Number(e.target.value))}
                className="rounded-xl border-slate-200 bg-white text-slate-900"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-slate-700">Status Aktif</Label>
            <Select
              value={activeStatus}
              onValueChange={(v) => {
                if (v) setActiveStatus(v as VehicleActiveStatus);
              }}
            >
              <SelectTrigger className="w-full rounded-xl border-slate-200 bg-white text-slate-900">
                <SelectValue>{activeStatus}</SelectValue>
              </SelectTrigger>
              <SelectContent className="border-slate-200 bg-white text-slate-900">
                <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                <SelectItem value="MAINTENANCE">MAINTENANCE</SelectItem>
                <SelectItem value="NON_ACTIVE">NON_ACTIVE</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-slate-700">Status Aktivitas</Label>
            <Select
              value={activityStatus}
              onValueChange={(v) => {
                if (v) setActivityStatus(v as VehicleActivityStatus);
              }}
            >
              <SelectTrigger className="w-full rounded-xl border-slate-200 bg-white text-slate-900">
                <SelectValue>{activityStatus}</SelectValue>
              </SelectTrigger>
              <SelectContent className="border-slate-200 bg-white text-slate-900">
                <SelectItem value="AVAILABLE">AVAILABLE</SelectItem>
                <SelectItem value="IN_USE">IN_USE</SelectItem>
                <SelectItem value="SHUTTLE_BUS">SHUTTLE_BUS</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter className="pt-2 sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-indigo-600 text-white hover:bg-indigo-700"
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
      <DialogContent className="rounded-2xl border-slate-200 bg-white text-slate-900 sm:max-w-lg">
        <DialogHeader className="min-w-0 pr-10">
          <DialogTitle className="truncate text-slate-900">
            Jadwalkan Maintenance Armada
          </DialogTitle>
        </DialogHeader>
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <Label className="text-slate-700">Armada *</Label>
            <Select
              value={vehicleId || null}
              onValueChange={(val) => {
                const nextId = val ?? "";
                setVehicleId(nextId);
                const v = vehicles.find((x) => x.id === nextId);
                if (v) setKilometer(v.currentKm);
              }}
            >
              <SelectTrigger className="w-full rounded-xl border-slate-200 bg-white text-slate-900">
                <SelectValue placeholder="Pilih armada">
                  {selectedVehicle
                    ? `${selectedVehicle.name} (${selectedVehicle.plateNumber})`
                    : "Pilih armada"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="border-slate-200 bg-white text-slate-900">
                {vehicles.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name} ({v.plateNumber})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-slate-700">Kategori *</Label>
            <Select
              value={type}
              onValueChange={(v) => {
                if (v) setType(v as MaintenanceType);
              }}
            >
              <SelectTrigger className="w-full rounded-xl border-slate-200 bg-white text-slate-900">
                <SelectValue>{type}</SelectValue>
              </SelectTrigger>
              <SelectContent className="border-slate-200 bg-white text-slate-900">
                <SelectItem value="SERVIS">SERVIS</SelectItem>
                <SelectItem value="PERBAIKAN">PERBAIKAN</SelectItem>
                <SelectItem value="PAJAK_KIR">PAJAK_KIR</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-slate-700">Mulai *</Label>
            <Input
              required
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-slate-700">Estimasi Selesai *</Label>
            <Input
              required
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-slate-700">Jenis Pengerjaan *</Label>
            <Input
              required
              value={repairType}
              onChange={(e) => setRepairType(e.target.value)}
              placeholder="Contoh: Servis 40.000 KM & Ganti Oli"
              className="rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-slate-700">Driver Pengantar</Label>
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
            <Label className="text-slate-700">Estimasi Biaya (Rp)</Label>
            <Input
              type="number"
              min={0}
              value={cost}
              onChange={(e) => setCost(Number(e.target.value))}
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-slate-700">Keterangan</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>
          <DialogFooter className="pt-2 sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-indigo-600 text-white hover:bg-indigo-700"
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
      <DialogContent className="rounded-2xl border-slate-200 bg-white text-slate-900 sm:max-w-md">
        <DialogHeader className="min-w-0 pr-10">
          <DialogTitle className="truncate text-slate-900">
            Catat Serah Terima Kunci
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <Label className="text-slate-700">Armada *</Label>
            <Select
              value={vehicleId || null}
              onValueChange={(v) => setVehicleId(v ?? "")}
            >
              <SelectTrigger className="w-full rounded-xl border-slate-200 bg-white text-slate-900">
                <SelectValue placeholder="Pilih armada">
                  {selectedVehicle
                    ? `${selectedVehicle.name} (${selectedVehicle.plateNumber})`
                    : "Pilih armada"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="border-slate-200 bg-white text-slate-900">
                {vehicles.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name} ({v.plateNumber})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-slate-700">Jenis Referensi *</Label>
            <Select
              value={referenceType}
              onValueChange={(v) => {
                if (v) setReferenceType(v as "BOOKING" | "MAINTENANCE");
              }}
            >
              <SelectTrigger className="w-full rounded-xl border-slate-200 bg-white text-slate-900">
                <SelectValue>{referenceType}</SelectValue>
              </SelectTrigger>
              <SelectContent className="border-slate-200 bg-white text-slate-900">
                <SelectItem value="BOOKING">BOOKING</SelectItem>
                <SelectItem value="MAINTENANCE">MAINTENANCE</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-slate-700">ID Referensi *</Label>
            <Input
              required
              list="ref-suggestions"
              value={referenceId}
              onChange={(e) => setReferenceId(e.target.value)}
              placeholder="Pilih atau ketik ID Booking / Maintenance"
              className="rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
            />
            <datalist id="ref-suggestions">
              {referenceType === "BOOKING"
                ? bookings.map((b) => <option key={b.id} value={b.id} />)
                : maintenances.map((m) => <option key={m.id} value={m.id} />)}
            </datalist>
          </div>
          <div className="space-y-1">
            <Label className="text-slate-700">Nama Pengambil Kunci *</Label>
            <Input
              required
              value={takerName}
              onChange={(e) => setTakerName(e.target.value)}
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-slate-700">Catatan</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-indigo-600 text-white hover:bg-indigo-700"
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
      <DialogContent className="rounded-2xl border-slate-200 bg-white text-slate-900 sm:max-w-md">
        <DialogHeader className="min-w-0 pr-10">
          <DialogTitle className="truncate text-slate-900">
            Terima Pengembalian Kunci
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <Label className="text-slate-700">Dikembalikan Oleh *</Label>
            <Input
              required
              value={returnedBy}
              onChange={(e) => setReturnedBy(e.target.value)}
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-slate-700">
              Kondisi Kunci &amp; Kelengkapan *
            </Label>
            <Textarea
              required
              value={returnCondition}
              onChange={(e) => setReturnCondition(e.target.value)}
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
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
      <DialogContent className="rounded-2xl border-slate-200 bg-white text-slate-900 sm:max-w-lg">
        <DialogHeader className="min-w-0 pr-10">
          <DialogTitle className="truncate text-slate-900">
            Tambah Jadwal Rutin / Shuttle
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <Label className="text-slate-700">Nama Jadwal *</Label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Shuttle Pagi Karyawan"
              className="rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-slate-700">Rute Perjalanan *</Label>
            <Input
              required
              value={route}
              onChange={(e) => setRoute(e.target.value)}
              placeholder="Ringroad → Gatot Subroto → Kantor Pusat"
              className="rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-slate-700">Armada *</Label>
              <Select
                value={vehicleId || null}
                onValueChange={(v) => setVehicleId(v ?? "")}
              >
                <SelectTrigger className="w-full rounded-xl border-slate-200 bg-white text-slate-900">
                  <SelectValue placeholder="Pilih armada">
                    {selectedVehicle
                      ? `${selectedVehicle.name} (${selectedVehicle.plateNumber})`
                      : "Pilih armada"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="border-slate-200 bg-white text-slate-900">
                  {vehicles.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.name} ({v.plateNumber})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-slate-700">Driver</Label>
              <DriverCombobox
                drivers={drivers}
                value={userId}
                onSelect={(id) => setUserId(id)}
                placeholder="Pilih driver..."
                emptyOptionLabel="Tanpa Driver (Opsional)"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-slate-700">Jam Mulai *</Label>
              <Input
                required
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="rounded-xl border-slate-200 bg-white text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-slate-700">Jam Selesai *</Label>
              <Input
                required
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="rounded-xl border-slate-200 bg-white text-slate-900"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-slate-700">Hari Aktif *</Label>
            <div className="flex flex-wrap gap-3 pt-1">
              {DAYS.map((d) => (
                <label
                  key={d.id}
                  className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700"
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
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-indigo-600 text-white hover:bg-indigo-700"
            >
              {submitting ? "Menyimpan..." : "Simpan Jadwal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}