export type BookingStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'CONFIRMED'
  | 'KEY_HANDED_OVER'
  | 'ON_TRIP'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED';

export type VehicleType = 'MOBIL' | 'BUS' | 'MOTOR';
export type VehicleActiveStatus = 'ACTIVE' | 'MAINTENANCE' | 'NON_ACTIVE';
export type VehicleActivityStatus = 'AVAILABLE' | 'IN_USE' | 'SHUTTLE_BUS';

export interface DriverVehicle {
  id: string;
  name: string;
  plateNumber: string;
  capacity: number;
  type: VehicleType;
  currentKm: number;
  currentFuelBar: number;
  etollBalance: number;
  activeStatus: VehicleActiveStatus;
  activityStatus: VehicleActivityStatus;
}

export interface DriverBooking {
  id: string;
  userId: string;
  vehicleId: string | null;
  driverId: string | null;
  driverName: string | null;
  destination: string;
  purpose: string | null;
  startAt: string;
  endAt: string;
  originalEndAt: string | null;
  actualReturnAt: string | null;
  passengers: number;
  status: BookingStatus;
  note: string | null;
  picName: string;
  contactNumber: string;
  startKm: number | null;
  endKm: number | null;
  fuelBarDiff: number | null;
  remainingEtoll: number | null;
  fuelCost: number | null;
  etollCost: number | null;
  returnCondition: string | null;
  vehicle?: DriverVehicle | null;
  user?: {
    id: string;
    name: string;
    divisi?: string | null;
    phone?: string | null;
  } | null;
}

export interface DriverRoutineSchedule {
  id: string;
  vehicleId: string;
  userId: string;
  name: string;
  route: string;
  activeDays: number[]; // 1 = Senin .. 7 = Minggu
  startTime: string;    // "06:30"
  endTime: string;      // "07:45"
  isActive: boolean;
  vehicle?: DriverVehicle | null;
  approvedRideShareSeats?: number;
}

export interface BookingActivityLog {
  id: string;
  bookingId: string;
  action: string;
  actorId: string | null;
  actorName?: string | null;
  description: string;
  createdAt: string;
}

export interface BookingExtension {
  id: string;
  bookingId: string;
  previousEndAt: string;
  newEndAt: string;
  reason: string | null;
  status: string;
  isAdminOverride: boolean;
  requestedByName?: string | null;
  createdAt: string;
}

export interface DriverTasksResponse {
  driver: {
    id: string;
    name: string;
    divisi?: string | null;
    phone?: string | null;
  };
  bookings: DriverBooking[];
  routineSchedules: DriverRoutineSchedule[];
}

export interface BookingLogsResponse {
  logs: BookingActivityLog[];
  extensions: BookingExtension[];
}