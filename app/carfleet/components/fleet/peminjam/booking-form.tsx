"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CarFront,
  Loader2,
  MapPin,
  Phone,
  Search,
  Send,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { fleetApi } from "@/app/carfleet/lib/fleet-api";
import type { FleetUser } from "@/app/carfleet/types/admin-fleet";
import { DayAvailability, Vehicle } from "@/app/carfleet/types/fleet";
import { useCreateBooking } from "@/app/carfleet/hooks/fleet/fleet/use-booking-mutations";
import { hasTimeConflict } from "@/app/carfleet/lib/fleet-calendar";

interface LoggedInUserInfo {
  id?: string;
  email?: string;
  name: string;
  phone?: string;
}

interface TokenClaims {
  id?: string;
  email?: string;
  name?: string;
  phone?: string;
}

interface BookingFormProps {
  selectedVehicle: Vehicle | null;
  selectedDate: string;
  startTime: string;
  endTime: string;
  onChangeStartTime: (val: string) => void;
  onChangeEndTime: (val: string) => void;
  dayAvailability: DayAvailability | null;
  drivers?: FleetUser[];
  currentUser?: LoggedInUserInfo | null;
  onSuccess: () => void;
}

type DriverSelectionMode = "SELF" | "OTHER";

const TOKEN_STORAGE_KEYS = [
  "access_token",
  "token",
  "auth_token",
  "jwt",
  "smw_token",
  "carfleet_token",
];

const USER_STORAGE_KEYS = [
  "auth_user",
  "currentUser",
  "smw_user",
  "hris_user",
  "carfleet_user",
  "user",
];

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function extractUserRecord(rawObj: unknown): Record<string, unknown> | null {
  if (!rawObj || typeof rawObj !== "object") return null;
  const record = rawObj as Record<string, unknown>;
  const nested =
    (record.user as Record<string, unknown> | undefined) ??
    (record.data as Record<string, unknown> | undefined) ??
    (record.profile as Record<string, unknown> | undefined) ??
    record;

  return nested && typeof nested === "object" ? nested : null;
}

function parseUserFromObject(rawObj: unknown): LoggedInUserInfo | null {
  const nested = extractUserRecord(rawObj);
  if (!nested) return null;

  const resolvedName =
    (nested.name as string) ||
    (nested.fullName as string) ||
    (nested.full_name as string) ||
    (nested.nama as string) ||
    (nested.username as string);

  if (
    !resolvedName ||
    typeof resolvedName !== "string" ||
    !resolvedName.trim()
  ) {
    return null;
  }

  const hasUserIdentifier =
    Boolean(nested.email) ||
    Boolean(nested.role) ||
    Boolean(nested.nik) ||
    Boolean(nested.nip) ||
    Boolean(nested.divisi) ||
    Boolean(nested.divisiId) ||
    Boolean(nested.phone) ||
    Boolean(nested.noHp) ||
    Boolean(nested.id) ||
    Boolean(nested.userId) ||
    Boolean(nested.sub);

  if (!hasUserIdentifier) return null;

  return {
    id:
      (nested.id as string) ||
      (nested.userId as string) ||
      (nested.sub as string) ||
      undefined,
    email: (nested.email as string) || undefined,
    name: resolvedName.trim(),
    phone:
      (nested.phone as string) ||
      (nested.noHp as string) ||
      (nested.no_hp as string) ||
      (nested.whatsapp as string) ||
      undefined,
  };
}

function getActiveJwtToken(): string | null {
  if (typeof window === "undefined") return null;
  const storages: Storage[] = [window.sessionStorage, window.localStorage];

  for (const storage of storages) {
    for (const key of TOKEN_STORAGE_KEYS) {
      const raw = storage.getItem(key)?.trim();
      if (!raw) continue;
      const cleaned = raw.replace(/^Bearer\s+/i, "").replace(/^"|"$/g, "");
      if (cleaned.split(".").length === 3) {
        return cleaned;
      }
    }
  }
  return null;
}

