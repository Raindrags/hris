export type MagicLinkBookingStatus =
  | "PENDING"
  | "APPROVED"
  | "CONFIRMED"
  | "KEY_HANDED_OVER"
  | "ON_TRIP"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

export type MagicLinkDecision = "APPROVED" | "REJECTED";

export interface MagicLinkVehicleOption {
  id: string;
  name: string;
  plateNumber: string;
  capacity: number;
  type: "MOBIL" | "BUS" | "MOTOR" | string;
  activeStatus?: string;
  activityStatus?: string;
}

export interface MagicLinkDriverOption {
  id: string;
  name: string;
  phone?: string | null;
}

export interface MagicLinkBookingDetail {
  id: string;
  code?: string;
  destination: string;
  purpose?: string | null;
  startAt: string;
  endAt: string;
  passengers: number;
  status: MagicLinkBookingStatus;
  picName: string;
  contactNumber?: string | null;
  note?: string | null;
  rejectionReason?: string | null;
  isPendingAlternative?: boolean;
  vehicleId?: string | null;
  driverId?: string | null;
  driverName?: string | null;
  vehicle?: MagicLinkVehicleOption | null;
  user?: {
    id: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    divisi?: {
      name: string;
    } | null;
  } | null;
}

export interface MagicLinkApproverInfo {
  id?: string;
  name: string;
  email?: string | null;
  role?: string;
}

export interface MagicLinkVerifyResponse {
  valid: boolean;
  isUsed: boolean;
  isExpired?: boolean;
  message?: string;
  booking: MagicLinkBookingDetail;
  approver?: MagicLinkApproverInfo | null;
  availableVehicles?: MagicLinkVehicleOption[];
  availableDrivers?: MagicLinkDriverOption[];
}

export interface MagicLinkDecisionPayload {
  decision: MagicLinkDecision;
  rejectionReason?: string;
  vehicleId?: string | null;
  driverId?: string | null;
  driverName?: string | null;
  isPendingAlternative?: boolean;
  note?: string;
}

export interface MagicLinkActionResponse {
  success: boolean;
  message: string;
  booking: MagicLinkBookingDetail;
}