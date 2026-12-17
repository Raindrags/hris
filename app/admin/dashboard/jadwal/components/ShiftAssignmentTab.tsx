"use client";

import { useState, useEffect, useMemo } from "react";
import { Save, Users, Settings, FileText, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  batchAssignShift,
  customShiftAssignment,
  getEmployeesForAssign,
} from "@/app/actions/jadwal-action";

interface ShiftAssignmentTabProps {
  shifts: any[];
}

interface CustomDay {
  dayOfWeek: number;
  dayName: string;
  checkIn: string;
  checkOut: string;
  isActive: boolean;
}

const DEFAULT_DAYS: CustomDay[] = [
  {
    dayOfWeek: 1,
    dayName: "Senin",
    checkIn: "",
    checkOut: "",
    isActive: true,
  },
  {
    dayOfWeek: 2,
    dayName: "Selasa",
    checkIn: "",
    checkOut: "",
    isActive: true,
  },
  {
    dayOfWeek: 3,
    dayName: "Rabu",
    checkIn: "",
    checkOut: "",
    isActive: true,
  },
  {
    dayOfWeek: 4,
    dayName: "Kamis",
    checkIn: "",
    checkOut: "",
    isActive: true,
  },
  {
    dayOfWeek: 5,
    dayName: "Jumat",
    checkIn: "",
    checkOut: "",
    isActive: true,
  },
  {
    dayOfWeek: 6,
    dayName: "Sabtu",
    checkIn: "",
    checkOut: "",
    isActive: false,
  },
];

/**
 * Helper untuk membedakan pegawai Non-Guru vs Guru.
 * Prioritaskan flag eksplisit dari backend bila tersedia, lalu fallback ke jabatan.
 */
function isNonGuruEmployee(emp: any): boolean {
  if (typeof emp?.isGuru === "boolean") {
    return !emp.isGuru;
  }
  if (typeof emp?.isTeacher === "boolean") {
    return !emp.isTeacher;
  }

  const categoryText = String(
    emp?.kategori ?? emp?.category ?? emp?.tipePegawai ?? emp?.jenisPegawai ?? "",
  )
    .trim()
    .toLowerCase();

  if (categoryText) {
    if (/non[\s_-]*guru|tendik|tenaga\s*kependidikan/.test(categoryText)) {
      return true;
    }
    if (/\bguru\b|pendidik|pengajar/.test(categoryText)) {
      return false;
    }
  }

  const jabatan = String(emp?.jabatan ?? "").trim().toLowerCase();
  if (!jabatan) return true;
  if (/non[\s_-]*guru/.test(jabatan)) return true;

  const isGuruJabatan =
    /\b(guru|wali kelas|pengajar|pendidik|ustadz|ustadzah|dosen)\b/i.test(
      jabatan,
    );
  return !isGuruJabatan;
}