function decodeJwtClaims(token: string): TokenClaims | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => `%${`00${c.charCodeAt(0).toString(16)}`.slice(-2)}`)
        .join(""),
    );
    const payload = extractUserRecord(JSON.parse(jsonPayload));
    if (!payload) return null;

    const rawName =
      (payload.name as string) ||
      (payload.fullName as string) ||
      (payload.full_name as string) ||
      (payload.nama as string) ||
      (payload.username as string);

    return {
      id:
        (payload.sub as string) ||
        (payload.id as string) ||
        (payload.userId as string) ||
        undefined,
      email: (payload.email as string) || undefined,
      name: rawName?.trim() || undefined,
      phone:
        (payload.phone as string) ||
        (payload.noHp as string) ||
        (payload.whatsapp as string) ||
        undefined,
    };
  } catch {
    return null;
  }
}

function readExplicitStorageUser(
  tokenClaims: TokenClaims | null,
): LoggedInUserInfo | null {
  if (typeof window === "undefined") return null;
  const storages: Storage[] = [window.sessionStorage, window.localStorage];

  for (const storage of storages) {
    for (const key of USER_STORAGE_KEYS) {
      const raw = storage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = parseUserFromObject(JSON.parse(raw));
        if (!parsed) continue;

        if (tokenClaims?.id && parsed.id && parsed.id !== tokenClaims.id) {
          continue;
        }
        if (
          tokenClaims?.email &&
          parsed.email &&
          parsed.email.toLowerCase() !== tokenClaims.email.toLowerCase()
        ) {
          continue;
        }

        return parsed;
      } catch {
        // Abaikan JSON tidak valid
      }
    }
  }

  return null;
}

function getDivisiLabel(user: FleetUser): string | null {
  const rawDivisi = (
    user as unknown as { divisi?: { name?: string } | string | null }
  ).divisi;

  if (!rawDivisi) return null;
  if (typeof rawDivisi === "string") return rawDivisi;
  return typeof rawDivisi === "object" ? (rawDivisi.name ?? null) : null;
}

