export type BookingStatus =
  | "PENDING"
  | "APPROVED"
  | "CONFIRMED"
  | "KEY_HANDED_OVER"
  | "ON_TRIP"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

export type VehicleActiveStatus = "ACTIVE" | "MAINTENANCE" | "NON_ACTIVE";
export type VehicleActivityStatus = "AVAILABLE" | "IN_USE" | "SHUTTLE_BUS";
export type VehicleType = "MOBIL" | "BUS" | "MOTOR";

export interface MagicLinkVehicle {
  id: string;
  name: string;
  plateNumber: string;
  capacity: number;
  type: VehicleType;
  activeStatus: VehicleActiveStatus;
  activityStatus: VehicleActivityStatus;
}

export interface MagicLinkDriver {
  id: string;
  name: string;
  phone?: string | null;
}

export interface MagicLinkRequester {
  id: string;
  name: string;
  divisi?: string | null;
  phone?: string | null;
}

export interface MagicLinkBooking {
  id: string;
  userId: string;
  vehicleId: string | null;
  driverId: string | null;
  driverName: string | null;
  destination: string;
  purpose: string | null;
  startAt: string;
  endAt: string;
  passengers: number;
  status: BookingStatus;
  isPendingAlternative: boolean;
  note: string | null;
  rejectionReason: string | null;
  picName: string;
  contactNumber: string;
  user?: MagicLinkRequester | null;
  vehicle?: MagicLinkVehicle | null;
}

export interface MagicLinkDetailResponse {
  booking: MagicLinkBooking;
  isUsed?: boolean;
  expiresAt?: string | null;
  /** Opsional: jika backend menyertakan daftar armada & driver tersedia untuk dipilih saat approve */
  availableVehicles?: MagicLinkVehicle[];
  availableDrivers?: MagicLinkDriver[];
}

export interface ApproveMagicLinkPayload {
  vehicleId?: string | null;
  driverId?: string | null;
  driverName?: string | null;
  isPendingAlternative?: boolean;
  note?: string;
}

export interface RejectMagicLinkPayload {
  rejectionReason: string;
}
