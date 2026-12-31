"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRightLeft,
  CalendarClock,
  Car,
  Loader2,
  MessageSquareShare,
  Pencil,
  Plus,
  Send,
  Trash2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  fleetApi,
  type CreateRoutinePayload,
} from "@/app/carfleet/lib/fleet-api";
import type {
  FleetUser,
  RoutineDriverDelegation,
  RoutineSchedule,
  Vehicle,
} from "@/app/carfleet/types/admin-fleet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface RoutinesTabProps {
  routines: RoutineSchedule[];
  vehicles: Vehicle[];
  drivers: FleetUser[];
  onDataChanged: () => void;
}

type RoutineCompat = RoutineSchedule & {
  userId?: string | null;
  vehicleId?: string;
  user?: { id?: string; name?: string; phone?: string | null } | null;
  driver?: { id?: string; name?: string; phone?: string | null } | null;
};

interface VehicleRoutineDraft {
  vehicleId: string;
  defaultDriverId: string;
  activeDays: number[];
  dayDrivers: Record<number, string>;
}

interface MatrixCellEntry {
  routineId: string;
  routineName: string;
  startTime: string;
  endTime: string;
  driverName: string;
  isDelegatedToday: boolean;
  originalDriverName?: string;
  delegationReason?: string;
  isActive: boolean;
}

interface VehicleMatrixRow {
  vehicleKey: string;
  vehicleName: string;
  plateNumber: string;
  days: Record<number, MatrixCellEntry[]>;
}

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 7] as const;

const DAY_LABELS: Record<number, string> = {
  1: "Sen",
  2: "Sel",
  3: "Rab",
  4: "Kam",
  5: "Jum",
  6: "Sab",
  7: "Min",
};

const DAY_FULL_LABELS: Record<number, string> = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
  6: "Sabtu",
  7: "Minggu",
};

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getTodayDayNumber(): number {
  const day = new Date().getDay();
  return day === 0 ? 7 : day;
}

function createEmptyVehicleDraft(): VehicleRoutineDraft {
  return {
    vehicleId: "",
    defaultDriverId: "",
    activeDays: [1, 2, 3, 4, 5],
    dayDrivers: {
      1: "",
      2: "",
      3: "",
      4: "",
      5: "",
      6: "",
      7: "",
    },
  };
}

function formatDayList(days?: number[]): string {
  if (!days || days.length === 0) return "-";
  return [...days]
    .sort((a, b) => a - b)
    .map((d) => DAY_LABELS[d] || String(d))
    .join(", ");
}