export function BookingForm({
  selectedVehicle,
  selectedDate,
  startTime,
  endTime,
  onChangeStartTime,
  onChangeEndTime,
  dayAvailability,
  drivers = [],
  currentUser = null,
  onSuccess,
}: BookingFormProps) {
  const { createBooking, isSubmitting } = useCreateBooking();

  const [loggedInUser, setLoggedInUser] = useState<LoggedInUserInfo | null>(
    currentUser,
  );
  const [tokenIdentity, setTokenIdentity] = useState<TokenClaims | null>(null);
  const [fetchedEmployees, setFetchedEmployees] = useState<FleetUser[]>([]);
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false);

  const [returnDate, setReturnDate] = useState(selectedDate);
  const [destination, setDestination] = useState("");
  const [purpose, setPurpose] = useState("");
  const [passengerCount, setPassengerCount] = useState(2);
  const [needDriver, setNeedDriver] = useState(true);
  const [driverMode, setDriverMode] = useState<DriverSelectionMode>("SELF");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [selectedOtherDriverId, setSelectedOtherDriverId] = useState("");
  const [allowRideShare, setAllowRideShare] = useState(true);
  const [notes, setNotes] = useState("");

  const syncCurrentUser = useCallback(async () => {
    if (currentUser?.name) {
      setLoggedInUser(currentUser);
      return;
    }

    const activeToken = getActiveJwtToken();
    const claims = activeToken ? decodeJwtClaims(activeToken) : null;
    if (claims) {
      setTokenIdentity(claims);
      if (claims.name) {
        setLoggedInUser({
          id: claims.id,
          email: claims.email,
          name: claims.name,
          phone: claims.phone,
        });
        return;
      }
    }

    const sessionEndpoints = [
      "/api/auth/me",
      "/api/carfleet/auth/me",
      "/api/carfleet/fleet/auth/me",
      "/api/auth/profile",
      "/api/users/me",
    ];

    for (const url of sessionEndpoints) {
      try {
        const res = await fetch(url, {
          cache: "no-store",
          credentials: "include",
          headers: activeToken
            ? { Authorization: `Bearer ${activeToken}` }
            : undefined,
        });
        if (!res.ok) continue;
        const data = await res.json();
        const found = parseUserFromObject(data);
        if (found) {
          setLoggedInUser(found);
          return;
        }
      } catch {
        // Lanjutkan ke endpoint berikutnya
      }
    }

    const fromStorage = readExplicitStorageUser(claims);
    if (fromStorage) {
      setLoggedInUser(fromStorage);
    }
  }, [currentUser]);

  const loadEmployeesFromFleetApi = useCallback(async () => {
    const api = fleetApi as unknown as {
      getUsers?: () => Promise<unknown>;
      getEmployees?: () => Promise<unknown>;
      getAllUsers?: () => Promise<unknown>;
      getDrivers?: () => Promise<unknown>;
    };

    setIsLoadingEmployees(true);
    try {
      const customLoader = api.getUsers ?? api.getEmployees ?? api.getAllUsers;
      if (customLoader) {
        const raw = await customLoader.call(fleetApi);
        const list = Array.isArray(raw)
          ? raw
          : Array.isArray((raw as { data?: unknown })?.data)
            ? (raw as { data: FleetUser[] }).data
            : [];
        if (list.length > 0) {
          setFetchedEmployees(list as FleetUser[]);
          return;
        }
      }

      const res = await fetch("/api/carfleet/fleet/users", {
        cache: "no-store",
        credentials: "include",
      });
      if (res.ok) {
        const json = await res.json();
        const list = Array.isArray(json)
          ? json
          : Array.isArray(json?.data)
            ? json.data
            : [];
        if (list.length > 0) {
          setFetchedEmployees(list as FleetUser[]);
          return;
        }
      }

      if (api.getDrivers) {
        const fallbackDrivers = await api.getDrivers();
        if (Array.isArray(fallbackDrivers)) {
          setFetchedEmployees(fallbackDrivers as FleetUser[]);
        }
      }
    } catch {
      // Tetap gunakan prop `drivers` jika pemanggilan gagal
    } finally {
      setIsLoadingEmployees(false);
    }
  }, []);

  useEffect(() => {
    syncCurrentUser();
    loadEmployeesFromFleetApi();

    const handleAuthUpdate = () => {
      syncCurrentUser();
    };

    window.addEventListener("auth-user-updated", handleAuthUpdate);
    window.addEventListener("storage", handleAuthUpdate);
    return () => {
      window.removeEventListener("auth-user-updated", handleAuthUpdate);
      window.removeEventListener("storage", handleAuthUpdate);
    };
  }, [syncCurrentUser, loadEmployeesFromFleetApi]);

  useEffect(() => {
    setReturnDate(selectedDate);
  }, [selectedDate]);

  const employeeList = useMemo(() => {
    const map = new Map<string, FleetUser>();
    for (const item of [...fetchedEmployees, ...drivers]) {
      if (item?.id && item?.name) {
        map.set(item.id, item);
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name, "id"),
    );
  }, [fetchedEmployees, drivers]);

  const matchedLoggedInEmployee = useMemo(() => {
    const targetId = loggedInUser?.id || tokenIdentity?.id;
    const targetEmail = (
      loggedInUser?.email || tokenIdentity?.email
    )?.toLowerCase();
    const targetName = (
      loggedInUser?.name || tokenIdentity?.name
    )?.toLowerCase();

    if (!targetId && !targetEmail && !targetName) return null;

    return (
      employeeList.find((emp) => {
        const empEmail = (
          emp as unknown as { email?: string | null }
        ).email?.toLowerCase();

        if (targetId && emp.id === targetId) return true;
        if (targetEmail && empEmail && empEmail === targetEmail) return true;
        if (targetName && emp.name.toLowerCase() === targetName) return true;
        return false;
      }) ?? null
    );
  }, [employeeList, loggedInUser, tokenIdentity]);

  const todayKey = getTodayDateKey();
  const minAllowedReturnDate =
    selectedDate && selectedDate >= todayKey ? selectedDate : todayKey;
  const effectiveReturnDate = returnDate || selectedDate;

  const borrowerId =
    matchedLoggedInEmployee?.id || loggedInUser?.id || tokenIdentity?.id;
  const borrowerName =
    matchedLoggedInEmployee?.name ||
    loggedInUser?.name ||
    tokenIdentity?.name ||
    "";
  const borrowerPhone =
    matchedLoggedInEmployee?.phone ||
    loggedInUser?.phone ||
    tokenIdentity?.phone ||
    undefined;

  const filteredOtherEmployees = useMemo(() => {
    const keyword = employeeSearch.trim().toLowerCase();

    return employeeList.filter((emp) => {
      if (borrowerId && emp.id === borrowerId) return false;
      if (
        !borrowerId &&
        borrowerName &&
        emp.name.toLowerCase() === borrowerName.toLowerCase()
      ) {
        return false;
      }

      if (!keyword) return true;

      const divisi = getDivisiLabel(emp)?.toLowerCase() || "";
      const phone = emp.phone?.toLowerCase() || "";
      return (
        emp.name.toLowerCase().includes(keyword) ||
        divisi.includes(keyword) ||
        phone.includes(keyword)
      );
    });
  }, [employeeList, employeeSearch, borrowerId, borrowerName]);

  const selectedOtherEmployee = useMemo(() => {
    if (!selectedOtherDriverId) return null;
    return employeeList.find((emp) => emp.id === selectedOtherDriverId) ?? null;
  }, [employeeList, selectedOtherDriverId]);

  const resolvedDriver = useMemo(() => {
    if (needDriver) {
      return { id: undefined, name: "", phone: undefined };
    }

    if (driverMode === "SELF") {
      return {
        id: borrowerId,
        name: borrowerName,
        phone: borrowerPhone,
      };
    }

    return {
      id: selectedOtherEmployee?.id,
      name: selectedOtherEmployee?.name || "",
      phone: selectedOtherEmployee?.phone || undefined,
    };
  }, [
    needDriver,
    driverMode,
    borrowerId,
    borrowerName,
    borrowerPhone,
    selectedOtherEmployee,
  ]);

  const isMissingDate = !selectedDate;
  const isBackdateDate = Boolean(selectedDate) && selectedDate < todayKey;
  const isBackdateReturnDate =
    Boolean(effectiveReturnDate) && effectiveReturnDate < minAllowedReturnDate;

  const isPastTimeToday = useMemo(() => {
    if (!selectedDate || selectedDate !== todayKey || !startTime) return false;
    const startMs = new Date(`${selectedDate}T${startTime}:00`).getTime();
    return startMs < Date.now() - 60_000;
  }, [selectedDate, todayKey, startTime]);

  const isInvalidTimeRange = useMemo(() => {
    if (!selectedDate || !effectiveReturnDate || !startTime || !endTime) {
      return false;
    }
    const startMs = new Date(`${selectedDate}T${startTime}:00`).getTime();
    const endMs = new Date(`${effectiveReturnDate}T${endTime}:00`).getTime();
    return endMs <= startMs;
  }, [selectedDate, effectiveReturnDate, startTime, endTime]);

  const conflict = useMemo(() => {
    if (!selectedVehicle || !dayAvailability || isBackdateDate) return null;
    const checkEndTime = effectiveReturnDate > selectedDate ? "23:59" : endTime;
    return hasTimeConflict(dayAvailability.busySlots, startTime, checkEndTime);
  }, [
    selectedVehicle,
    dayAvailability,
    isBackdateDate,
    selectedDate,
    effectiveReturnDate,
    startTime,
    endTime,
  ]);

  const isOverCapacity =
    selectedVehicle !== null && passengerCount > selectedVehicle.capacity;

  const isMaintenance = selectedVehicle?.activeStatus === "MAINTENANCE";

  const isMissingDriverSelection =
    !needDriver && resolvedDriver.name.trim().length === 0;

  const canSubmit =
    !isSubmitting &&
    !isMissingDate &&
    !isBackdateDate &&
    !isBackdateReturnDate &&
    !isPastTimeToday &&
    !isInvalidTimeRange &&
    !conflict &&
    !isOverCapacity &&
    !isMaintenance &&
    !isMissingDriverSelection &&
    destination.trim().length > 0 &&
    purpose.trim().length > 0;

  const handleToggleNeedDriver = (checked: boolean) => {
    setNeedDriver(checked);
    if (!checked) {
      setDriverMode("SELF");
      setSelectedOtherDriverId("");
      setEmployeeSearch("");
    }
  };

  const handleSearchEmployeeChange = (value: string) => {
    setEmployeeSearch(value);

    const keyword = value.trim().toLowerCase();
    if (!keyword) return;

    const matches = employeeList.filter((emp) => {
      if (borrowerId && emp.id === borrowerId) return false;
      if (
        !borrowerId &&
        borrowerName &&
        emp.name.toLowerCase() === borrowerName.toLowerCase()
      ) {
        return false;
      }
      const divisi = getDivisiLabel(emp)?.toLowerCase() || "";
      const phone = emp.phone?.toLowerCase() || "";
      return (
        emp.name.toLowerCase().includes(keyword) ||
        divisi.includes(keyword) ||
        phone.includes(keyword)
      );
    });

    if (matches.length === 1) {
      setSelectedOtherDriverId(matches[0].id);
    }
  };

  const handleReturnDateChange = (nextDate: string) => {
    if (nextDate && nextDate < minAllowedReturnDate) {
      toast.error(
        "Tanggal kembali tidak boleh sebelum tanggal peminjaman atau hari ini.",
      );
      setReturnDate(minAllowedReturnDate);
      return;
    }
    setReturnDate(nextDate);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    const currentToday = getTodayDateKey();
    if (!selectedDate || selectedDate < currentToday) {
      toast.error(
        "Tanggal peminjaman tidak boleh sebelum hari ini (backdate tidak diizinkan).",
      );
      return;
    }

    if (effectiveReturnDate < selectedDate) {
      toast.error("Tanggal kembali tidak boleh sebelum tanggal peminjaman.");
      return;
    }

    const startDateObj = new Date(`${selectedDate}T${startTime}:00`);
    if (selectedDate === currentToday && startDateObj.getTime() < Date.now() - 60_000) {
      toast.error(
        "Jam berangkat untuk hari ini tidak boleh lebih awal dari jam sekarang.",
      );
      return;
    }

    try {
      await createBooking({
        userId: borrowerId,
        picName: borrowerName || undefined,
        picPhone: borrowerPhone,
        vehicleId: selectedVehicle?.id ?? null,
        startAt: startDateObj.toISOString(),
        endAt: new Date(`${effectiveReturnDate}T${endTime}:00`).toISOString(),
        destination: destination.trim(),
        purpose: purpose.trim(),
        passengerCount,
        needDriver,
        driverId: !needDriver ? resolvedDriver.id : undefined,
        driverName: !needDriver ? resolvedDriver.name : undefined,
        allowRideShare,
        notes: notes.trim() || undefined,
      });

      toast.success("Pengajuan booking berhasil dikirim!", {
        description:
          "Notifikasi & Magic Link persetujuan telah diteruskan ke Admin GA.",
      });

      setReturnDate(selectedDate);
      setDestination("");
      setPurpose("");
      setNotes("");
      setSelectedOtherDriverId("");
      setEmployeeSearch("");
      setDriverMode("SELF");
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengirim pengajuan booking",
      );
    }
  };

  return (
    <Card>
      <CardHeader className="border-b pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarClock className="h-4 w-4 text-blue-600" />
          3. Form Pengajuan Booking
        </CardTitle>
      </CardHeader>

      <CardContent className="pt-5">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Peringatan Real-Time */}
          {(isBackdateDate || isBackdateReturnDate) && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Tanggal Tidak Valid (Backdate)</AlertTitle>
              <AlertDescription>
                Peminjaman kendaraan tidak dapat diajukan untuk tanggal sebelum
                hari ini. Silakan pilih tanggal hari ini atau setelahnya pada
                kalender.
              </AlertDescription>
            </Alert>
          )}

          {isPastTimeToday && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Jam Berangkat Sudah Terlewat</AlertTitle>
              <AlertDescription>
                Untuk peminjaman hari ini, jam berangkat harus lebih akhir dari
                waktu saat ini.
              </AlertDescription>
            </Alert>
          )}

          {isMaintenance && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Kendaraan Sedang Maintenance</AlertTitle>
              <AlertDescription>
                Unit ini sedang dalam perawatan. Pilih armada lain atau opsi
                Serahkan ke Admin GA.
              </AlertDescription>
            </Alert>
          )}

          {conflict && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Jadwal Bentrok</AlertTitle>
              <AlertDescription>
                Jam yang dipilih bertabrakan dengan jadwal{" "}
                <strong>{conflict.title}</strong>. Klik salah satu pill{" "}
                <strong>Slot Jam Kosong</strong> di kalender atas.
              </AlertDescription>
            </Alert>
          )}

          {isInvalidTimeRange && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Waktu kembali (tanggal &amp; jam) harus lebih akhir daripada
                waktu berangkat.
              </AlertDescription>
            </Alert>
          )}

          {isOverCapacity && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Jumlah penumpang ({passengerCount}) melebihi kapasitas{" "}
                {selectedVehicle?.name} ({selectedVehicle?.capacity} kursi).
              </AlertDescription>
            </Alert>
          )}

          {/* Nama Peminjam (Otomatis dari Akun yang Login) */}
          <div className="space-y-1.5">
            <Label htmlFor="borrowerName" className="flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5 text-blue-600" />
              Nama Peminjam (PIC)
            </Label>
            <Input
              id="borrowerName"
              value={borrowerName || "Memuat akun login..."}
              readOnly
              className="bg-slate-50 font-medium text-slate-800"
            />
          </div>

          {/* Baris 1: Tanggal & Jam Berangkat / Kembali */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Tanggal Peminjaman</Label>
              <Input
                value={selectedDate}
                placeholder="Pilih tanggal di kalender"
                readOnly
                className="bg-slate-50"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="startTime">Jam Berangkat</Label>
              <Input
                id="startTime"
                type="time"
                value={startTime}
                onChange={(e) => onChangeStartTime(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="returnDate">Estimasi Tanggal Kembali</Label>
              <Input
                id="returnDate"
                type="date"
                min={minAllowedReturnDate}
                value={effectiveReturnDate}
                onChange={(e) => handleReturnDateChange(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="endTime">Estimasi Jam Kembali</Label>
              <Input
                id="endTime"
                type="time"
                value={endTime}
                onChange={(e) => onChangeEndTime(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Baris 2: Tujuan & Jumlah Penumpang */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label
                htmlFor="destination"
                className="flex items-center gap-1.5"
              >
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                Lokasi Tujuan
              </Label>
              <Input
                id="destination"
                placeholder="Contoh: Dinas Pendidikan Kota Medan"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="passengerCount"
                className="flex items-center gap-1.5"
              >
                <Users className="h-3.5 w-3.5 text-slate-400" />
                Jumlah Penumpang
              </Label>
              <Input
                id="passengerCount"
                type="number"
                min={1}
                max={selectedVehicle?.capacity ?? 50}
                value={passengerCount}
                onChange={(e) =>
                  setPassengerCount(Math.max(1, Number(e.target.value) || 1))
                }
                required
              />
            </div>
          </div>

          {/* Baris 3: Keperluan & Catatan */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="purpose">Keperluan</Label>
              <Input
                id="purpose"
                placeholder="Contoh: Field Trip Sekolah"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">Catatan Tambahan (Opsional)</Label>
              <Textarea
                id="notes"
                rows={1}
                placeholder="Contoh: Perlu membawa konsumsi untuk makan di bus"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          {/* Opsi Switch: Butuh Driver & Izinkan Ride Share */}
          <div className="space-y-4 rounded-xl border bg-slate-50/70 p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label htmlFor="needDriver" className="text-sm font-medium">
                    Butuh Driver Sekolah
                  </Label>
                  <p className="text-xs text-slate-500">
                    Matikan jika kamu mengemudi sendiri (lepas kunci).
                  </p>
                </div>
                <Switch
                  id="needDriver"
                  checked={needDriver}
                  onCheckedChange={handleToggleNeedDriver}
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label
                    htmlFor="allowRideShare"
                    className="text-sm font-medium"
                  >
                    Buka Bursa Ride Share
                  </Label>
                  <p className="text-xs text-slate-500">
                    Izinkan rekan satu arah menumpang jika ada kursi kosong.
                  </p>
                </div>
                <Switch
                  id="allowRideShare"
                  checked={allowRideShare}
                  onCheckedChange={setAllowRideShare}
                />
              </div>
            </div>

            {/* Form Tambahan Saat Toggle "Butuh Driver Sekolah" Dimatikan */}
            {!needDriver && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <Label
                    htmlFor="driverSelect"
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-800"
                  >
                    <CarFront className="h-4 w-4 text-indigo-600" />
                    Nama Driver
                  </Label>

                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setDriverMode("SELF")}
                      className={`rounded-md px-3 py-1 font-semibold transition ${
                        driverMode === "SELF"
                          ? "bg-indigo-600 text-white shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Diri Sendiri{borrowerName ? ` (${borrowerName})` : ""}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDriverMode("OTHER")}
                      className={`rounded-md px-3 py-1 font-semibold transition ${
                        driverMode === "OTHER"
                          ? "bg-indigo-600 text-white shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Pengemudi Lain
                    </button>
                  </div>
                </div>

                {driverMode === "SELF" ? (
                  <div className="space-y-1.5">
                    <Input
                      id="driverSelect"
                      value={borrowerName}
                      readOnly
                      placeholder="Nama driver otomatis mengikuti akun login"
                      className="bg-slate-50 text-xs font-semibold text-slate-800"
                      required
                    />
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Phone className="h-3.5 w-3.5 text-emerald-600" />
                      No. WhatsApp:{" "}
                      <strong className="text-slate-800">
                        {borrowerPhone || "Belum terdaftar"}
                      </strong>
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {/* Textbox Search Pegawai */}
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
                      <Input
                        type="text"
                        value={employeeSearch}
                        onChange={(e) =>
                          handleSearchEmployeeChange(e.target.value)
                        }
                        placeholder="Cari nama pegawai, divisi, atau nomor WhatsApp..."
                        className="h-9 rounded-xl pr-8 pl-8 text-xs"
                      />
                      {employeeSearch && (
                        <button
                          type="button"
                          onClick={() => setEmployeeSearch("")}
                          title="Hapus pencarian"
                          className="absolute top-2.5 right-2.5 text-slate-400 hover:text-slate-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Select Box Daftar Pegawai */}
                    <select
                      id="driverSelect"
                      value={selectedOtherDriverId}
                      onChange={(e) => setSelectedOtherDriverId(e.target.value)}
                      disabled={isLoadingEmployees}
                      required
                      className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="">
                        {isLoadingEmployees
                          ? "Memuat daftar pegawai..."
                          : filteredOtherEmployees.length === 0
                            ? "-- Pegawai tidak ditemukan --"
                            : `-- Pilih Pegawai (${filteredOtherEmployees.length} tersedia) --`}
                      </option>
                      {filteredOtherEmployees.map((emp) => {
                        const divisi = getDivisiLabel(emp);
                        return (
                          <option key={emp.id} value={emp.id}>
                            {emp.name}
                            {divisi ? ` (${divisi})` : ""}
                            {emp.phone ? ` — WA: ${emp.phone}` : ""}
                          </option>
                        );
                      })}
                    </select>

                    {selectedOtherEmployee && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                        <span className="font-bold text-slate-800">
                          {selectedOtherEmployee.name}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-slate-600">
                          <Phone className="h-3.5 w-3.5 text-emerald-600" />
                          {selectedOtherEmployee.phone ? (
                            <strong className="text-emerald-700">
                              WA: {selectedOtherEmployee.phone}
                            </strong>
                          ) : (
                            <span className="text-amber-600">
                              Nomor WA belum tersedia
                            </span>
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Tombol Aksi Utama */}
          <div className="flex flex-col items-stretch justify-between gap-3 border-t pt-4 sm:flex-row sm:items-center">
            <p className="text-xs text-slate-500">
              Unit terpilih:{" "}
              <strong className="text-slate-800">
                {selectedVehicle
                  ? `${selectedVehicle.name} (${selectedVehicle.plateNumber})`
                  : "Serahkan ke Admin GA"}
              </strong>
            </p>

            <Button
              type="submit"
              size="lg"
              disabled={!canSubmit}
              className="gap-2 bg-blue-600 hover:bg-blue-700"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Mengirim Pengajuan...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Booking Sekarang
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}