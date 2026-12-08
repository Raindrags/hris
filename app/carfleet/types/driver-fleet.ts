export type DriverBookingStatus =
  | "PENDING"
  | "APPROVED"
  | "CONFIRMED"
  | "KEY_HANDED_OVER"
  | "ON_TRIP"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

export interface DriverProfile {
  id: string;
  name: string;
  role: string;
  phone?: string | null;
  divisi?: { name: string } | string | null;
}

export interface DriverVehicleInfo {
  id: string;
  name: string;
  plateNumber: string;
  type: "MOBIL" | "BUS" | "MOTOR" | string;
  capacity: number;
  currentKm: number;
  currentFuelBar?: number | null;
  etollBalance?: number | null;
  activeStatus: string;
  activityStatus: string;
}

export interface DriverBookingItem {
  id: string;
  code?: string;
  userId: string;
  vehicleId: string | null;
  driverId: string | null;
  driverName?: string | null;
  destination: string;
  purpose?: string | null;
  startAt: string;
  endAt: string;
  originalEndAt?: string | null;
  actualReturnAt?: string | null;
  passengers: number;
  status: DriverBookingStatus;
  isPendingAlternative?: boolean;
  note?: string | null;
  picName: string;
  contactNumber: string;
  startKm: number | null;
  endKm: number | null;
  fuelBarDiff?: number | null;
  endFuelBar?: number | null;
  remainingEtoll?: number | null;
  fuelCost: number | null;
  etollCost: number | null;
  returnCondition: string | null;
  vehicle?: DriverVehicleInfo | null;
  user?: {
    id: string;
    name: string;
    phone?: string | null;
    divisi?: { name: string } | null;
  } | null;
}

export interface StartTripPayload {
  startKm?: number;
}

export interface ReturnReportPayload {
  endKm: number;
  fuelBarDiff: number;
  endFuelBar?: number | null;
  fuelCost?: number | null;
  remainingEtoll: number;
  etollCost?: number | null;
  returnCondition: string;
}

export interface DriverDashboardResponse {
  driver: DriverProfile | null;
  drivers: DriverProfile[];
  activeTasks: DriverBookingItem[];
  completedHistory: DriverBookingItem[];
}