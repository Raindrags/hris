import type {
  Booking,
  BookingTimelineResponse,
  FleetUser,
  KeyHandoverLog,
  MaintenanceLog,
  MonthlyReportResponse,
  NotificationItem,
  RoutineSchedule,
  Vehicle,
} from "@/app/carfleet/types/admin-fleet";

export class FleetApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/fleet${path}`, {
    ...init,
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
      if (errBody?.message) message = errBody.message;
    } catch {
      // Abaikan jika bukan JSON
    }
    throw new FleetApiError(message, res.status);
  }

  if (res.status === 204) return undefined as T;

  const json = await res.json();
  // Mendukung response backend baik langsung array/object maupun dibungkus { data: ... }
  return (
    json && typeof json === "object" && "data" in json ? json.data : json
  ) as T;
}

export const fleetApi = {
  // Referensi & Notifikasi
  getDrivers: () => apiFetch<FleetUser[]>("/users?role=DRIVER"),
  getNotifications: () => apiFetch<NotificationItem[]>("/notifications"),
  markNotificationRead: (id: string) =>
    apiFetch<void>(`/notifications/${id}/read`, { method: "PATCH" }),
  markAllNotificationsRead: () =>
    apiFetch<void>("/notifications/read-all", { method: "PATCH" }),

  // Armada
  getVehicles: () => apiFetch<Vehicle[]>("/vehicles"),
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

  // Bookings
  getBookings: (status?: string) => {
    const q =
      status && status !== "ALL" ? `?status=${encodeURIComponent(status)}` : "";
    return apiFetch<Booking[]>(`/bookings${q}`);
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

  // Key Handover Logs
  getKeyLogs: () => apiFetch<KeyHandoverLog[]>("/key-logs"),
  createKeyLog: (payload: {
    vehicleId: string;
    referenceType: "BOOKING" | "MAINTENANCE";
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
  getMaintenances: () => apiFetch<MaintenanceLog[]>("/maintenances"),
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

  // Routine Schedules
  getRoutines: () => apiFetch<RoutineSchedule[]>("/routines"),
  createRoutine: (
    payload: Omit<RoutineSchedule, "id" | "vehicle" | "driver">,
  ) =>
    apiFetch<RoutineSchedule>("/routines", {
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
