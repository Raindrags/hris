"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CarFront,
  Check,
  CheckCircle2,
  ChevronDown,
  FileText,
  HeartPulse,
  KeyRound,
  Loader2,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { fleetApi } from "@/app/carfleet/lib/fleet-api";
import type {
  Booking,
  FleetUser,
  UrgentConflictResolution,
  Vehicle,
} from "@/app/carfleet/types/admin-fleet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "./FleetBadges";

interface UrgentTaskTabProps {
  vehicles: Vehicle[];
  bookings: Booking[];
  drivers: FleetUser[];
  onOpenTimeline: (bookingId: string) => void;
  onDataChanged: () => void;
}

const URGENT_CATEGORY_OPTIONS = [
  {
    value: "Pemeriksaan Asuransi Kendaraan",
    label: "Pemeriksaan Asuransi",
    desc: "Survei fisik / klaim asuransi unit",
    icon: ShieldCheck,
  },
  {
    value: "Mengantar Dokumen ke Yayasan",
    label: "Dokumen Yayasan",
    desc: "Pengantaran berkas / legal mendesak",
    icon: FileText,
  },
  {
    value: "Penjemputan Tamu Pimpinan / VIP",
    label: "Tamu Pimpinan / VIP",
    desc: "Protokoler / penjemputan tamu",
    icon: Sparkles,
  },
  {
    value: "Keperluan Medis / Darurat Karyawan",
    label: "Medis / Darurat",
    desc: "Penanganan darurat kesehatan",
    icon: HeartPulse,
  },
  {
    value: "CUSTOM",
    label: "Keperluan Mendesak Lainnya",
    desc: "Tulis kategori tugas khusus",
    icon: Siren,
  },
];

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getInitials(name: string): string {
  const cleaned = name
    .replace(/,.*$/, "")
    .replace(/^(Dr\.|Ir\.|H\.|Hj\.)\s+/i, "")
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "DR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

/* ============================================================================
 * 1. CUSTOM SEARCHABLE VEHICLE DROPDOWN
 * ========================================================================== */
interface VehicleOptionItem {
  vehicle: Vehicle;
  conflictCount: number;
}

function VehicleSearchDropdown({
  items,
  value,
  onChange,
  placeholder = "Pilih armada kendaraan...",
  requiredPassengers,
}: {
  items: VehicleOptionItem[];
  value: string;
  onChange: (vehicleId: string) => void;
  placeholder?: string;
  requiredPassengers?: number;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery("");
    }
  }, [open]);

  const selectedItem = useMemo(
    () => items.find((i) => i.vehicle.id === value) || null,
    [items, value],
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      ({ vehicle }) =>
        vehicle.name.toLowerCase().includes(q) ||
        vehicle.plateNumber.toLowerCase().includes(q) ||
        (vehicle.type && vehicle.type.toLowerCase().includes(q)),
    );
  }, [items, query]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left text-xs transition ${
          open
            ? "border-indigo-500 ring-2 ring-indigo-500/20"
            : "border-slate-300 hover:border-slate-400"
        }`}
      >
        {selectedItem ? (
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <CarFront className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate font-bold text-slate-900">
                  {selectedItem.vehicle.name}
                </span>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                  {selectedItem.vehicle.plateNumber}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Kapasitas {selectedItem.vehicle.capacity} kursi •{" "}
                {selectedItem.conflictCount > 0 ? (
                  <span className="font-semibold text-rose-600">
                    Sedang ter-booking ({selectedItem.conflictCount} jadwal)
                  </span>
                ) : (
                  <span className="font-semibold text-emerald-600">
                    Bebas jadwal di jam ini
                  </span>
                )}
              </p>
            </div>
          </div>
        ) : (
          <span className="py-1 text-slate-400">{placeholder}</span>
        )}

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
            open ? "rotate-180 text-indigo-600" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="border-b border-slate-100 bg-slate-50/80 p-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama mobil atau plat nomor..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
            {filteredItems.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-400">
                Tidak ada armada yang cocok dengan &ldquo;{query}&rdquo;.
              </div>
            ) : (
              filteredItems.map(({ vehicle, conflictCount }) => {
                const isSelected = vehicle.id === value;
                const isUnderCapacity =
                  typeof requiredPassengers === "number" &&
                  vehicle.capacity < requiredPassengers;

                return (
                  <button
                    key={vehicle.id}
                    type="button"
                    onClick={() => {
                      onChange(vehicle.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition ${
                      isSelected ? "bg-indigo-50/80" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                          isSelected
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <CarFront className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-slate-900">
                            {vehicle.name}
                          </span>
                          <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                            {vehicle.plateNumber}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" /> {vehicle.capacity}{" "}
                            kursi
                          </span>
                          {isUnderCapacity && (
                            <span className="font-semibold text-amber-600">
                              • Kapasitas &lt; {requiredPassengers} org
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {conflictCount > 0 ? (
                        <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          Ter-booking ({conflictCount})
                        </span>
                      ) : (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Bebas Jadwal
                        </span>
                      )}
                      {isSelected && (
                        <Check className="h-4 w-4 text-indigo-600" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. CUSTOM SEARCHABLE DRIVER COMBOBOX
 * ========================================================================== */
function DriverSearchCombobox({
  drivers,
  value,
  onChange,
}: {
  drivers: FleetUser[];
  value: string;
  onChange: (driverId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery("");
    }
  }, [open]);

  const selectedDriver = useMemo(
    () => drivers.find((d) => d.id === value) || null,
    [drivers, value],
  );

  const filteredDrivers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return drivers;
    return drivers.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.phone && d.phone.toLowerCase().includes(q)) ||
        (d.divisi && d.divisi.toLowerCase().includes(q)),
    );
  }, [drivers, query]);

  return (
    <div ref={containerRef} className="relative">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((prev) => !prev);
          }
        }}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left text-xs transition ${
          open
            ? "border-indigo-500 ring-2 ring-indigo-500/20"
            : "border-slate-300 hover:border-slate-400"
        }`}
      >
        {selectedDriver ? (
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-extrabold text-indigo-700">
              {getInitials(selectedDriver.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold text-slate-900">
                {selectedDriver.name}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {selectedDriver.phone || "No. WA belum terdaftar"}
                {selectedDriver.divisi ? ` • ${selectedDriver.divisi}` : ""}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
              <KeyRound className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-slate-800">
                Bawa Sendiri / Tanpa Driver
              </p>
              <p className="text-[11px] text-slate-500">
                Kunci diserahkan langsung ke pemohon / PIC
              </p>
            </div>
          </div>
        )}

        <div className="flex shrink-0 items-center gap-1">
          {selectedDriver && (
            <button
              type="button"
              title="Reset ke Bawa Sendiri"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
              }}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform ${
              open ? "rotate-180 text-indigo-600" : ""
            }`}
          />
        </div>
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          {/* Search Header */}
          <div className="border-b border-slate-100 bg-slate-50/80 p-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama driver, divisi, atau nomor WA..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
            {/* Opsi Default: Tanpa Driver */}
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition ${
                value === "" ? "bg-indigo-50/80" : "hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    value === ""
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  <KeyRound className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    Bawa Sendiri / Tanpa Driver
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Lepas kunci — dibawa oleh pemohon urgent
                  </p>
                </div>
              </div>
              {value === "" && <Check className="h-4 w-4 text-indigo-600" />}
            </button>

            {/* Daftar Driver */}
            {filteredDrivers.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-400">
                Tidak ada driver yang cocok dengan &ldquo;{query}&rdquo;.
              </div>
            ) : (
              filteredDrivers.map((driver) => {
                const isSelected = driver.id === value;
                return (
                  <button
                    key={driver.id}
                    type="button"
                    onClick={() => {
                      onChange(driver.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition ${
                      isSelected ? "bg-indigo-50/80" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                          isSelected
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {getInitials(driver.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">
                          {driver.name}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          {driver.phone ? (
                            <span className="font-mono text-slate-600">
                              {driver.phone}
                            </span>
                          ) : (
                            <span className="italic text-slate-400">
                              Tanpa nomor WA
                            </span>
                          )}
                          {driver.divisi && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[10px] font-medium text-slate-600">
                              {driver.divisi}
                            </span>
                          )}
                        </div>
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
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 3. HALAMAN UTAMA URGENT TASK
 * ========================================================================== */
export function UrgentTaskTab({
  vehicles,
  bookings,
  drivers,
  onOpenTimeline,
  onDataChanged,
}: UrgentTaskTabProps) {
  const defaultStart = useMemo(() => new Date(), []);
  const defaultEnd = useMemo(
    () => new Date(Date.now() + 2 * 60 * 60 * 1000),
    [],
  );

  const [vehicleId, setVehicleId] = useState<string>("");
  const [driverId, setDriverId] = useState<string>("");
  const [selectedCategoryPreset, setSelectedCategoryPreset] = useState<string>(
    URGENT_CATEGORY_OPTIONS[0].value,
  );
  const [customCategoryText, setCustomCategoryText] = useState<string>("");
  const [destination, setDestination] = useState<string>("");
  const [purpose, setPurpose] = useState<string>("");
  const [picName, setPicName] = useState<string>("");
  const [contactNumber, setContactNumber] = useState<string>("");
  const [startAt, setStartAt] = useState<string>(() =>
    toLocalDateTimeInput(defaultStart),
  );
  const [endAt, setEndAt] = useState<string>(() =>
    toLocalDateTimeInput(defaultEnd),
  );

  const [resolutions, setResolutions] = useState<
    Record<string, UrgentConflictResolution>
  >({});
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const resolvedUrgentCategory =
    selectedCategoryPreset === "CUSTOM"
      ? customCategoryText.trim() || "Operasional Mendadak Lainnya"
      : selectedCategoryPreset;

  // Hitung status bentrok per kendaraan aktif pada rentang waktu yang dipilih
  const vehicleOptionItems = useMemo<VehicleOptionItem[]>(() => {
    const s = new Date(startAt).getTime();
    const e = new Date(endAt).getTime();
    const validRange = !Number.isNaN(s) && !Number.isNaN(e) && e > s;

    return vehicles
      .filter((v) => v.activeStatus === "ACTIVE")
      .map((v) => {
        if (!validRange) return { vehicle: v, conflictCount: 0 };
        const count = bookings.filter((b) => {
          if (b.vehicleId !== v.id) return false;
          if (
            ![
              "PENDING",
              "APPROVED",
              "CONFIRMED",
              "KEY_HANDED_OVER",
              "ON_TRIP",
            ].includes(b.status)
          ) {
            return false;
          }
          const bs = new Date(b.startAt).getTime();
          const be = new Date(b.endAt).getTime();
          return bs < e && be > s;
        }).length;

        return { vehicle: v, conflictCount: count };
      });
  }, [vehicles, bookings, startAt, endAt]);

  // Deteksi otomatis booking yang bentrok pada mobil & rentang waktu urgent
  const conflictingBookings = useMemo(() => {
    if (!vehicleId || !startAt || !endAt) return [];
    const s = new Date(startAt).getTime();
    const e = new Date(endAt).getTime();
    if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return [];

    return bookings.filter((b) => {
      if (b.vehicleId !== vehicleId) return false;
      if (
        ![
          "PENDING",
          "APPROVED",
          "CONFIRMED",
          "KEY_HANDED_OVER",
          "ON_TRIP",
        ].includes(b.status)
      ) {
        return false;
      }
      const bs = new Date(b.startAt).getTime();
      const be = new Date(b.endAt).getTime();
      return bs < e && be > s;
    });
  }, [bookings, vehicleId, startAt, endAt]);

  // Daftar mobil pengganti yang bebas pada jam bentrok
  const availableReplacementItems = useMemo<VehicleOptionItem[]>(() => {
    return vehicleOptionItems.filter(
      (item) => item.vehicle.id !== vehicleId && item.conflictCount === 0,
    );
  }, [vehicleOptionItems, vehicleId]);

  const urgentBookingsHistory = useMemo(
    () =>
      bookings
        .filter(
          (b) =>
            (b as any).isUrgent ||
            (b.purpose && b.purpose.startsWith("[URGENT:")),
        )
        .sort(
          (a, b) =>
            new Date(b.startAt).getTime() - new Date(a.startAt).getTime(),
        ),
    [bookings],
  );

  const updateConflictResolution = (
    bookingId: string,
    patch: Partial<UrgentConflictResolution>,
  ) => {
    setResolutions((prev) => {
      const existing = prev[bookingId];
      return {
        ...prev,
        [bookingId]: {
          ...existing,
          ...patch,
          conflictBookingId: bookingId,
          action: patch.action ?? existing?.action ?? "SWAP_VEHICLE",
        },
      };
    });
  };

  const handleValidateAndOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleId || !destination.trim() || !purpose.trim()) {
      toast.error("Pilih kendaraan, tujuan, dan detail keperluan urgent.");
      return;
    }

    if (selectedCategoryPreset === "CUSTOM" && !customCategoryText.trim()) {
      toast.error("Isi nama kategori kegiatan urgent terlebih dahulu.");
      return;
    }

    for (const conflict of conflictingBookings) {
      const res = resolutions[conflict.id];
      if (!res) {
        toast.error(
          `Tentukan tindakan pengalihan untuk jadwal "${conflict.destination}" terlebih dahulu.`,
        );
        return;
      }
      if (res.action === "SWAP_VEHICLE" && !res.replacementVehicleId) {
        toast.error(
          `Pilih mobil pengganti untuk jadwal "${conflict.destination}".`,
        );
        return;
      }
    }

    setShowConfirmModal(true);
  };

  const handleExecuteUrgentTask = async () => {
    setSubmitting(true);
    try {
      const selectedDriver = drivers.find((d) => d.id === driverId);
      await fleetApi.createUrgentReassignment({
        vehicleId,
        driverId: driverId || null,
        driverName: selectedDriver?.name || null,
        urgentCategory: resolvedUrgentCategory,
        destination: destination.trim(),
        purpose: purpose.trim(),
        picName: picName.trim() || "Admin GA",
        contactNumber: contactNumber.trim() || undefined,
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        resolutions: conflictingBookings.map((c) => resolutions[c.id]),
      });

      toast.success(
        "Tugas Urgent berhasil diproses! Jadwal dialihkan dan notifikasi WhatsApp terkirim.",
      );
      setShowConfirmModal(false);
      setDestination("");
      setPurpose("");
      setResolutions({});
      onDataChanged();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal memproses pengalihan tugas urgent.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const selectedVehicle = vehicles.find((v) => v.id === vehicleId);

  return (
    <div className="space-y-6">
      {/* Banner Header Urgent Task */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 via-white to-amber-50 p-5 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs">
            <Siren className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Urgent Task — Pengalihan Prioritas Kendaraan
            </h2>
            <p className="text-xs text-slate-600">
              Gunakan fitur ini ketika kendaraan yang sudah di-booking harus
              segera digunakan untuk kebutuhan mendesak (pemeriksaan asuransi,
              antar dokumen yayasan, dll).
            </p>
          </div>
        </div>
      </div>

      {/* Form Pengalihan Kendaraan Urgent */}
      <form
        onSubmit={handleValidateAndOpenConfirm}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        {/* Baris 1: Kategori Kegiatan Urgent (1-Click Visual Pills) */}
        <div>
          <label className="mb-2 block text-xs font-bold text-slate-700">
            1. Kategori Kegiatan Urgent *
          </label>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {URGENT_CATEGORY_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isSelected = selectedCategoryPreset === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelectedCategoryPreset(opt.value)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                    isSelected
                      ? "border-rose-500 bg-rose-50/70 ring-2 ring-rose-500/20"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <div
                      className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                        isSelected
                          ? "bg-rose-600 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    {isSelected && (
                      <CheckCircle2 className="h-4 w-4 text-rose-600" />
                    )}
                  </div>
                  <span
                    className={`mt-2 text-xs font-extrabold ${
                      isSelected ? "text-rose-900" : "text-slate-800"
                    }`}
                  >
                    {opt.label}
                  </span>
                  <span className="mt-0.5 text-[10px] leading-snug text-slate-500">
                    {opt.desc}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedCategoryPreset === "CUSTOM" && (
            <div className="mt-2.5">
              <input
                type="text"
                placeholder="Tuliskan kategori kegiatan mendesak (contoh: Pengurusan Pajak STNK / Darurat Operasional)..."
                value={customCategoryText}
                onChange={(e) => setCustomCategoryText(e.target.value)}
                className="w-full rounded-xl border border-rose-300 bg-rose-50/30 px-3.5 py-2.5 text-xs text-slate-800 focus:border-rose-500 focus:outline-none"
                required
              />
            </div>
          )}
        </div>

        {/* Baris 2: Waktu Mulai & Selesai (Diletakkan sebelum pilih mobil agar deteksi bentrok akurat) */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              2. Waktu Mulai Urgent *
            </label>
            <input
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Estimasi Selesai *
            </label>
            <input
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Nama PIC / Pemohon Urgent
            </label>
            <input
              type="text"
              placeholder="Contoh: Pak Budi (GA)"
              value={picName}
              onChange={(e) => setPicName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              No. HP / WhatsApp PIC
            </label>
            <input
              type="text"
              placeholder="0812xxxx"
              value={contactNumber}
              onChange={(e) => setContactNumber(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Baris 3: Custom Searchable Dropdown untuk Kendaraan & Driver */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              3. Kendaraan yang Dibutuhkan Urgent *
            </label>
            <VehicleSearchDropdown
              items={vehicleOptionItems}
              value={vehicleId}
              onChange={(id) => {
                setVehicleId(id);
                setResolutions({});
              }}
              placeholder="Cari & pilih unit kendaraan yang dibutuhkan..."
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              4. Driver yang Ditugaskan
            </label>
            <DriverSearchCombobox
              drivers={drivers}
              value={driverId}
              onChange={setDriverId}
            />
          </div>
        </div>

        {/* Baris 4: Tujuan & Detail Keperluan */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              5. Tujuan Lokasi *
            </label>
            <input
              type="text"
              placeholder="Contoh: Kantor Yayasan / Bengkel Rekanan Asuransi"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Detail Keperluan Urgent *
            </label>
            <input
              type="text"
              placeholder="Contoh: Klaim & survei fisik asuransi mobil operasional"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              required
            />
          </div>
        </div>

        {/* PANEL DETEKSI BENTROK JADWAL & PENGALIHAN UNIT */}
        {vehicleId && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            {conflictingBookings.length === 0 ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Kendaraan <b>{selectedVehicle?.name}</b> bebas jadwal pada
                  waktu tersebut. Siap langsung ditugaskan untuk Urgent Task.
                </span>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 text-rose-700">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <h4 className="text-xs font-extrabold">
                      Ditemukan {conflictingBookings.length} Jadwal Booking
                      yang Menggunakan {selectedVehicle?.name} (
                      {selectedVehicle?.plateNumber})
                    </h4>
                    <p className="text-[11px] text-rose-600">
                      Tentukan tindakan pengalihan untuk masing-masing booking
                      sebelum mengeksekusi tugas urgent:
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {conflictingBookings.map((conflict) => {
                    const currentRes = resolutions[conflict.id] || {
                      conflictBookingId: conflict.id,
                      action: "SWAP_VEHICLE",
                      replacementVehicleId: "",
                      note: "",
                    };

                    const conflictPassengers =
                      (conflict as any).passengerCount ??
                      conflict.passengers ??
                      1;

                    return (
                      <div
                        key={conflict.id}
                        className="rounded-xl border border-rose-200 bg-white p-4 shadow-2xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-extrabold text-slate-900">
                                Peminjam:{" "}
                                {(conflict as any).user?.name ||
                                  conflict.picName ||
                                  "Karyawan"}
                              </span>
                              <Badge className="border border-amber-200 bg-amber-50 text-[10px] text-amber-700">
                                {conflict.status}
                              </Badge>
                              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                {conflictPassengers} Penumpang
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              Tujuan: <b>{conflict.destination}</b> • Jadwal:{" "}
                              {formatDateTime(conflict.startAt)} s/d{" "}
                              {formatDateTime(conflict.endAt)}
                            </p>
                          </div>
                        </div>

                        {/* Segmented Action Buttons pengganti selectbox */}
                        <div className="mt-3">
                          <label className="mb-1.5 block text-[11px] font-bold text-slate-700">
                            Tindakan Pengalihan Booking Ini
                          </label>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <button
                              type="button"
                              onClick={() =>
                                updateConflictResolution(conflict.id, {
                                  action: "SWAP_VEHICLE",
                                })
                              }
                              className={`rounded-xl border px-3 py-2 text-left text-[11px] font-bold transition ${
                                currentRes.action === "SWAP_VEHICLE"
                                  ? "border-indigo-500 bg-indigo-50 text-indigo-800 ring-1 ring-indigo-500/30"
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                            >
                              1. Alihkan ke Mobil Pengganti
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                updateConflictResolution(conflict.id, {
                                  action: "PENDING_ALTERNATIVE",
                                })
                              }
                              className={`rounded-xl border px-3 py-2 text-left text-[11px] font-bold transition ${
                                currentRes.action === "PENDING_ALTERNATIVE"
                                  ? "border-amber-500 bg-amber-50 text-amber-800 ring-1 ring-amber-500/30"
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                            >
                              2. Pending Unit Alternatif
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                updateConflictResolution(conflict.id, {
                                  action: "CANCEL_BOOKING",
                                })
                              }
                              className={`rounded-xl border px-3 py-2 text-left text-[11px] font-bold transition ${
                                currentRes.action === "CANCEL_BOOKING"
                                  ? "border-rose-500 bg-rose-50 text-rose-800 ring-1 ring-rose-500/30"
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                            >
                              3. Batalkan Booking (Darurat)
                            </button>
                          </div>
                        </div>

                        {/* Sub-opsi berdasarkan tindakan yang dipilih */}
                        <div className="mt-3">
                          {currentRes.action === "SWAP_VEHICLE" ? (
                            <div>
                              <label className="mb-1 block text-[11px] font-bold text-slate-700">
                                Pilih Mobil Pengganti yang Tersedia (
                                {availableReplacementItems.length} unit bebas) *
                              </label>
                              <VehicleSearchDropdown
                                items={availableReplacementItems}
                                value={currentRes.replacementVehicleId || ""}
                                requiredPassengers={conflictPassengers}
                                onChange={(replacementId) =>
                                  updateConflictResolution(conflict.id, {
                                    replacementVehicleId: replacementId,
                                  })
                                }
                                placeholder="Cari & pilih mobil pengganti yang bebas jadwal..."
                              />
                            </div>
                          ) : (
                            <div>
                              <label className="mb-1 block text-[11px] font-bold text-slate-700">
                                Catatan untuk Peminjam (Terkirim via WA)
                              </label>
                              <input
                                type="text"
                                placeholder="Tuliskan pesan penyesuaian jadwal untuk peminjam..."
                                value={currentRes.note || ""}
                                onChange={(e) =>
                                  updateConflictResolution(conflict.id, {
                                    note: e.target.value,
                                  })
                                }
                                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <Button
            type="submit"
            className="rounded-xl bg-rose-600 px-5 text-xs font-bold text-white hover:bg-rose-700"
          >
            <Siren className="mr-1.5 h-4 w-4" />
            Proses &amp; Alihkan Unit untuk Urgent Task
          </Button>
        </div>
      </form>

      {/* Riwayat Tugas Urgent */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="mb-3 text-sm font-extrabold text-slate-900">
          Riwayat &amp; Tugas Urgent Terjadwal ({urgentBookingsHistory.length})
        </h3>
        {urgentBookingsHistory.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            Belum ada riwayat penugasan urgent.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Kategori &amp; Keperluan</th>
                  <th className="px-4 py-3">Unit Kendaraan</th>
                  <th className="px-4 py-3">Driver / PIC</th>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {urgentBookingsHistory.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <span className="inline-block rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        {(item as any).urgentCategory || "URGENT"}
                      </span>
                      <p className="mt-1 font-bold text-slate-900">
                        {item.destination}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.purpose}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      <span className="inline-flex items-center gap-1.5">
                        <CarFront className="h-3.5 w-3.5 text-indigo-600" />
                        {item.vehicle?.name} ({item.vehicle?.plateNumber})
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {item.driverName || item.picName || "-"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDateTime(item.startAt)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className="bg-indigo-50 text-[10px] text-indigo-700">
                        {item.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onOpenTimeline(item.id)}
                        className="rounded-lg text-[11px]"
                      >
                        Timeline
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL CUSTOM: KONFIRMASI PENGALIHAN URGENT */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center gap-2.5 text-rose-600">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h3 className="text-sm font-extrabold text-slate-900">
                Konfirmasi Eksekusi Urgent Task
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Unit <b>{selectedVehicle?.name}</b> ({selectedVehicle?.plateNumber}
              ) akan langsung dijadwalkan untuk{" "}
              <b>{resolvedUrgentCategory}</b> ke <b>{destination}</b>.
              {conflictingBookings.length > 0 && (
                <>
                  {" "}
                  Sebanyak <b>{conflictingBookings.length} jadwal booking</b>{" "}
                  yang bentrok akan otomatis dialihkan dan peminjam terkait
                  akan menerima notifikasi WhatsApp.
                </>
              )}
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowConfirmModal(false)}
                className="rounded-xl text-xs"
              >
                Periksa Kembali
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={submitting}
                onClick={handleExecuteUrgentTask}
                className="rounded-xl bg-rose-600 text-xs text-white hover:bg-rose-700"
              >
                {submitting ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="mr-1.5 h-3.5 w-3.5" />
                )}
                Ya, Eksekusi Sekarang
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}