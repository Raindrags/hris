"use client";

import { useEffect, useState } from "react";
import {
  Bike,
  Bus,
  Car,
  CheckCircle2,
  Pencil,
  Plus,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { fleetApi } from "@/app/carfleet/lib/fleet-api";
import type {
  FleetUser,
  MaintenanceLog,
  Vehicle,
} from "@/app/carfleet/types/admin-fleet";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  MaintenanceStatusBadge,
  VehicleDualBadges,
  formatDateTime,
  formatKm,
  formatRupiah,
} from "./FleetBadges";
import { MaintenanceFormDialog, VehicleFormDialog } from "./AdminFleetModals";

interface FleetMaintenanceTabProps {
  vehicles: Vehicle[];
  maintenances: MaintenanceLog[];
  drivers: FleetUser[];
  onDataChanged: () => void;
}

export function FleetMaintenanceTab({
  vehicles,
  maintenances,
  drivers,
  onDataChanged,
}: FleetMaintenanceTabProps) {
  const [vehicleDialogOpen, setVehicleDialogOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [maintDialogOpen, setMaintDialogOpen] = useState(false);
  const [updatingMaintId, setUpdatingMaintId] = useState<string | null>(null);

  // Sinkronisasi otomatis data Master Armada (Odometer, BBM, E-Toll, Status)
  // setelah transaksi peminjaman selesai di perangkat peminjam/driver
  useEffect(() => {
    const isAnyModalOpen = vehicleDialogOpen || maintDialogOpen;
    if (isAnyModalOpen) return;

    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") {
        onDataChanged();
      }
    };

    const intervalId = setInterval(refreshIfVisible, 15_000);
    window.addEventListener("focus", refreshIfVisible);
    document.addEventListener("visibilitychange", refreshIfVisible);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener("focus", refreshIfVisible);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [onDataChanged, vehicleDialogOpen, maintDialogOpen]);

  const renderVehicleIcon = (type: Vehicle["type"]) => {
    if (type === "BUS") return <Bus className="h-5 w-5" />;
    if (type === "MOTOR") return <Bike className="h-5 w-5" />;
    return <Car className="h-5 w-5" />;
  };

  const handleCompleteMaintenance = async (m: MaintenanceLog) => {
    setUpdatingMaintId(m.id);
    try {
      await fleetApi.updateMaintenance(m.id, { status: "COMPLETED" });
      toast.success(`Maintenance ${m.id} ditandai selesai.`);
      onDataChanged();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memperbarui maintenance.",
      );
    } finally {
      setUpdatingMaintId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Bagian Master Armada */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Master Armada ({vehicles.length} Unit)
            </h2>
            <p className="text-xs text-slate-500">
              Kelola status operasional, kapasitas, odometer, bar BBM, dan saldo
              e-toll.
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setEditingVehicle(null);
              setVehicleDialogOpen(true);
            }}
            className="rounded-xl bg-indigo-600 text-xs hover:bg-indigo-700"
          >
            <Plus className="mr-1.5 h-4 w-4" /> Tambah Armada
          </Button>
        </div>

        {vehicles.length === 0 ? (
          <Card className="rounded-2xl border-dashed p-10 text-center text-sm text-slate-400">
            Belum ada armada terdaftar.
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {vehicles.map((v) => {
              const maxFuel = v.maxFuelBar ?? 8;
              const currentFuel = Math.min(v.currentFuelBar ?? maxFuel, maxFuel);

              return (
                <Card
                  key={v.id}
                  className="rounded-2xl border-slate-200 shadow-xs"
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                          {renderVehicleIcon(v.type)}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {v.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {v.plateNumber} • {v.type} • {v.capacity} kursi
                          </p>
                        </div>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 rounded-lg"
                        onClick={() => {
                          setEditingVehicle(v);
                          setVehicleDialogOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    <VehicleDualBadges vehicle={v} />

                    <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-center text-xs">
                      <div>
                        <span className="block text-[10px] text-slate-400">
                          Odometer
                        </span>
                        <span className="font-bold text-slate-800">
                          {formatKm(v.currentKm)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400">
                          BBM
                        </span>
                        <span className="font-bold text-slate-800">
                          {currentFuel} / {maxFuel} bar
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400">
                          E-Toll
                        </span>
                        <span className="font-bold text-slate-800">
                          {formatRupiah(v.etollBalance)}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Bagian Jadwal & Riwayat Maintenance */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Jadwal &amp; Riwayat Maintenance ({maintenances.length})
            </h2>
            <p className="text-xs text-slate-500">
              Servis berkala, perbaikan, dan perpanjangan pajak/KIR yang
              otomatis memblokir kalender peminjaman.
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setMaintDialogOpen(true)}
            className="rounded-xl text-xs"
          >
            <Wrench className="mr-1.5 h-3.5 w-3.5" /> Jadwalkan Maintenance
          </Button>
        </div>

        {maintenances.length === 0 ? (
          <Card className="rounded-2xl border-dashed p-10 text-center text-sm text-slate-400">
            Belum ada catatan maintenance.
          </Card>
        ) : (
          <div className="space-y-3">
            {maintenances.map((m) => {
              const vehicle =
                m.vehicle || vehicles.find((v) => v.id === m.vehicleId);
              return (
                <Card
                  key={m.id}
                  className="rounded-2xl border-slate-200 shadow-xs"
                >
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-slate-900">
                          {m.id}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {m.type}
                        </span>
                        <MaintenanceStatusBadge status={m.status} />
                      </div>
                      <p className="text-sm font-bold text-slate-900">
                        {m.repairType} —{" "}
                        {vehicle
                          ? `${vehicle.name} (${vehicle.plateNumber})`
                          : m.vehicleId}
                      </p>
                      <p className="text-slate-500">
                        Jadwal: {formatDateTime(m.startAt)} →{" "}
                        {formatDateTime(m.endAt)} • Driver/PIC:{" "}
                        {m.driverName || "-"} • KM: {formatKm(m.kilometer)} •
                        Biaya:{" "}
                        <strong className="text-slate-800">
                          {formatRupiah(m.cost)}
                        </strong>
                      </p>
                      {m.description && (
                        <p className="text-slate-600">{m.description}</p>
                      )}
                    </div>

                    {m.status !== "COMPLETED" && (
                      <Button
                        size="sm"
                        disabled={updatingMaintId === m.id}
                        onClick={() => handleCompleteMaintenance(m)}
                        className="shrink-0 rounded-xl bg-emerald-600 text-xs hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" /> Tandai
                        Selesai
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <VehicleFormDialog
        open={vehicleDialogOpen}
        vehicle={editingVehicle}
        onClose={() => setVehicleDialogOpen(false)}
        onSuccess={onDataChanged}
      />

      <MaintenanceFormDialog
        open={maintDialogOpen}
        vehicles={vehicles}
        drivers={drivers}
        onClose={() => setMaintDialogOpen(false)}
        onSuccess={onDataChanged}
      />
    </div>
  );
}