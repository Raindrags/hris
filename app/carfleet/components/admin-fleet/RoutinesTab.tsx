"use client";

import { useState } from "react";
import { Bus, Clock, MapPin, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { fleetApi } from "@/app/carfleet/lib/fleet-api";
import type {
  FleetUser,
  RoutineSchedule,
  Vehicle,
} from "@/app/carfleet/types/admin-fleet";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { RoutineFormDialog } from "./AdminFleetModals";

const DAY_MAP: Record<number, string> = {
  1: "Sen",
  2: "Sel",
  3: "Rab",
  4: "Kam",
  5: "Jum",
  6: "Sab",
  7: "Min",
};

interface RoutinesTabProps {
  routines: RoutineSchedule[];
  vehicles: Vehicle[];
  drivers: FleetUser[];
  onDataChanged: () => void;
}

export function RoutinesTab({
  routines,
  vehicles,
  drivers,
  onDataChanged,
}: RoutinesTabProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleToggle = async (routine: RoutineSchedule, checked: boolean) => {
    setBusyId(routine.id);
    try {
      await fleetApi.updateRoutine(routine.id, { isActive: checked });
      toast.success(
        `Jadwal ${routine.name} ${checked ? "diaktifkan" : "dinonaktifkan"}.`,
      );
      onDataChanged();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengubah status jadwal.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (routine: RoutineSchedule) => {
    if (!window.confirm(`Hapus jadwal rutin "${routine.name}"?`)) return;
    setBusyId(routine.id);
    try {
      await fleetApi.deleteRoutine(routine.id);
      toast.success("Jadwal rutin dihapus.");
      onDataChanged();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menghapus jadwal rutin.",
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            Jadwal Rutin / Shuttle Bus ({routines.length})
          </h2>
          <p className="text-xs text-slate-500">
            Jadwal aktif akan otomatis mengunci slot jam kendaraan pada kalender
            peminjam dan muncul di bursa Ride Share.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setDialogOpen(true)}
          className="rounded-xl bg-indigo-600 text-xs hover:bg-indigo-700"
        >
          <Plus className="mr-1.5 h-4 w-4" /> Tambah Jadwal Rutin
        </Button>
      </div>

      {routines.length === 0 ? (
        <Card className="rounded-2xl border-dashed p-10 text-center text-sm text-slate-400">
          Belum ada jadwal rutin / shuttle terdaftar.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {routines.map((rt) => {
            const vehicle =
              rt.vehicle || vehicles.find((v) => v.id === rt.vehicleId);
            const driver = rt.driver || drivers.find((d) => d.id === rt.userId);
            return (
              <Card
                key={rt.id}
                className="rounded-2xl border-slate-200 shadow-xs"
              >
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {rt.name}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5 text-indigo-500" />{" "}
                        {rt.route}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={rt.isActive}
                        disabled={busyId === rt.id}
                        onCheckedChange={(checked) => handleToggle(rt, checked)}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={busyId === rt.id}
                        onClick={() => handleDelete(rt)}
                        className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Bus className="h-3.5 w-3.5 text-slate-400" />
                      {vehicle
                        ? `${vehicle.name} (${vehicle.plateNumber})`
                        : rt.vehicleId}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      {rt.startTime} – {rt.endTime}
                    </span>
                    <span>
                      Driver: <strong>{driver?.name || "-"}</strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {rt.activeDays.map((d) => (
                      <span
                        key={d}
                        className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700"
                      >
                        {DAY_MAP[d] || d}
                      </span>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <RoutineFormDialog
        open={dialogOpen}
        vehicles={vehicles}
        drivers={drivers}
        onClose={() => setDialogOpen(false)}
        onSuccess={onDataChanged}
      />
    </div>
  );
}
