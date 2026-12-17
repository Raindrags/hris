export type Role =
  | 'USER'
  | 'DRIVER'
  | 'ADMIN'
  | 'ADMIN_GA'
  | 'ADMIN_PAUD'
  | 'ADMIN_SD'
  | 'ADMIN_SMP'
  | 'ADMIN_SMA'
  | 'ADMIN_IT';

export type NotificationType =
  | 'BOOKING_OVERDUE'
  | 'BOOKING_RETURN_REMINDER'
  | 'BOOKING_EXTEND_REQUEST'
  | 'BOOKING_EXTEND_APPROVED'
  | 'BOOKING_EXTEND_REJECTED'
  | 'BOOKING_RETURN_REPORTED'
  | 'BOOKING_APPROVED'
  | 'BOOKING_REJECTED'
  | 'BOOKING_CANCELLED'
  | 'RIDESHARE_CANCELLED'
  | 'GENERAL';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  jabatan?: string | null;
  image?: string | null;
  divisi?: { id: string; name: string } | null;
}

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  actionUrl?: string | null;
  isRead: boolean;
  createdAt: string;
  bookingId?: string | null;
  sender?: { id: string; name: string } | null;
}

export type VehicleType = 'CAR' | 'BUS' | 'MOTORCYCLE';
export type VehicleActiveStatus = 'ACTIVE' | 'MAINTENANCE' | 'INACTIVE' | 'NON_ACTIVE';
export type VehicleActivityStatus = 'AVAILABLE' | 'IN_USE' | 'BOOKED';

export interface Vehicle {
  id: string;
  name: string;
  plateNumber: string;
  type: VehicleType;
  capacity: number;
  currentKm: number;
  currentFuelBar?: number | null;
  etollBalance?: number | null;
  activeStatus: VehicleActiveStatus;
  activityStatus: VehicleActivityStatus;
  imageUrl?: string | null;
}

export interface BusyInterval {
  id: string;
  type: 'BOOKING' | 'ROUTINE' | 'MAINTENANCE';
  title: string;
  startAt: string; // ISO string
  endAt: string;   // ISO string
  status?: string;
  destination?: string | null;
  purpose?: string | null;
  picName?: string | null;
  borrowerName?: string | null;
  requesterName?: string | null;
  isPending?: boolean;
}

export type DayBusySlot = BusyInterval & {
  startTime: string;
  endTime: string;
};

export interface TimeSlot {
  start: string; // "HH:mm"
  end: string;   // "HH:mm"
  label: string;
}

export type DayAvailabilityStatus =
  | 'AVAILABLE'
  | 'PARTIAL'
  | 'FULL'
  | 'MAINTENANCE';

export interface DayAvailability {
  date: string; // "YYYY-MM-DD"
  status: DayAvailabilityStatus;
  busySlots: DayBusySlot[];
  pendingSlots?: DayBusySlot[];
  freeSlots: TimeSlot[];
}

export interface CreateBookingPayload {
  userId?: string;
  picName?: string;
  picPhone?: string;
  vehicleId: string | null; // null = Serahkan ke Admin GA
  startAt: string;          // ISO string
  endAt: string;            // ISO string
  destination: string;
  purpose: string;
  passengerCount: number;
  needDriver: boolean;
  driverId?: string;
  driverName?: string;
  allowRideShare: boolean;
  notes?: string;
}

//-----------------------------------
//           user Bookings
//----------------------------------
export type BookingStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'ONGOING'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED';

export type DriverMode = 'WITH_DRIVER' | 'SELF_DRIVE';

export interface FleetBooking {
  id: string;
  bookingCode: string;
  destination: string;
  pickupLocation: string;
  purpose: string;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  vehicleName?: string | null;
  plateNumber?: string | null;
  driverMode: DriverMode;
  driverName?: string | null;
  driverPhone?: string | null;
  passengerCount: number;
  seatCapacity: number;
  allowRideshare: boolean;
  rideshareJoinedCount: number;
  gaNotes?: string | null;
}

export interface RidesharePassenger {
  id: string;
  name: string;
  department: string;
  seats: number;
  pickupNote?: string | null;
}

export interface RideshareTrip {
  id: string;
  bookingCode: string;
  hostName: string;
  hostDepartment: string;
  origin: string;
  destination: string;
  departureTime: string;
  returnTime: string;
  vehicleName: string;
  plateNumber: string;
  driverName?: string | null;
  totalSeats: number;
  hostSeatsUsed: number;
  passengers: RidesharePassenger[];
  joinedByMe: boolean;
  mySeats: number;
  notes?: string | null;
}

export interface JoinRidesharePayload {
  seats: number;
  pickupNote?: string;
}

export interface FleetApiResponse<T> {
  data?: T;
  message?: string;
  error?: string;
}