export function RoutinesTab({
  routines,
  vehicles,
  drivers,
  onDataChanged,
}: RoutinesTabProps) {
  const [subView, setSubView] = useState<"schedules" | "delegations">(
    "schedules",
  );
  const [delegations, setDelegations] = useState<RoutineDriverDelegation[]>([]);
  const [loadingDelegations, setLoadingDelegations] = useState(false);

  // State tombol pengingat WA & toggle status
  const [remindingId, setRemindingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Modal Form Edit Jadwal Rutin (hanya jam & hari)
  const [editTargetRoutine, setEditTargetRoutine] =
    useState<RoutineSchedule | null>(null);
  const [editingRoutine, setEditingRoutine] = useState(false);
  const [editRoutineForm, setEditRoutineForm] = useState<{
    startTime: string;
    endTime: string;
    activeDays: number[];
  }>({
    startTime: "06:30",
    endTime: "08:00",
    activeDays: [],
  });

  // Modal Konfirmasi Hapus Jadwal Rutin
  const [deleteTargetRoutine, setDeleteTargetRoutine] =
    useState<RoutineSchedule | null>(null);
  const [deletingRoutine, setDeletingRoutine] = useState(false);

  // Modal Form Tambah Jadwal Rutin
  const [showCreateRoutineModal, setShowCreateRoutineModal] = useState(false);
  const [creatingRoutine, setCreatingRoutine] = useState(false);
  const [routineForm, setRoutineForm] = useState({
    name: "",
    route: "",
    startTime: "06:30",
    endTime: "08:00",
    isActive: true,
  });
  const [vehicleDrafts, setVehicleDrafts] = useState<VehicleRoutineDraft[]>([
    createEmptyVehicleDraft(),
  ]);

  // Modal Form Pengalihan Tugas Driver
  const [showDelegationModal, setShowDelegationModal] = useState(false);
  const [submittingDelegation, setSubmittingDelegation] = useState(false);
  const [cancelTargetDelegation, setCancelTargetDelegation] =
    useState<RoutineDriverDelegation | null>(null);
  const [cancellingDelegation, setCancellingDelegation] = useState(false);
  const [delegationForm, setDelegationForm] = useState({
    routineScheduleId: "",
    delegateDriverId: "",
    startDate: getTodayIsoDate(),
    endDate: getTodayIsoDate(),
    reason: "",
  });

  const loadDelegations = useCallback(async () => {
    setLoadingDelegations(true);
    try {
      const list = await fleetApi.getRoutineDelegations();
      setDelegations(list);
    } catch {
      // Abaikan jika endpoint belum terisi data
    } finally {
      setLoadingDelegations(false);
    }
  }, []);

  useEffect(() => {
    loadDelegations();
  }, [loadDelegations]);

  const todayStr = useMemo(() => getTodayIsoDate(), []);
  const todayDayNum = useMemo(() => getTodayDayNumber(), []);

  const getAssignedDriver = useCallback(
    (routine: RoutineSchedule) => {
      const r = routine as RoutineCompat;
      return (
        drivers.find((d) => d.id === r.userId) ||
        r.user ||
        r.driver ||
        null
      );
    },
    [drivers],
  );

  // Peta pengalihan tugas yang aktif hari ini per routineScheduleId
  const activeTodayDelegationMap = useMemo(() => {
    const map = new Map<string, RoutineDriverDelegation>();
    for (const del of delegations) {
      if (del.status !== "ACTIVE") continue;
      const start = del.startDate.slice(0, 10);
      const end = del.endDate.slice(0, 10);
      if (start <= todayStr && end >= todayStr) {
        map.set(del.routineScheduleId, del);
      }
    }
    return map;
  }, [delegations, todayStr]);

  // Matriks ringkasan nama supir per hari (Sen-Min) untuk masing-masing mobil
  const vehicleMatrixRows = useMemo<VehicleMatrixRow[]>(() => {
    const map = new Map<string, VehicleMatrixRow>();
    for (const routine of routines) {
      const r = routine as RoutineCompat;
      const vehicleId = r.vehicleId || routine.vehicle?.id || "";
      const vehicleObj =
        routine.vehicle || vehicles.find((v) => v.id === vehicleId);
      const vehicleKey = vehicleId || vehicleObj?.plateNumber || routine.id;
      if (!map.has(vehicleKey)) {
        map.set(vehicleKey, {
          vehicleKey,
          vehicleName: vehicleObj?.name || "Kendaraan",
          plateNumber: vehicleObj?.plateNumber || "-",
          days: { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] },
        });
      }
      const row = map.get(vehicleKey)!;
      const assignedDriver = getAssignedDriver(routine);
      const todayDelegation = activeTodayDelegationMap.get(routine.id);
      for (const day of routine.activeDays || []) {
        if (day < 1 || day > 7) continue;
        const isDelegatedToday =
          day === todayDayNum && Boolean(todayDelegation);
        row.days[day].push({
          routineId: routine.id,
          routineName: routine.name,
          startTime: routine.startTime,
          endTime: routine.endTime,
          driverName: isDelegatedToday
            ? todayDelegation?.delegateDriver?.name || "Driver Pengganti"
            : assignedDriver?.name || "Belum ditentukan",
          isDelegatedToday,
          originalDriverName: assignedDriver?.name,
          delegationReason: todayDelegation?.reason,
          isActive: routine.isActive,
        });
      }
    }
    const rows = Array.from(map.values());
    for (const row of rows) {
      for (const day of DAY_ORDER) {
        row.days[day].sort((a, b) => a.startTime.localeCompare(b.startTime));
      }
    }
    return rows.sort((a, b) => a.vehicleName.localeCompare(b.vehicleName));
  }, [
    routines,
    vehicles,
    getAssignedDriver,
    activeTodayDelegationMap,
    todayDayNum,
  ]);

  const resetCreateRoutineForm = () => {
    setRoutineForm({
      name: "",
      route: "",
      startTime: "06:30",
      endTime: "08:00",
      isActive: true,
    });
    setVehicleDrafts([createEmptyVehicleDraft()]);
  };

  const handleAddVehicleDraft = () => {
    setVehicleDrafts((prev) => [...prev, createEmptyVehicleDraft()]);
  };

  const handleRemoveVehicleDraft = (index: number) => {
    setVehicleDrafts((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index),
    );
  };

  const handleUpdateDraftField = (
    index: number,
    field: "vehicleId" | "defaultDriverId",
    value: string,
  ) => {
    setVehicleDrafts((prev) =>
      prev.map((draft, idx) =>
        idx === index ? { ...draft, [field]: value } : draft,
      ),
    );
  };

  const handleToggleDraftDay = (index: number, day: number) => {
    setVehicleDrafts((prev) =>
      prev.map((draft, idx) => {
        if (idx !== index) return draft;
        const isActive = draft.activeDays.includes(day);
        if (isActive) {
          return {
            ...draft,
            activeDays: draft.activeDays.filter((d) => d !== day),
          };
        }
        const nextDayDrivers = { ...draft.dayDrivers };
        if (!nextDayDrivers[day] && draft.defaultDriverId) {
          nextDayDrivers[day] = draft.defaultDriverId;
        }
        return {
          ...draft,
          activeDays: [...draft.activeDays, day].sort((a, b) => a - b),
          dayDrivers: nextDayDrivers,
        };
      }),
    );
  };

  const handleUpdateDayDriver = (
    index: number,
    day: number,
    driverId: string,
  ) => {
    setVehicleDrafts((prev) =>
      prev.map((draft, idx) => {
        if (idx !== index) return draft;
        return {
          ...draft,
          dayDrivers: {
            ...draft.dayDrivers,
            [day]: driverId,
          },
        };
      }),
    );
  };

  const handleApplyDefaultDriver = (index: number) => {
    setVehicleDrafts((prev) =>
      prev.map((draft, idx) => {
        if (idx !== index) return draft;
        if (!draft.defaultDriverId) return draft;
        const nextDayDrivers = { ...draft.dayDrivers };
        for (const day of draft.activeDays) {
          nextDayDrivers[day] = draft.defaultDriverId;
        }
        return { ...draft, dayDrivers: nextDayDrivers };
      }),
    );
  };

  const handleSendWaReminder = async (routine: RoutineSchedule) => {
    if (!routine.isActive) {
      toast.error(
        "Jadwal rutin ini dalam status NONAKTIF. Aktifkan terlebih dahulu untuk mengirim pengingat kunci.",
      );
      return;
    }
    setRemindingId(routine.id);
    try {
      const res = await fleetApi.sendRoutineKeyReminder(routine.id);
      toast.success(
        `Pengingat ambil kunci berhasil dikirim via WhatsApp ke ${res.recipientName} (${res.recipientPhone})${res.isDelegated ? " [Driver Pengganti]" : ""}.`,
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal mengirim pengingat WhatsApp ke driver.",
      );
    } finally {
      setRemindingId(null);
    }
  };

  const handleToggleActive = async (routine: RoutineSchedule) => {
    setTogglingId(routine.id);
    try {
      await fleetApi.updateRoutine(routine.id, { isActive: !routine.isActive });
      toast.success(
        !routine.isActive
          ? "Jadwal rutin diaktifkan. Pengingat kunci WA otomatis aktif."
          : "Jadwal rutin dinonaktifkan. Pengingat kunci WA dihentikan.",
      );
      onDataChanged();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengubah status jadwal.",
      );
    } finally {
      setTogglingId(null);
    }
  };

  // Buka modal edit khusus jam & hari
  const openEditRoutine = (routine: RoutineSchedule) => {
    setEditTargetRoutine(routine);
    setEditRoutineForm({
      startTime: routine.startTime || "06:30",
      endTime: routine.endTime || "08:00",
      activeDays: [...(routine.activeDays || [])].sort((a, b) => a - b),
    });
  };

  const handleToggleEditDay = (day: number) => {
    setEditRoutineForm((prev) => {
      const exists = prev.activeDays.includes(day);
      const nextDays = exists
        ? prev.activeDays.filter((d) => d !== day)
        : [...prev.activeDays, day].sort((a, b) => a - b);
      return { ...prev, activeDays: nextDays };
    });
  };

  const handleUpdateRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTargetRoutine) return;

    if (editRoutineForm.startTime >= editRoutineForm.endTime) {
      toast.error(
        "Jam selesai jadwal rutin harus lebih besar dari jam mulai.",
      );
      return;
    }

    if (editRoutineForm.activeDays.length === 0) {
      toast.error("Pilih minimal 1 hari aktif untuk jadwal rutin.");
      return;
    }

    setEditingRoutine(true);
    try {
      await fleetApi.updateRoutine(editTargetRoutine.id, {
        startTime: editRoutineForm.startTime,
        endTime: editRoutineForm.endTime,
        activeDays: [...editRoutineForm.activeDays].sort((a, b) => a - b),
      });
      toast.success("Jam dan hari jadwal rutin berhasil diperbarui.");
      setEditTargetRoutine(null);
      onDataChanged();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal memperbarui jam dan hari jadwal rutin.",
      );
    } finally {
      setEditingRoutine(false);
    }
  };

  const handleConfirmDeleteRoutine = async () => {
    if (!deleteTargetRoutine) return;
    setDeletingRoutine(true);
    try {
      await fleetApi.deleteRoutine(deleteTargetRoutine.id);
      toast.success("Jadwal rutin berhasil dihapus.");
      setDeleteTargetRoutine(null);
      await loadDelegations();
      onDataChanged();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menghapus jadwal rutin.",
      );
    } finally {
      setDeletingRoutine(false);
    }
  };

  const handleCreateRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = routineForm.name.trim();
    const trimmedRoute = routineForm.route.trim();
    if (!trimmedName || !trimmedRoute) {
      toast.error("Lengkapi nama jadwal dan rute perjalanan.");
      return;
    }
    if (routineForm.startTime >= routineForm.endTime) {
      toast.error(
        "Jam selesai jadwal rutin harus lebih besar dari jam mulai.",
      );
      return;
    }
    const seenVehicles = new Set<string>();
    for (let i = 0; i < vehicleDrafts.length; i++) {
      const draft = vehicleDrafts[i];
      if (!draft.vehicleId) {
        toast.error(`Pilih kendaraan untuk Mobil #${i + 1}.`);
        return;
      }
      if (seenVehicles.has(draft.vehicleId)) {
        toast.error(
          `Mobil #${i + 1} sudah dipilih di baris lain. Gunakan satu blok per mobil.`,
        );
        return;
      }
      seenVehicles.add(draft.vehicleId);
      if (draft.activeDays.length === 0) {
        const vehicleObj = vehicles.find((v) => v.id === draft.vehicleId);
        toast.error(
          `Pilih minimal 1 hari aktif untuk ${vehicleObj?.name || `Mobil #${i + 1}`}.`,
        );
        return;
      }
    }
    // Cegah driver ganda di hari yang sama antar-mobil dalam satu form saat status aktif
    if (routineForm.isActive) {
      const driverDayAssignments = new Map<string, string>();
      for (let i = 0; i < vehicleDrafts.length; i++) {
        const draft = vehicleDrafts[i];
        const vehicleObj = vehicles.find((v) => v.id === draft.vehicleId);
        const vehicleLabel = vehicleObj
          ? `${vehicleObj.name} (${vehicleObj.plateNumber})`
          : `Mobil #${i + 1}`;
        for (const day of draft.activeDays) {
          const driverId = draft.dayDrivers[day]?.trim();
          if (!driverId) continue;
          const key = `${driverId}-${day}`;
          const existingVehicle = driverDayAssignments.get(key);
          if (existingVehicle) {
            const driverName =
              drivers.find((d) => d.id === driverId)?.name || "Driver";
            toast.error(
              `Driver "${driverName}" terjadwal ganda pada hari ${DAY_FULL_LABELS[day]} di ${existingVehicle} dan ${vehicleLabel}.`,
            );
            return;
          }
          driverDayAssignments.set(key, vehicleLabel);
        }
      }
    }
    // Kirim dayDrivers secara atomik per mobil ke backend (1 transaksi per kendaraan)
    const payloads: Array<{ label: string; body: CreateRoutinePayload }> =
      vehicleDrafts.map((draft) => {
        const sortedDays = [...draft.activeDays].sort((a, b) => a - b);
        const dayDrivers: Record<string, string | null> = {};
        for (const day of sortedDays) {
          const driverId = draft.dayDrivers[day]?.trim();
          dayDrivers[String(day)] = driverId || null;
        }
        const vehicleObj = vehicles.find((v) => v.id === draft.vehicleId);
        return {
          label: vehicleObj
            ? `${vehicleObj.name} (${vehicleObj.plateNumber})`
            : "Kendaraan",
          body: {
            name: trimmedName,
            route: trimmedRoute,
            vehicleId: draft.vehicleId,
            activeDays: sortedDays,
            dayDrivers,
            startTime: routineForm.startTime,
            endTime: routineForm.endTime,
            isActive: routineForm.isActive,
          },
        };
      });
    setCreatingRoutine(true);
    let savedVehicles = 0;
    let savedSchedules = 0;
    let currentVehicleLabel = "";
    try {
      for (const payload of payloads) {
        currentVehicleLabel = payload.label;
        const res = await fleetApi.createRoutine(payload.body);
        savedVehicles += 1;
        savedSchedules += Array.isArray(res) ? res.length : 1;
      }
      toast.success(
        payloads.length > 1
          ? `${savedVehicles} mobil (${savedSchedules} jadwal rutin) berhasil ditambahkan.`
          : savedSchedules > 1
            ? `${savedSchedules} jadwal rutin berhasil ditambahkan sesuai pembagian supir per hari.`
            : "Jadwal rutin berhasil ditambahkan.",
      );
      setShowCreateRoutineModal(false);
      resetCreateRoutineForm();
      onDataChanged();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Terjadi kesalahan.";
      if (savedVehicles > 0) {
        onDataChanged();
        toast.error(
          `${savedVehicles} dari ${payloads.length} mobil tersimpan. Gagal pada ${currentVehicleLabel}: ${errorMessage}`,
        );
      } else {
        toast.error(
          payloads.length > 1
            ? `Gagal pada ${currentVehicleLabel}: ${errorMessage}`
            : errorMessage || "Gagal membuat jadwal rutin.",
        );
      }
    } finally {
      setCreatingRoutine(false);
    }
  };

  const openQuickDelegation = (routine?: RoutineSchedule) => {
    setDelegationForm({
      routineScheduleId: routine?.id || routines[0]?.id || "",
      delegateDriverId: "",
      startDate: getTodayIsoDate(),
      endDate: getTodayIsoDate(),
      reason: "",
    });
    setShowDelegationModal(true);
  };

  const handleCreateDelegation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !delegationForm.routineScheduleId ||
      !delegationForm.delegateDriverId ||
      !delegationForm.reason.trim()
    ) {
      toast.error("Pilih jadwal rutin, driver pengganti, dan isi alasannya.");
      return;
    }
    setSubmittingDelegation(true);
    try {
      await fleetApi.createRoutineDelegation(delegationForm);
      toast.success(
        "Pengalihan tugas driver disimpan & notifikasi WhatsApp dikirim ke driver pengganti.",
      );
      setShowDelegationModal(false);
      await loadDelegations();
      onDataChanged();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan pengalihan tugas driver.",
      );
    } finally {
      setSubmittingDelegation(false);
    }
  };

  const handleConfirmCancelDelegation = async () => {
    if (!cancelTargetDelegation) return;
    setCancellingDelegation(true);
    try {
      await fleetApi.cancelRoutineDelegation(cancelTargetDelegation.id);
      toast.success("Pengalihan tugas dibatalkan.");
      setCancelTargetDelegation(null);
      await loadDelegations();
      onDataChanged();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal membatalkan pengalihan.",
      );
    } finally {
      setCancellingDelegation(false);
    }
  };

  const selectedRoutineForDelegation = useMemo(
    () => routines.find((r) => r.id === delegationForm.routineScheduleId),
    [routines, delegationForm.routineScheduleId],
  );

  return (
    <div className="space-y-6">
      {/* Header & Sub-Navigasi Halaman Routine Schedule */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            Jadwal Rutin &amp; Pengalihan Tugas Driver
          </h2>
          <p className="text-xs text-slate-500">
            Pengingat WhatsApp pengambilan kunci otomatis dikirim 30 menit
            sebelum keberangkatan untuk jadwal yang berstatus <b>AKTIF</b>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSubView("schedules")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                subView === "schedules"
                  ? "bg-white text-indigo-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Jadwal Rutin ({routines.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView("delegations")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                subView === "delegations"
                  ? "bg-white text-indigo-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Pengalihan Tugas Driver (
              {delegations.filter((d) => d.status === "ACTIVE").length})
            </button>
          </div>
          {subView === "schedules" ? (
            <Button
              size="sm"
              onClick={() => setShowCreateRoutineModal(true)}
              className="rounded-xl bg-indigo-600 text-xs text-white hover:bg-indigo-700"
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" /> Tambah Jadwal
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => openQuickDelegation()}
              className="rounded-xl bg-indigo-600 text-xs text-white hover:bg-indigo-700"
            >
              <ArrowRightLeft className="mr-1.5 h-3.5 w-3.5" /> Buat Pengalihan
              Tugas
            </Button>
          )}
        </div>
      </div>

      {/* SUB-HALAMAN 1: MATRIKS SUPIR PER HARI & DAFTAR JADWAL RUTIN */}
      {subView === "schedules" && (
        <div className="space-y-5">
          {vehicleMatrixRows.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <Car className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
                    Jadwal Supir per Hari (Masing-Masing Mobil)
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500">
                  Hari ini: <b>{DAY_FULL_LABELS[todayDayNum]}</b>
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="w-48 px-4 py-2.5">Mobil / Armada</th>
                      {DAY_ORDER.map((day) => (
                        <th
                          key={day}
                          className={`px-2.5 py-2.5 text-center ${
                            day === todayDayNum
                              ? "bg-indigo-50 text-indigo-700"
                              : ""
                          }`}
                        >
                          {DAY_LABELS[day]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {vehicleMatrixRows.map((row) => (
                      <tr key={row.vehicleKey} className="align-top">
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">
                            {row.vehicleName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {row.plateNumber}
                          </p>
                        </td>
                        {DAY_ORDER.map((day) => {
                          const entries = row.days[day];
                          return (
                            <td
                              key={day}
                              className={`px-2 py-2.5 text-center ${
                                day === todayDayNum ? "bg-indigo-50/40" : ""
                              }`}
                            >
                              {entries.length === 0 ? (
                                <span className="text-[11px] text-slate-300">
                                  -
                                </span>
                              ) : (
                                <div className="space-y-1">
                                  {entries.map((entry) => (
                                    <div
                                      key={`${entry.routineId}-${day}`}
                                      title={
                                        entry.isDelegatedToday
                                          ? `${entry.routineName} • Pengganti ${entry.originalDriverName || "Driver Utama"} (${entry.delegationReason || "-"})`
                                          : `${entry.routineName} • ${entry.startTime}-${entry.endTime} WIB`
                                      }
                                      className={`rounded-lg border px-2 py-1 text-[11px] leading-tight ${
                                        entry.isDelegatedToday
                                          ? "border-amber-200 bg-amber-50 text-amber-800"
                                          : entry.isActive
                                            ? "border-slate-200 bg-slate-50 text-slate-800"
                                            : "border-dashed border-slate-200 bg-slate-50/50 text-slate-400"
                                      }`}
                                    >
                                      <p className="font-bold">
                                        {entry.driverName}
                                      </p>
                                      <p className="text-[10px] opacity-80">
                                        {entry.startTime}-{entry.endTime}
                                      </p>
                                      {entry.isDelegatedToday && (
                                        <span className="mt-0.5 inline-block text-[9px] font-bold uppercase text-amber-700">
                                          Pengganti
                                        </span>
                                      )}
                                      {!entry.isActive && (
                                        <span className="mt-0.5 inline-block text-[9px] font-semibold">
                                          Nonaktif
                                        </span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {routines.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                Belum ada jadwal rutin kendaraan.
              </div>
            ) : (
              routines.map((routine) => {
                const todayDelegation = activeTodayDelegationMap.get(
                  routine.id,
                );
                const assignedDriver = getAssignedDriver(routine);
                const activeDriverName = todayDelegation
                  ? todayDelegation.delegateDriver?.name
                  : assignedDriver?.name;
                const activeDriverPhone = todayDelegation
                  ? todayDelegation.delegateDriver?.phone
                  : assignedDriver?.phone;
                return (
                  <div
                    key={routine.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-extrabold text-slate-900">
                              {routine.name}
                            </h3>
                            {routine.isActive ? (
                              <Badge className="border border-emerald-200 bg-emerald-50 text-[10px] text-emerald-700">
                                Aktif • Pengingat WA On
                              </Badge>
                            ) : (
                              <Badge className="border border-slate-200 bg-slate-100 text-[10px] text-slate-500">
                                Nonaktif • Pengingat Off
                              </Badge>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Rute:{" "}
                            <span className="font-medium">{routine.route}</span>
                          </p>
                        </div>

                        {/* Aksi Status, Edit (Jam & Hari), dan Delete */}
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            disabled={togglingId === routine.id}
                            onClick={() => handleToggleActive(routine)}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                              routine.isActive
                                ? "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            }`}
                          >
                            {routine.isActive ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditRoutine(routine)}
                            title="Edit jam & hari jadwal rutin"
                            aria-label={`Edit jadwal ${routine.name}`}
                            className="inline-flex items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 p-1.5 text-indigo-700 transition hover:bg-indigo-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTargetRoutine(routine)}
                            title="Hapus jadwal rutin"
                            aria-label={`Hapus jadwal ${routine.name}`}
                            className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 transition hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                        <div>
                          <span className="block text-[10px] font-semibold uppercase text-slate-400">
                            Armada
                          </span>
                          <span className="font-bold text-slate-800">
                            {routine.vehicle?.name || "-"}{" "}
                            <span className="font-normal text-slate-500">
                              ({routine.vehicle?.plateNumber || "-"})
                            </span>
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] font-semibold uppercase text-slate-400">
                            Jam Operasional
                          </span>
                          <span className="font-bold text-slate-800">
                            {routine.startTime} - {routine.endTime} WIB
                          </span>
                        </div>
                      </div>

                      {/* Hari Aktif */}
                      <div className="flex flex-wrap items-center gap-1">
                        {DAY_ORDER.map((day) => {
                          const active = routine.activeDays?.includes(day);
                          return (
                            <span
                              key={day}
                              title={
                                active
                                  ? `${DAY_FULL_LABELS[day]}: ${activeDriverName || "Belum ditentukan"}`
                                  : `${DAY_FULL_LABELS[day]}: Libur`
                              }
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                active
                                  ? "bg-indigo-100 text-indigo-700"
                                  : "bg-slate-100 text-slate-400"
                              }`}
                            >
                              {DAY_LABELS[day]}
                            </span>
                          );
                        })}
                      </div>

                      {/* Info Driver Bertugas & Status Pengalihan Hari Ini */}
                      <div className="rounded-xl border border-slate-200/80 p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">
                            Driver Bertugas:
                          </span>
                          <span className="font-bold text-slate-900">
                            {activeDriverName || "Belum ditentukan"}
                            {activeDriverPhone ? ` (${activeDriverPhone})` : ""}
                          </span>
                        </div>
                        {todayDelegation && (
                          <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                            <span className="font-bold">
                              Dialihkan Sementara:
                            </span>{" "}
                            Menggantikan{" "}
                            <b>{assignedDriver?.name || "Driver Utama"}</b>{" "}
                            karena{" "}
                            <i>&ldquo;{todayDelegation.reason}&rdquo;</i>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Aksi Pengingat WA Kunci & Pengalihan Tugas */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openQuickDelegation(routine)}
                        className="rounded-xl text-xs"
                      >
                        <ArrowRightLeft className="mr-1.5 h-3.5 w-3.5 text-indigo-600" />
                        Alihkan Driver
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={
                          !routine.isActive || remindingId === routine.id
                        }
                        onClick={() => handleSendWaReminder(routine)}
                        title={
                          routine.isActive
                            ? "Kirim pesan pengingat ambil kunci via WhatsApp sekarang"
                            : "Aktifkan jadwal rutin untuk mengirim pengingat WA"
                        }
                        className="rounded-xl bg-emerald-600 text-xs text-white hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500"
                      >
                        {remindingId === routine.id ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <MessageSquareShare className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        Ingatkan Kunci (WA)
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SUB-HALAMAN 2: PENGALIHAN TUGAS DRIVER */}
      {subView === "delegations" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs text-indigo-900">
            <b>Cara Kerja Pengalihan Tugas:</b> Selama periode pengalihan aktif,
            pengingat WhatsApp pengambilan kunci otomatis dialihkan ke{" "}
            <b>Driver Pengganti</b>, sedangkan jadwal rutin permanen tidak
            berubah.
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            {loadingDelegations ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Memuat data pengalihan tugas...
              </div>
            ) : delegations.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                Belum ada riwayat pengalihan tugas driver pada jadwal rutin.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Jadwal Rutin &amp; Unit</th>
                      <th className="px-4 py-3">Driver Utama</th>
                      <th className="px-4 py-3">Driver Pengganti</th>
                      <th className="px-4 py-3">Periode Tugas</th>
                      <th className="px-4 py-3">Alasan Pengalihan</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {delegations.map((del) => (
                      <tr key={del.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">
                            {del.routineSchedule?.name || "-"}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {del.routineSchedule?.vehicle?.name} (
                            {del.routineSchedule?.vehicle?.plateNumber}) •{" "}
                            {del.routineSchedule?.startTime}-
                            {del.routineSchedule?.endTime}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {del.originalDriver?.name || "-"}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 font-bold text-indigo-700">
                            <UserCheck className="h-3.5 w-3.5" />
                            {del.delegateDriver?.name || "-"}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-700">
                          {del.startDate.slice(0, 10)} s/d{" "}
                          {del.endDate.slice(0, 10)}
                        </td>
                        <td className="max-w-xs px-4 py-3 text-slate-600">
                          {del.reason}
                        </td>
                        <td className="px-4 py-3">
                          {del.status === "ACTIVE" ? (
                            <Badge className="border border-emerald-200 bg-emerald-50 text-[10px] text-emerald-700">
                              Aktif
                            </Badge>
                          ) : (
                            <Badge className="bg-slate-100 text-[10px] text-slate-500">
                              Dibatalkan
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {del.status === "ACTIVE" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setCancelTargetDelegation(del)}
                              className="rounded-lg border-rose-200 text-[11px] text-rose-600 hover:bg-rose-50"
                            >
                              Batalkan
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL CUSTOM: EDIT JAM & HARI JADWAL RUTIN */}
      {editTargetRoutine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Edit Jam &amp; Hari Jadwal Rutin
                </h3>
                <p className="text-[11px] text-slate-500">
                  Hanya jam operasional dan hari aktif yang dapat diubah.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditTargetRoutine(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateRoutine} className="mt-4 space-y-4">
              {/* Ringkasan Read-Only */}
              <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <p className="font-bold text-slate-900">
                  {editTargetRoutine.name}
                </p>
                <p className="text-[11px] text-slate-600">
                  Rute: <span className="font-medium">{editTargetRoutine.route}</span>
                </p>
                <p className="text-[11px] text-slate-600">
                  Armada:{" "}
                  <span className="font-medium">
                    {editTargetRoutine.vehicle?.name || "-"} (
                    {editTargetRoutine.vehicle?.plateNumber || "-"})
                  </span>
                </p>
                <p className="text-[11px] text-slate-600">
                  Driver:{" "}
                  <span className="font-medium">
                    {getAssignedDriver(editTargetRoutine)?.name ||
                      "Belum ditentukan"}
                  </span>
                </p>
              </div>

              {/* Edit Jam */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Jam Berangkat
                  </label>
                  <input
                    type="time"
                    value={editRoutineForm.startTime}
                    onChange={(e) =>
                      setEditRoutineForm((prev) => ({
                        ...prev,
                        startTime: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Jam Selesai
                  </label>
                  <input
                    type="time"
                    value={editRoutineForm.endTime}
                    onChange={(e) =>
                      setEditRoutineForm((prev) => ({
                        ...prev,
                        endTime: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                    required
                  />
                </div>
              </div>

              {/* Edit Hari Aktif */}
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-700">
                  Hari Aktif
                </label>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {DAY_ORDER.map((day) => {
                    const selected = editRoutineForm.activeDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => handleToggleEditDay(day)}
                        className={`rounded-xl border px-2 py-2 text-xs font-bold transition ${
                          selected
                            ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {DAY_LABELS[day]}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Terpilih: <b>{formatDayList(editRoutineForm.activeDays)}</b>
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditTargetRoutine(null)}
                  className="rounded-xl text-xs"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={editingRoutine}
                  className="rounded-xl bg-indigo-600 text-xs text-white hover:bg-indigo-700"
                >
                  {editingRoutine ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    "Simpan Perubahan"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CUSTOM: KONFIRMASI HAPUS JADWAL RUTIN */}
      {deleteTargetRoutine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-sm font-extrabold text-slate-900">
              Hapus Jadwal Rutin?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              Jadwal rutin <b>{deleteTargetRoutine.name}</b> untuk armada{" "}
              <b>
                {deleteTargetRoutine.vehicle?.name || "-"} (
                {deleteTargetRoutine.vehicle?.plateNumber || "-"})
              </b>{" "}
              ({deleteTargetRoutine.startTime}-{deleteTargetRoutine.endTime} WIB
              • {formatDayList(deleteTargetRoutine.activeDays)}) akan dihapus
              permanen dan pengingat WA untuk jadwal ini akan dihentikan.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeleteTargetRoutine(null)}
                className="rounded-xl text-xs"
              >
                Batal
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={deletingRoutine}
                onClick={handleConfirmDeleteRoutine}
                className="rounded-xl bg-rose-600 text-xs text-white hover:bg-rose-700"
              >
                {deletingRoutine ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Menghapus...
                  </>
                ) : (
                  "Ya, Hapus Jadwal"
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CUSTOM: BUAT PENGALIHAN TUGAS DRIVER */}
      {showDelegationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                Form Pengalihan Tugas Driver Jadwal Rutin
              </h3>
              <button
                type="button"
                onClick={() => setShowDelegationModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateDelegation} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Pilih Jadwal Rutin
                </label>
                <select
                  value={delegationForm.routineScheduleId}
                  onChange={(e) =>
                    setDelegationForm((prev) => ({
                      ...prev,
                      routineScheduleId: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                  required
                >
                  <option value="">-- Pilih Jadwal Rutin --</option>
                  {routines.map((r) => {
                    const drv = getAssignedDriver(r);
                    return (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.vehicle?.plateNumber}) •{" "}
                        {drv?.name || "Tanpa Driver"} [
                        {formatDayList(r.activeDays)}] • {r.startTime}-
                        {r.endTime}
                      </option>
                    );
                  })}
                </select>
                {selectedRoutineForDelegation && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Driver Utama:{" "}
                    <b>
                      {getAssignedDriver(selectedRoutineForDelegation)?.name ||
                        "Belum ditetapkan"}
                    </b>{" "}
                    • Hari:{" "}
                    <b>
                      {formatDayList(selectedRoutineForDelegation.activeDays)}
                    </b>
                  </p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Driver Pengganti
                </label>
                <select
                  value={delegationForm.delegateDriverId}
                  onChange={(e) =>
                    setDelegationForm((prev) => ({
                      ...prev,
                      delegateDriverId: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                  required
                >
                  <option value="">-- Pilih Driver Pengganti --</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} {d.phone ? `(${d.phone})` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Tanggal Mulai
                  </label>
                  <input
                    type="date"
                    value={delegationForm.startDate}
                    onChange={(e) =>
                      setDelegationForm((prev) => ({
                        ...prev,
                        startDate: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Tanggal Selesai
                  </label>
                  <input
                    type="date"
                    value={delegationForm.endDate}
                    onChange={(e) =>
                      setDelegationForm((prev) => ({
                        ...prev,
                        endDate: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Alasan Pengalihan Tugas
                </label>
                <textarea
                  rows={3}
                  placeholder="Contoh: Driver utama ditugaskan mengantar pimpinan ke luar kota / sedang cuti"
                  value={delegationForm.reason}
                  onChange={(e) =>
                    setDelegationForm((prev) => ({
                      ...prev,
                      reason: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                  required
                />
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDelegationModal(false)}
                  className="rounded-xl text-xs"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={submittingDelegation}
                  className="rounded-xl bg-indigo-600 text-xs text-white hover:bg-indigo-700"
                >
                  {submittingDelegation ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Simpan &amp; Kirim WA ke Pengganti
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CUSTOM: KONFIRMASI PEMBATALAN DELEGASI */}
      {cancelTargetDelegation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-sm font-extrabold text-slate-900">
              Batalkan Pengalihan Tugas Driver?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              Tugas pengalihan untuk{" "}
              <b>{cancelTargetDelegation.delegateDriver?.name}</b> pada jadwal{" "}
              <b>{cancelTargetDelegation.routineSchedule?.name}</b> akan
              dibatalkan dan notifikasi WA pembatalan akan dikirimkan.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCancelTargetDelegation(null)}
                className="rounded-xl text-xs"
              >
                Tutup
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={cancellingDelegation}
                onClick={handleConfirmCancelDelegation}
                className="rounded-xl bg-rose-600 text-xs text-white hover:bg-rose-700"
              >
                {cancellingDelegation ? "Membatalkan..." : "Ya, Batalkan Tugas"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CUSTOM: TAMBAH JADWAL RUTIN DENGAN SUPIR PER HARI & PER MOBIL */}
      {showCreateRoutineModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Tambah Jadwal Rutin Armada
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tentukan nama supir untuk setiap hari aktif pada masing-masing
                  mobil.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateRoutineModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={handleCreateRoutine}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Nama Jadwal
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Shuttle Karyawan Pagi"
                      value={routineForm.name}
                      onChange={(e) =>
                        setRoutineForm((p) => ({ ...p, name: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Rute Perjalanan
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Kantor Pusat - Unit Sekolah"
                      value={routineForm.route}
                      onChange={(e) =>
                        setRoutineForm((p) => ({ ...p, route: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Jam Berangkat
                    </label>
                    <input
                      type="time"
                      value={routineForm.startTime}
                      onChange={(e) =>
                        setRoutineForm((p) => ({
                          ...p,
                          startTime: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Jam Selesai
                    </label>
                    <input
                      type="time"
                      value={routineForm.endTime}
                      onChange={(e) =>
                        setRoutineForm((p) => ({
                          ...p,
                          endTime: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      required
                    />
                  </div>
                  <label className="col-span-2 flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 sm:col-span-1 sm:self-end">
                    <input
                      type="checkbox"
                      checked={routineForm.isActive}
                      onChange={(e) =>
                        setRoutineForm((p) => ({
                          ...p,
                          isActive: e.target.checked,
                        }))
                      }
                      className="h-3.5 w-3.5 rounded accent-indigo-600"
                    />
                    Aktif (WA On)
                  </label>
                </div>
                {/* Daftar Armada & Supir per Hari */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-800">
                      Armada &amp; Nama Supir per Hari ({vehicleDrafts.length}{" "}
                      Mobil)
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleAddVehicleDraft}
                      disabled={
                        vehicleDrafts.length >= vehicles.length &&
                        vehicles.length > 0
                      }
                      className="rounded-xl text-[11px]"
                    >
                      <Plus className="mr-1 h-3.5 w-3.5 text-indigo-600" />
                      Tambah Mobil
                    </Button>
                  </div>
                  {vehicleDrafts.map((draft, idx) => {
                    const selectedOtherVehicles = new Set(
                      vehicleDrafts
                        .filter((_, i) => i !== idx)
                        .map((d) => d.vehicleId)
                        .filter(Boolean),
                    );
                    return (
                      <div
                        key={idx}
                        className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                            <Car className="h-3.5 w-3.5 text-indigo-600" />
                            Mobil #{idx + 1}
                          </span>
                          {vehicleDrafts.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveVehicleDraft(idx)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Hapus
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-slate-700">
                              Kendaraan
                            </label>
                            <select
                              value={draft.vehicleId}
                              onChange={(e) =>
                                handleUpdateDraftField(
                                  idx,
                                  "vehicleId",
                                  e.target.value,
                                )
                              }
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                              required
                            >
                              <option value="">-- Pilih Armada --</option>
                              {vehicles.map((v) => (
                                <option
                                  key={v.id}
                                  value={v.id}
                                  disabled={selectedOtherVehicles.has(v.id)}
                                >
                                  {v.name} ({v.plateNumber})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-slate-700">
                              Isi Cepat Driver Default (Opsional)
                            </label>
                            <div className="flex gap-1.5">
                              <select
                                value={draft.defaultDriverId}
                                onChange={(e) =>
                                  handleUpdateDraftField(
                                    idx,
                                    "defaultDriverId",
                                    e.target.value,
                                  )
                                }
                                className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
                              >
                                <option value="">-- Pilih Driver --</option>
                                {drivers.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.name}
                                  </option>
                                ))}
                              </select>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={!draft.defaultDriverId}
                                onClick={() => handleApplyDefaultDriver(idx)}
                                className="shrink-0 rounded-xl bg-white px-2.5 text-[11px]"
                              >
                                Terapkan
                              </Button>
                            </div>
                          </div>
                        </div>
                        {/* Pembagian Nama Supir per Hari */}
                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                          <div className="grid grid-cols-1 divide-y divide-slate-100">
                            {DAY_ORDER.map((day) => {
                              const isActive = draft.activeDays.includes(day);
                              return (
                                <div
                                  key={day}
                                  className={`flex items-center gap-3 px-3 py-2 ${
                                    isActive ? "bg-white" : "bg-slate-50/70"
                                  }`}
                                >
                                  <label className="flex w-24 shrink-0 cursor-pointer items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={isActive}
                                      onChange={() =>
                                        handleToggleDraftDay(idx, day)
                                      }
                                      className="h-3.5 w-3.5 rounded accent-indigo-600"
                                    />
                                    <span
                                      className={`text-xs font-bold ${
                                        isActive
                                          ? "text-slate-800"
                                          : "text-slate-400"
                                      }`}
                                    >
                                      {DAY_FULL_LABELS[day]}
                                    </span>
                                  </label>
                                  <select
                                    disabled={!isActive}
                                    value={
                                      isActive ? draft.dayDrivers[day] || "" : ""
                                    }
                                    onChange={(e) =>
                                      handleUpdateDayDriver(
                                        idx,
                                        day,
                                        e.target.value,
                                      )
                                    }
                                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                                  >
                                    {isActive ? (
                                      <>
                                        <option value="">
                                          -- Pilih Nama Supir --
                                        </option>
                                        {drivers.map((d) => (
                                          <option key={d.id} value={d.id}>
                                            {d.name}
                                            {d.phone ? ` (${d.phone})` : ""}
                                          </option>
                                        ))}
                                      </>
                                    ) : (
                                      <option value="">
                                        Tidak beroperasi / Libur
                                      </option>
                                    )}
                                  </select>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-6 py-3.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCreateRoutineModal(false)}
                  className="rounded-xl text-xs"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={creatingRoutine}
                  className="rounded-xl bg-indigo-600 text-xs text-white hover:bg-indigo-700"
                >
                  {creatingRoutine ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    "Simpan Jadwal Rutin"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}