export function ShiftAssignmentTab({ shifts }: ShiftAssignmentTabProps) {
  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [effectiveDate, setEffectiveDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Mode: "template" atau "custom"
  const [assignMode, setAssignMode] = useState<"template" | "custom">(
    "template",
  );

  // State untuk Template Mode
  const [selectedShiftId, setSelectedShiftId] = useState<string>("");

  // State untuk Custom Mode
  const [customDays, setCustomDays] = useState<CustomDay[]>(DEFAULT_DAYS);
  const [isFlexible, setIsFlexible] = useState(false);

  useEffect(() => {
    async function fetchEmployees() {
      try {
        const res = await getEmployeesForAssign();
        if (res?.success) {
          setEmployees(res.data || []);
        } else {
          toast.error(res?.error || "Gagal memuat data pegawai");
        }
      } catch (error) {
        toast.error("Terjadi kesalahan saat memuat pegawai");
      }
    }
    fetchEmployees();
  }, []);

  const employeeById = useMemo(() => {
    const map = new Map<string, any>();
    for (const emp of employees) {
      map.set(emp.id, emp);
    }
    return map;
  }, [employees]);

  const nonGuruIds = useMemo(
    () =>
      employees
        .filter((emp) => isNonGuruEmployee(emp))
        .map((emp) => emp.id as string),
    [employees],
  );

  const guruIds = useMemo(
    () =>
      employees
        .filter((emp) => !isNonGuruEmployee(emp))
        .map((emp) => emp.id as string),
    [employees],
  );

  const selectedNonGuruIds = useMemo(
    () =>
      selectedUserIds.filter((id) => {
        const emp = employeeById.get(id);
        return emp ? isNonGuruEmployee(emp) : false;
      }),
    [selectedUserIds, employeeById],
  );

  const selectedGuruIds = useMemo(
    () =>
      selectedUserIds.filter((id) => {
        const emp = employeeById.get(id);
        return emp ? !isNonGuruEmployee(emp) : false;
      }),
    [selectedUserIds, employeeById],
  );

  // Status toggle mengikuti langsung pegawai yang sedang tercentang
  const allNonGuruSelected =
    nonGuruIds.length > 0 &&
    nonGuruIds.every((id) => selectedUserIds.includes(id));

  const allGuruSelected =
    guruIds.length > 0 && guruIds.every((id) => selectedUserIds.includes(id));

  // Kirim flag applyToAllNonGuru hanya saat tepat semua Non-Guru terpilih tanpa Guru
  const sendApplyToAllNonGuru =
    allNonGuruSelected && selectedGuruIds.length === 0;

  // Filter pegawai berdasarkan input pencarian
  const filteredEmployees = employees.filter(
    (emp) =>
      emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (emp.jabatan &&
        emp.jabatan.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  const handleToggleAllNonGuru = () => {
    if (nonGuruIds.length === 0) return;
    setSelectedUserIds((prev) => {
      const currentlyAllSelected = nonGuruIds.every((id) => prev.includes(id));
      if (currentlyAllSelected) {
        const nonGuruSet = new Set(nonGuruIds);
        return prev.filter((id) => !nonGuruSet.has(id));
      }
      return Array.from(new Set([...prev, ...nonGuruIds]));
    });
  };

  const handleToggleAllGuru = () => {
    if (guruIds.length === 0) return;
    setSelectedUserIds((prev) => {
      const currentlyAllSelected = guruIds.every((id) => prev.includes(id));
      if (currentlyAllSelected) {
        const guruSet = new Set(guruIds);
        return prev.filter((id) => !guruSet.has(id));
      }
      return Array.from(new Set([...prev, ...guruIds]));
    });
  };

  const handleEffectiveDateChange = (value: string) => {
    setEffectiveDate(value);
    if (value && endDate && endDate < value) {
      setEndDate("");
    }
  };

  const handleSubmit = async () => {
    if (selectedUserIds.length === 0) {
      return toast.error("Pilih minimal 1 pegawai!");
    }
    if (!effectiveDate) return toast.error("Tentukan tanggal mulai berlaku!");
    if (endDate && endDate < effectiveDate) {
      return toast.error(
        "Tanggal selesai tidak boleh lebih awal dari tanggal mulai!",
      );
    }

    if (assignMode === "template" && !selectedShiftId) {
      return toast.error("Pilih shift jadwal baru!");
    }

    if (assignMode === "custom") {
      const activeDays = customDays.filter((d) => d.isActive);
      if (activeDays.length === 0) {
        return toast.error("Pilih minimal 1 hari kerja!");
      }
      if (!isFlexible) {
        const emptyBothDay = activeDays.find(
          (d) => !d.checkIn.trim() && !d.checkOut.trim(),
        );
        if (emptyBothDay) {
          return toast.error(
            `Isi minimal jam masuk atau jam pulang hari ${emptyBothDay.dayName} (atau centang Jadwal Flexible).`,
          );
        }
      }
    }

    setIsLoading(true);
    try {
      if (assignMode === "template") {
        const res = await batchAssignShift(
          selectedUserIds,
          selectedShiftId,
          effectiveDate,
          endDate || null,
          sendApplyToAllNonGuru,
        );

        if (!res?.success) {
          throw new Error(res?.error || "Gagal menyimpan template");
        }
      } else {
        const activeDetails = customDays
          .filter((d) => d.isActive)
          .map(({ dayOfWeek, checkIn, checkOut }) => ({
            dayOfWeek,
            checkIn: checkIn.trim() ? checkIn.trim() : null,
            checkOut: checkOut.trim() ? checkOut.trim() : null,
          }));

        const res = await customShiftAssignment({
          userIds: selectedUserIds,
          details: activeDetails,
          isFlexible: isFlexible,
          effectiveDate,
          endDate: endDate || null,
          applyToAllNonGuru: sendApplyToAllNonGuru,
        });

        if (!res?.success) {
          throw new Error(res?.error || "Gagal menyimpan jadwal personal");
        }
      }

      toast.success(
        `Perubahan jadwal berhasil disimpan untuk ${selectedUserIds.length} pegawai (${selectedNonGuruIds.length} Non-Guru, ${selectedGuruIds.length} Guru)!`,
      );

      setSelectedUserIds([]);
      setEffectiveDate("");
      setEndDate("");
    } catch (error: any) {
      toast.error(error.message || "Gagal menyimpan jadwal.");
      console.error("Assign Error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCustomDayChange = (
    index: number,
    field: keyof CustomDay,
    value: any,
  ) => {
    setCustomDays((prev) => {
      const newDays = [...prev];
      newDays[index] = { ...newDays[index], [field]: value };
      return newDays;
    });
  };

  return (
    <div className="grid md:grid-cols-2 gap-8">
      {/* Kolom Kiri: Pegawai */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label className="text-base font-semibold text-white flex items-center">
            <Users className="w-4 h-4 mr-2" />
            Pilih Pegawai ({selectedUserIds.length} dipilih)
          </Label>
          <span className="text-xs text-gray-400">
            {selectedNonGuruIds.length} Non-Guru • {selectedGuruIds.length} Guru
          </span>
        </div>

        {/* Input Pencarian Pegawai */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <Input
            placeholder="Cari nama atau jabatan..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 bg-gray-900 border-gray-700 text-gray-200 placeholder:text-gray-500 focus:border-crimson-700"
          />
        </div>

        {/* Toggle Pilih Semua Non-Guru & Pilih Semua Guru */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-800/50 bg-gray-900/80 px-3 py-2.5">
            <div className="min-w-0">
              <Label
                htmlFor="toggle-all-non-guru"
                className="text-xs font-semibold text-emerald-300 cursor-pointer block truncate"
              >
                Pilih Semua Non-Guru
              </Label>
              <span className="text-[11px] text-gray-400">
                {selectedNonGuruIds.length}/{nonGuruIds.length} dipilih
              </span>
            </div>
            <button
              id="toggle-all-non-guru"
              type="button"
              role="switch"
              aria-checked={allNonGuruSelected}
              disabled={nonGuruIds.length === 0}
              onClick={handleToggleAllNonGuru}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/40 disabled:opacity-50 disabled:cursor-not-allowed ${
                allNonGuruSelected ? "bg-emerald-600" : "bg-gray-600"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  allNonGuruSelected ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-blue-800/50 bg-gray-900/80 px-3 py-2.5">
            <div className="min-w-0">
              <Label
                htmlFor="toggle-all-guru"
                className="text-xs font-semibold text-blue-300 cursor-pointer block truncate"
              >
                Pilih Semua Guru
              </Label>
              <span className="text-[11px] text-gray-400">
                {selectedGuruIds.length}/{guruIds.length} dipilih
              </span>
            </div>
            <button
              id="toggle-all-guru"
              type="button"
              role="switch"
              aria-checked={allGuruSelected}
              disabled={guruIds.length === 0}
              onClick={handleToggleAllGuru}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40 disabled:opacity-50 disabled:cursor-not-allowed ${
                allGuruSelected ? "bg-blue-600" : "bg-gray-600"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  allGuruSelected ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>

        {/* Daftar Pegawai dengan Scrollbar Custom */}
        <div className="bg-gray-800 border border-gray-700 rounded-lg max-h-[420px] overflow-y-auto p-2 space-y-1 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-gray-600 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-gray-500">
          {filteredEmployees.length > 0 ? (
            filteredEmployees.map((emp) => {
              const isNonGuru = isNonGuruEmployee(emp);
              const isChecked = selectedUserIds.includes(emp.id);

              return (
                <label
                  key={emp.id}
                  className={`flex items-center space-x-3 p-2.5 rounded-md cursor-pointer transition ${
                    isChecked
                      ? isNonGuru
                        ? "bg-emerald-950/30 border border-emerald-800/40 hover:bg-emerald-950/40"
                        : "bg-blue-950/30 border border-blue-800/40 hover:bg-blue-950/40"
                      : "border border-transparent hover:bg-gray-700"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="w-4 h-4 rounded border-gray-600 text-crimson-600 focus:ring-crimson-600 bg-gray-900"
                    checked={isChecked}
                    onChange={() => {
                      setSelectedUserIds((prev) =>
                        prev.includes(emp.id)
                          ? prev.filter((id) => id !== emp.id)
                          : [...prev, emp.id],
                      );
                    }}
                  />
                  <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-200 truncate">
                        {emp.name}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {emp.jabatan || "-"}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium border ${
                        isNonGuru
                          ? "bg-emerald-900/30 text-emerald-300 border-emerald-800/60"
                          : "bg-blue-900/30 text-blue-300 border-blue-800/60"
                      }`}
                    >
                      {isNonGuru ? "Non-Guru" : "Guru"}
                    </span>
                  </div>
                </label>
              );
            })
          ) : (
            <div className="text-center py-6 text-sm text-gray-500">
              Tidak ada pegawai yang sesuai pencarian.
            </div>
          )}
        </div>
      </div>

      {/* Kolom Kanan: Mode & Form */}
      <div className="space-y-6">
        {/* Toggle Mode */}
        <div className="flex bg-gray-900 p-1 rounded-lg border border-gray-700">
          <button
            type="button"
            className={`flex-1 flex justify-center items-center py-2 text-sm rounded-md transition ${assignMode === "template" ? "bg-crimson-700 text-white shadow-sm" : "text-gray-400 hover:text-white"}`}
            onClick={() => setAssignMode("template")}
          >
            <FileText className="w-4 h-4 mr-2" /> Pakai Template
          </button>
          <button
            type="button"
            className={`flex-1 flex justify-center items-center py-2 text-sm rounded-md transition ${assignMode === "custom" ? "bg-crimson-700 text-white shadow-sm" : "text-gray-400 hover:text-white"}`}
            onClick={() => setAssignMode("custom")}
          >
            <Settings className="w-4 h-4 mr-2" /> Jadwal Personal
          </button>
        </div>

        <div className="bg-gray-800/50 p-6 rounded-lg border border-gray-700 space-y-4">
          {/* TANGGAL MULAI & TANGGAL SELESAI */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-gray-300">Berlaku Mulai Tanggal</Label>
              <Input
                type="date"
                value={effectiveDate}
                onChange={(e) => handleEffectiveDateChange(e.target.value)}
                className="bg-gray-900 border-gray-700 text-white focus:border-crimson-700 [color-scheme:dark]"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-gray-300">
                Tanggal Selesai{" "}
                <span className="text-xs font-normal text-gray-500">
                  (Opsional)
                </span>
              </Label>
              <div className="flex items-center gap-1.5">
                <Input
                  type="date"
                  value={endDate}
                  min={effectiveDate || undefined}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-gray-900 border-gray-700 text-white focus:border-crimson-700 [color-scheme:dark]"
                />
                {endDate && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setEndDate("")}
                    title="Kosongkan tanggal selesai"
                    className="shrink-0 h-9 w-9 text-gray-400 hover:text-white hover:bg-gray-700"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>
          <p className="text-[11px] text-gray-400 -mt-2">
            Kosongkan tanggal selesai jika perubahan jadwal berlaku permanen
            seterusnya.
          </p>

          <hr className="border-gray-700 my-4" />

          {/* MODE 1: TEMPLATE */}
          {assignMode === "template" && (
            <div className="space-y-2">
              <Label className="text-gray-300">Pilih Template Jadwal</Label>
              <select
                className="w-full rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-crimson-700"
                value={selectedShiftId}
                onChange={(e) => setSelectedShiftId(e.target.value)}
              >
                <option value="" disabled>
                  -- Pilih Template Shift --
                </option>
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* MODE 2: CUSTOM / PERSONAL */}
          {assignMode === "custom" && (
            <div className="space-y-4">
              <div className="space-y-1 pb-1">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="flex"
                    checked={isFlexible}
                    onCheckedChange={(c) => setIsFlexible(!!c)}
                  />
                  <Label
                    htmlFor="flex"
                    className="text-gray-300 cursor-pointer"
                  >
                    Jadwal Flexible
                  </Label>
                </div>
                <p className="text-[11px] text-gray-400">
                  Jam masuk dan jam pulang bersifat opsional — kosongkan salah
                  satu jika hanya ingin mengubah jam masuk saja atau jam pulang
                  saja.
                </p>
              </div>

              <div className="border border-gray-700 rounded-md divide-y divide-gray-700">
                {customDays.map((day, i) => (
                  <div
                    key={day.dayOfWeek}
                    className={`flex flex-col sm:flex-row sm:items-center gap-3 p-3 transition-colors ${
                      day.isActive ? "bg-gray-800" : "bg-gray-900/50"
                    }`}
                  >
                    <div className="w-24 shrink-0 flex items-center gap-2">
                      <Checkbox
                        checked={day.isActive}
                        onCheckedChange={(c) =>
                          handleCustomDayChange(i, "isActive", !!c)
                        }
                      />
                      <Label
                        className={
                          day.isActive ? "text-gray-200" : "text-gray-500"
                        }
                      >
                        {day.dayName}
                      </Label>
                    </div>

                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                      <div className="space-y-1">
                        <Label className="text-[11px] text-gray-400">
                          Masuk{" "}
                          <span className="text-gray-500">(Opsional)</span>
                        </Label>
                        <div className="flex items-center gap-1">
                          <Input
                            type="time"
                            value={day.checkIn}
                            disabled={!day.isActive}
                            className={`bg-gray-900 border-gray-700 text-white focus:border-crimson-700 [color-scheme:dark] ${
                              !day.isActive && "opacity-50"
                            }`}
                            onChange={(e) =>
                              handleCustomDayChange(
                                i,
                                "checkIn",
                                e.target.value,
                              )
                            }
                          />
                          {day.isActive && day.checkIn && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() =>
                                handleCustomDayChange(i, "checkIn", "")
                              }
                              title={`Kosongkan jam masuk ${day.dayName}`}
                              className="shrink-0 h-9 w-9 text-gray-400 hover:text-white hover:bg-gray-700"
                            >
                              <X className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px] text-gray-400">
                          Pulang{" "}
                          <span className="text-gray-500">(Opsional)</span>
                        </Label>
                        <div className="flex items-center gap-1">
                          <Input
                            type="time"
                            value={day.checkOut}
                            disabled={!day.isActive}
                            className={`bg-gray-900 border-gray-700 text-white focus:border-crimson-700 [color-scheme:dark] ${
                              !day.isActive && "opacity-50"
                            }`}
                            onChange={(e) =>
                              handleCustomDayChange(
                                i,
                                "checkOut",
                                e.target.value,
                              )
                            }
                          />
                          {day.isActive && day.checkOut && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() =>
                                handleCustomDayChange(i, "checkOut", "")
                              }
                              title={`Kosongkan jam pulang ${day.dayName}`}
                              className="shrink-0 h-9 w-9 text-gray-400 hover:text-white hover:bg-gray-700"
                            >
                              <X className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Button
            onClick={handleSubmit}
            disabled={isLoading}
            className="w-full bg-crimson-700 hover:bg-crimson-800 text-white mt-6 transition-colors"
          >
            <Save className="w-4 h-4 mr-2" />{" "}
            {isLoading ? "Menyimpan..." : "Simpan Penugasan"}
          </Button>
        </div>
      </div>
    </div>
  );
}