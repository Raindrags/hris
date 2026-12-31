import type {
  Booking,
  BookingTimelineResponse,
  CreateUrgentReassignmentPayload,
  FleetUser,
  KeyHandoverLog,
  MaintenanceLog,
  MonthlyReportResponse,
  NotificationItem,
  RoutineDriverDelegation,
  RoutineSchedule,
  Vehicle,
} from "@/app/carfleet/types/admin-fleet";

export type CreateRoutinePayload = Omit<
  RoutineSchedule,
  "id" | "vehicle" | "driver" | "activeDays" | "userId" | "isActive"
> & {
  userId?: string | null;
  activeDays?: number[];
  dayDrivers?: Record<string, string | null>;
  isActive?: boolean;
};

export class FleetApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function extractArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    for (const key of ["data", "items", "users", "results", "records"]) {
      if (Array.isArray(obj[key])) return obj[key] as T[];
    }
    if (obj.data && typeof obj.data === "object") {
      const nested = obj.data as Record<string, unknown>;
      for (const key of ["data", "items", "users", "results", "records"]) {
        if (Array.isArray(nested[key])) return nested[key] as T[];
      }
    }
  }
  return [];
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/carfleet/fleet${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    let message = `Permintaan gagal (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.message) {
        message = Array.isArray(errBody.message)
          ? errBody.message.join(", ")
          : String(errBody.message);
      }
    } catch {
      // Abaikan jika bukan JSON
    }
    throw new FleetApiError(message, res.status);
  }

  if (res.status === 204) return undefined as T;

  const json = await res.json();
  return (
    json && typeof json === "object" && "data" in json ? json.data : json
  ) as T;
}

export const fleetApi = {
  // Referensi & Notifikasi
  getDrivers: async (): Promise<FleetUser[]> => {
    const raw = await apiFetch<unknown>("/users?role=DRIVER");
    return extractArray<any>(raw).map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role,
      phone: u.phone ?? null,
      divisi:
        typeof u.divisi === "object" && u.divisi !== null
          ? (u.divisi.name ?? null)
          : (u.divisi ?? null),
    }));
  },
  getNotifications: async () =>
    extractArray<NotificationItem>(await apiFetch<unknown>("/notifications")),
  markNotificationRead: (id: string) =>
    apiFetch<void>(`/notifications/${id}/read`, { method: "PATCH" }),
  markAllNotificationsRead: () =>
    apiFetch<void>("/notifications/read-all", { method: "PATCH" }),

  // Armada
  getVehicles: async () =>
    extractArray<Vehicle>(await apiFetch<unknown>("/vehicles")),
  createVehicle: (payload: Omit<Vehicle, "id">) =>
    apiFetch<Vehicle>("/vehicles", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateVehicle: (id: string, payload: Partial<Omit<Vehicle, "id">>) =>
    apiFetch<Vehicle>(`/vehicles/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteVehicle: (id: string) =>
    apiFetch<void>(`/vehicles/${id}`, { method: "DELETE" }),

  // Bookings & Urgent Task
  getBookings: async (status?: string) => {
    const q =
      status && status !== "ALL" ? `?status=${encodeURIComponent(status)}` : "";
    return extractArray<Booking>(await apiFetch<unknown>(`/bookings${q}`));
  },
  getBookingTimeline: (id: string) =>
    apiFetch<BookingTimelineResponse>(`/bookings/${id}/timeline`),
  approveBooking: (
    id: string,
    payload: {
      vehicleId: string;
      driverId?: string | null;
      driverName?: string | null;
      isPendingAlternative?: boolean;
      note?: string;
    },
  ) =>
    apiFetch<Booking>(`/bookings/${id}/approve`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  rejectBooking: (id: string, payload: { rejectionReason: string }) =>
    apiFetch<Booking>(`/bookings/${id}/reject`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  handoverKeyForBooking: (
    id: string,
    payload: { takerName: string; startKm: number; notes?: string },
  ) =>
    apiFetch<Booking>(`/bookings/${id}/handover-key`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  returnBookingVehicle: (
    id: string,
    payload: {
      endKm: number;
      currentFuelBar: number;
      fuelBarDiff: number;
      fuelCost: number;
      remainingEtoll: number;
      etollCost: number;
      returnCondition: string;
      returnedBy: string;
    },
  ) =>
    apiFetch<Booking>(`/bookings/${id}/return`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  extendBookingAsAdmin: (
    id: string,
    payload: { newEndAt: string; reason: string; isAdminOverride: true },
  ) =>
    apiFetch<Booking>(`/bookings/${id}/extend`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createUrgentReassignment: (payload: CreateUrgentReassignmentPayload) =>
    apiFetch<Booking>("/bookings/urgent-reassign", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Key Handover Logs
  getKeyLogs: async () =>
    extractArray<KeyHandoverLog>(await apiFetch<unknown>("/key-logs")),
  createKeyLog: (payload: {
    vehicleId: string;
    referenceType: "BOOKING" | "ROUTINE_SCHEDULE" | "MAINTENANCE";
    referenceId: string;
    takerName: string;
    notes?: string;
  }) =>
    apiFetch<KeyHandoverLog>("/key-logs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  returnKeyLog: (
    id: string,
    payload: { returnedBy: string; returnCondition: string; notes?: string },
  ) =>
    apiFetch<KeyHandoverLog>(`/key-logs/${id}/return`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // Maintenance Logs
  getMaintenances: async () =>
    extractArray<MaintenanceLog>(await apiFetch<unknown>("/maintenances")),
  createMaintenance: (payload: Omit<MaintenanceLog, "id" | "vehicle">) =>
    apiFetch<MaintenanceLog>("/maintenances", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateMaintenance: (
    id: string,
    payload: Partial<Omit<MaintenanceLog, "id" | "vehicle">>,
  ) =>
    apiFetch<MaintenanceLog>(`/maintenances/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // Routine Schedules & Pengalihan Tugas
  getRoutines: async () =>
    extractArray<RoutineSchedule>(await apiFetch<unknown>("/routines")),
  createRoutine: (payload: CreateRoutinePayload) =>
    apiFetch<RoutineSchedule | RoutineSchedule[]>("/routines", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateRoutine: (
    id: string,
    payload: Partial<Omit<RoutineSchedule, "id" | "vehicle" | "driver">>,
  ) =>
    apiFetch<RoutineSchedule>(`/routines/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteRoutine: (id: string) =>
    apiFetch<void>(`/routines/${id}`, { method: "DELETE" }),
  sendRoutineKeyReminder: (id: string) =>
    apiFetch<{
      sent: boolean;
      recipientName: string;
      recipientPhone: string;
      isDelegated: boolean;
    }>(`/routines/${id}/remind-key`, {
      method: "POST",
    }),
  getRoutineDelegations: async () =>
    extractArray<RoutineDriverDelegation>(
      await apiFetch<unknown>("/routines/delegations"),
    ),
  createRoutineDelegation: (payload: {
    routineScheduleId: string;
    delegateDriverId: string;
    startDate: string;
    endDate: string;
    reason: string;
  }) =>
    apiFetch<RoutineDriverDelegation>("/routines/delegations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  cancelRoutineDelegation: (id: string) =>
    apiFetch<RoutineDriverDelegation>(`/routines/delegations/${id}/cancel`, {
      method: "PATCH",
    }),

  // Laporan Bulanan
  getMonthlyReport: (params: {
    month: string;
    vehicleId: string;
    type: string;
    search: string;
  }) => {
    const qs = new URLSearchParams();
    if (params.month && params.month !== "ALL") qs.set("month", params.month);
    if (params.vehicleId && params.vehicleId !== "ALL")
      qs.set("vehicleId", params.vehicleId);
    if (params.type && params.type !== "ALL") qs.set("type", params.type);
    if (params.search.trim()) qs.set("search", params.search.trim());
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<MonthlyReportResponse>(`/reports/monthly${suffix}`);
  },
};