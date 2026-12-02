"use client";

import { useEffect, useState } from "react";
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
import { Button } from "@/components/ui/button";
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
import { Checkbox } from "@/components/ui/checkbox";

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
  const [driverId, setDriverId] = useState("SELF_DRIVE");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (booking) {
      setVehicleId(
        booking.vehicleId ||
          vehicles.find((v) => v.activeStatus === "ACTIVE")?.id ||
          "",
      );
      setDriverId(booking.driverId || "SELF_DRIVE");
      setNote(booking.note || "");
    }
  }, [booking, vehicles]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !vehicleId) return;
    setSubmitting(true);
    try {
      const driver = drivers.find((d) => d.id === driverId);
      const isAlternative = Boolean(
        booking.vehicleId && booking.vehicleId !== vehicleId,
      );
      await fleetApi.approveBooking(booking.id, {
        vehicleId,
        driverId: driverId === "SELF_DRIVE" ? null : driverId,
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
            <Select value={vehicleId} onValueChange={setVehicleId}>
              <SelectTrigger className="rounded-xl">
                <SelectValue placeholder="Pilih unit kendaraan" />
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
            <Select value={driverId} onValueChange={setDriverId}>
              <SelectTrigger className="rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SELF_DRIVE">
                  Self-Drive (Tanpa Driver)
                </SelectItem>
                {drivers.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name} {d.phone ? `(${d.phone})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
      setEndKm((booking.startKm || vehicle?.currentKm || 0) + 10);
      setCurrentFuelBar(vehicle?.currentFuelBar ?? 5);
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
            <Label>Bar BBM Akhir (0–8) *</Label>
            <Input
              required
              type="number"
              min={0}
              max={8}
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
  const [currentFuelBar, setCurrentFuelBar] = useState(6);
  const [etollBalance, setEtollBalance] = useState(0);
  const [activeStatus, setActiveStatus] =
    useState<VehicleActiveStatus>("ACTIVE");
  const [activityStatus, setActivityStatus] =
    useState<VehicleActivityStatus>("AVAILABLE");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (vehicle) {
      setName(vehicle.name);
      setPlateNumber(vehicle.plateNumber);
      setType(vehicle.type);
      setCapacity(vehicle.capacity);
      setCurrentKm(vehicle.currentKm);
      setCurrentFuelBar(vehicle.currentFuelBar);
      setEtollBalance(vehicle.etollBalance);
      setActiveStatus(vehicle.activeStatus);
      setActivityStatus(vehicle.activityStatus);
    } else {
      setName("");
      setPlateNumber("");
      setType("MOBIL");
      setCapacity(7);
      setCurrentKm(0);
      setCurrentFuelBar(6);
      setEtollBalance(0);
      setActiveStatus("ACTIVE");
      setActivityStatus("AVAILABLE");
    }
  }, [vehicle, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const payload = {
      name: name.trim(),
      plateNumber: plateNumber.trim().toUpperCase(),
      type,
      capacity: Number(capacity),
      currentKm: Number(currentKm),
      currentFuelBar: Number(currentFuelBar),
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
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label>Nomor Polisi *</Label>
            <Input
              required
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label>Tipe</Label>
            <Select
              value={type}
              onValueChange={(v) => setType(v as VehicleType)}
            >
              <SelectTrigger className="rounded-xl">
                <SelectValue />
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
            <Label>Saldo E-Toll (Rp)</Label>
            <Input
              type="number"
              min={0}
              value={etollBalance}
              onChange={(e) => setEtollBalance(Number(e.target.value))}
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label>Status Aktif</Label>
            <Select
              value={activeStatus}
              onValueChange={(v) => setActiveStatus(v as VehicleActiveStatus)}
            >
              <SelectTrigger className="rounded-xl">
                <SelectValue />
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
              onValueChange={(v) =>
                setActivityStatus(v as VehicleActivityStatus)
              }
            >
              <SelectTrigger className="rounded-xl">
                <SelectValue />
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
  const [driverName, setDriverName] = useState("");
  const [repairType, setRepairType] = useState("");
  const [kilometer, setKilometer] = useState(0);
  const [cost, setCost] = useState(0);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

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
              value={vehicleId}
              onValueChange={(val) => {
                setVehicleId(val);
                const v = vehicles.find((x) => x.id === val);
                if (v) setKilometer(v.currentKm);
              }}
            >
              <SelectTrigger className="rounded-xl">
                <SelectValue placeholder="Pilih armada" />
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
              onValueChange={(v) => setType(v as MaintenanceType)}
            >
              <SelectTrigger className="rounded-xl">
                <SelectValue />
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
            <Input
              list="driver-suggestions"
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              className="rounded-xl"
            />
            <datalist id="driver-suggestions">
              {drivers.map((d) => (
                <option key={d.id} value={d.name} />
              ))}
            </datalist>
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
            <Select value={vehicleId} onValueChange={setVehicleId}>
              <SelectTrigger className="rounded-xl">
                <SelectValue placeholder="Pilih armada" />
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
              onValueChange={(v) =>
                setReferenceType(v as "BOOKING" | "MAINTENANCE")
              }
            >
              <SelectTrigger className="rounded-xl">
                <SelectValue />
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
              <Select value={vehicleId} onValueChange={setVehicleId}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Pilih armada" />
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
              <Select value={userId} onValueChange={setUserId}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Pilih driver" />
                </SelectTrigger>
                <SelectContent>
                  {drivers.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
