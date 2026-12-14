"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRightLeft,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Loader2,
  MessageSquareShare,
  Plus,
  Send,
  UserCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { fleetApi } from "@/app/carfleet/lib/fleet-api";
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

const DAY_LABELS: Record<number, string> = {
  1: "Sen",
  2: "Sel",
  3: "Rab",
  4: "Kam",
  5: "Jum",
  6: "Sab",
  7: "Min",
};

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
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

  // State tombol pengingat WA
  const [remindingId, setRemindingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Modal Form Tambah Jadwal Rutin
  const [showCreateRoutineModal, setShowCreateRoutineModal] = useState(false);
  const [creatingRoutine, setCreatingRoutine] = useState(false);
  const [routineForm, setRoutineForm] = useState({
    name: "",
    route: "",
    vehicleId: "",
    userId: "",
    activeDays: [1, 2, 3, 4, 5] as number[],
    startTime: "06:30",
    endTime: "08:00",
    isActive: true,
  });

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

  const handleCreateRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineForm.name || !routineForm.route || !routineForm.vehicleId) {
      toast.error("Lengkapi nama jadwal, rute, dan kendaraan.");
      return;
    }
    setCreatingRoutine(true);
    try {
      await fleetApi.createRoutine({
        name: routineForm.name,
        route: routineForm.route,
        vehicleId: routineForm.vehicleId,
        userId: routineForm.userId || undefined,
        activeDays: routineForm.activeDays,
        startTime: routineForm.startTime,
        endTime: routineForm.endTime,
        isActive: routineForm.isActive,
      } as any);
      toast.success("Jadwal rutin berhasil ditambahkan.");
      setShowCreateRoutineModal(false);
      setRoutineForm({
        name: "",
        route: "",
        vehicleId: "",
        userId: "",
        activeDays: [1, 2, 3, 4, 5],
        startTime: "06:30",
        endTime: "08:00",
        isActive: true,
      });
      onDataChanged();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal membuat jadwal rutin.",
      );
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

      {/* SUB-HALAMAN 1: DAFTAR JADWAL RUTIN & PENGINGAT KUNCI WA */}
      {subView === "schedules" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {routines.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
              Belum ada jadwal rutin kendaraan.
            </div>
          ) : (
            routines.map((routine) => {
              const todayDelegation = activeTodayDelegationMap.get(routine.id);
              const assignedDriver =
                drivers.find((d) => d.id === (routine as any).userId) ||
                (routine as any).user ||
                (routine as any).driver;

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
                            <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px]">
                              Aktif • Pengingat WA On
                            </Badge>
                          ) : (
                            <Badge className="bg-slate-100 text-slate-500 border border-slate-200 text-[10px]">
                              Nonaktif • Pengingat Off
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Rute: <span className="font-medium">{routine.route}</span>
                        </p>
                      </div>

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
                      {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                        const active = routine.activeDays?.includes(day);
                        return (
                          <span
                            key={day}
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
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Driver Bertugas:</span>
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
                          <b>{assignedDriver?.name || "Driver Utama"}</b> karena{" "}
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
                        <td className="px-4 py-3 text-slate-600 max-w-xs">
                          {del.reason}
                        </td>
                        <td className="px-4 py-3">
                          {del.status === "ACTIVE" ? (
                            <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px]">
                              Aktif
                            </Badge>
                          ) : (
                            <Badge className="bg-slate-100 text-slate-500 text-[10px]">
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
                  {routines.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.vehicle?.plateNumber}) • {r.startTime}-
                      {r.endTime}
                    </option>
                  ))}
                </select>
                {selectedRoutineForDelegation && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Driver Utama:{" "}
                    <b>
                      {drivers.find(
                        (d) =>
                          d.id === (selectedRoutineForDelegation as any).userId,
                      )?.name ||
                        (selectedRoutineForDelegation as any).user?.name ||
                        "Belum ditetapkan"}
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

      {/* MODAL CUSTOM: TAMBAH JADWAL RUTIN */}
      {showCreateRoutineModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                Tambah Jadwal Rutin Armada
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateRoutineModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRoutine} className="mt-4 space-y-4">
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Kendaraan
                  </label>
                  <select
                    value={routineForm.vehicleId}
                    onChange={(e) =>
                      setRoutineForm((p) => ({
                        ...p,
                        vehicleId: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    required
                  >
                    <option value="">-- Pilih Armada --</option>
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.plateNumber})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Driver Utama
                  </label>
                  <select
                    value={routineForm.userId}
                    onChange={(e) =>
                      setRoutineForm((p) => ({ ...p, userId: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">-- Pilih Driver --</option>
                    {drivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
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
                      setRoutineForm((p) => ({ ...p, endTime: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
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
                  {creatingRoutine ? "Menyimpan..." : "Simpan Jadwal Rutin"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}