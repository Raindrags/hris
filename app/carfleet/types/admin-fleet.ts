export type VehicleType = "MOBIL" | "BUS" | "MOTOR";
export type VehicleActiveStatus = "ACTIVE" | "MAINTENANCE" | "NON_ACTIVE";
export type VehicleActivityStatus = "AVAILABLE" | "IN_USE" | "SHUTTLE_BUS";

export type BookingStatus =
  | "PENDING"
  | "APPROVED"
  | "CONFIRMED"
  | "KEY_HANDED_OVER"
  | "ON_TRIP"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

export type MaintenanceType = "SERVIS" | "PAJAK_KIR" | "PERBAIKAN";
export type MaintenanceStatus = "SCHEDULED" | "ONGOING" | "COMPLETED";
export type KeyReferenceType = "BOOKING" | "MAINTENANCE";

export interface FleetUser {
  id: string;
  name: string;
  role: "USER" | "ADMIN_GA" | "DRIVER";
  divisi?: string | null;
  phone?: string | null;
}

export interface Vehicle {
  id: string;
  name: string;
  plateNumber: string;
  capacity: number;
  type: VehicleType;
  currentKm: number;
  currentFuelBar: number;
  maxFuelBar?: number;
  etollBalance: number;
  activeStatus: VehicleActiveStatus;
  activityStatus: VehicleActivityStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface Booking {
  id: string;
  userId: string;
  user?: FleetUser | null;
  vehicleId: string | null;
  vehicle?: Vehicle | null;
  approvedById: string | null;
  driverId: string | null;
  driver?: FleetUser | null;
  driverName: string | null;
  destination: string;
  purpose: string | null;
  startAt: string;
  endAt: string;
  originalEndAt: string | null;
  actualReturnAt: string | null;
  overdueNotifiedAt: string | null;
  passengers: number;
  status: BookingStatus;
  isPendingAlternative: boolean;
  note: string | null;
  rejectionReason: string | null;
  magicToken: string | null;
  picName: string;
  contactNumber: string;
  startKm: number | null;
  endKm: number | null;
  fuelBarDiff?: number | null;
  remainingEtoll?: number | null;
  fuelCost: number | null;
  etollCost: number | null;
  returnCondition: string | null;
}

export interface BookingExtension {
  id: string;
  bookingId: string;
  requestedById: string;
  requestedBy?: FleetUser | null;
  isAdminOverride: boolean;
  previousEndAt: string;
  newEndAt: string;
  reason: string | null;
  status: string;
  createdAt?: string;
}

export interface BookingActivityLog {
  id: string;
  bookingId: string;
  action: string;
  actorId: string | null;
  actor?: FleetUser | null;
  description: string;
  createdAt: string;
}

export interface BookingTimelineResponse {
  booking: Booking;
  extensions: BookingExtension[];
  activityLogs: BookingActivityLog[];
}

export interface KeyHandoverLog {
  id: string;
  vehicleId: string;
  vehicle?: Vehicle | null;
  referenceType: KeyReferenceType;
  referenceId: string;
  takerName: string;
  takenAt: string;
  returnedBy: string | null;
  returnedAt: string | null;
  returnCondition: string | null;
  notes: string | null;
}

export interface RoutineSchedule {
  id: string;
  vehicleId: string;
  vehicle?: Vehicle | null;
  userId: string | null;
  driver?: FleetUser | null;
  name: string;
  route: string;
  activeDays: number[]; // 1=Sen .. 7=Min
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  isActive: boolean;
}

export interface MaintenanceLog {
  id: string;
  vehicleId: string;
  vehicle?: Vehicle | null;
  type: MaintenanceType;
  status: MaintenanceStatus;
  startAt: string;
  endAt: string;
  driverName: string | null;
  repairType: string;
  kilometer: number | null;
  cost: number | null;
  description: string | null;
}

export interface NotificationItem {
  id: string;
  userId: string;
  senderId: string | null;
  bookingId: string | null;
  type: string;
  title: string;
  message: string;
  actionUrl: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface MonthlyReportRow {
  id: string;
  recordType: "TRIP" | "MAINTENANCE";
  date: string;
  vehicleId: string;
  vehicleName: string;
  plateNumber: string;
  title: string;
  picOrDriver: string;
  distanceKm: number;
  fuelCost: number;
  etollCost: number;
  maintenanceCost: number;
  totalCost: number;
  status: string;
}

export interface MonthlyReportResponse {
  summary: {
    totalTrips: number;
    totalMaintenances: number;
    totalDistanceKm: number;
    totalFuelCost: number;
    totalEtollCost: number;
    totalMaintenanceCost: number;
    grandTotalCost: number;
  };
  byVehicle: Array<{
    vehicleId: string;
    vehicleName: string;
    plateNumber: string;
    totalKm: number;
    fuelCost: number;
    etollCost: number;
    maintenanceCost: number;
  }>;
  rows: MonthlyReportRow[];
}

export interface RoutineDriverDelegation {
  id: string;
  routineScheduleId: string;
  originalDriverId?: string | null;
  delegateDriverId: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: "ACTIVE" | "CANCELLED";
  createdAt?: string;
  routineSchedule?: {
    id: string;
    name: string;
    route: string;
    startTime: string;
    endTime: string;
    vehicle?: Vehicle;
  };
  originalDriver?: { id: string; name: string; phone?: string | null } | null;
  delegateDriver?: { id: string; name: string; phone?: string | null };
}

export interface UrgentConflictResolution {
  conflictBookingId: string;
  action: "SWAP_VEHICLE" | "PENDING_ALTERNATIVE" | "CANCEL_BOOKING";
  replacementVehicleId?: string;
  note?: string;
}

export interface CreateUrgentReassignmentPayload {
  vehicleId: string;
  driverId?: string | null;
  driverName?: string | null;
  urgentCategory: string;
  destination: string;
  purpose: string;
  startAt: string;
  endAt: string;
  passengers?: number;
  picName?: string;
  contactNumber?: string;
  resolutions: UrgentConflictResolution[];
}