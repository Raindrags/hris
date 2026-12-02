import {
  BarChart3,
  CalendarClock,
  Car,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  Repeat,
  SteeringWheel,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { Role } from '../types/fleet';


export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  roles: Role[];
  exact?: boolean;
}

const ALL_EMPLOYEES: Role[] = [
  'USER',
  'ADMIN',
  'ADMIN_GA',
  'ADMIN_PAUD',
  'ADMIN_SD',
  'ADMIN_SMP',
  'ADMIN_SMA',
  'ADMIN_IT',
];

const GA_ROLES: Role[] = ['ADMIN', 'ADMIN_GA'];

export const SIDEBAR_NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Portal Peminjam',
    items: [
      {
        title: 'Booking Kendaraan',
        href: '/carfleet/fleet/peminjam',
        icon: Car,
        roles: ALL_EMPLOYEES,
        exact: true,
      },
      {
        title: 'Booking Saya',
        href: '/carfleet/fleet/peminjam/my-bookings',
        icon: ClipboardList,
        roles: ALL_EMPLOYEES,
      },
      {
        title: 'Bursa Ride Share',
        href: '/carfleet/fleet/peminjam/ride-share',
        icon: Users,
        roles: ALL_EMPLOYEES,
      },
    ],
  },
  {
    label: 'Operasional Driver',
    items: [
      {
        title: 'Tugas Driver',
        href: '/carfleet/fleet/driver',
        icon: SteeringWheel,
        roles: ['DRIVER', 'ADMIN', 'ADMIN_GA'],
      },
    ],
  },
  {
    label: 'Administrasi GA',
    items: [
      {
        title: 'Dashboard GA',
        href: '/carfleet/fleet/admin-ga',
        icon: LayoutDashboard,
        roles: GA_ROLES,
        exact: true,
      },
      {
        title: 'Armada & Servis',
        href: '/carfleet/fleet/admin-ga/vehicles',
        icon: Wrench,
        roles: GA_ROLES,
      },
      {
        title: 'Papan Kunci',
        href: '/carfleet/fleet/admin-ga/key-handover',
        icon: KeyRound,
        roles: GA_ROLES,
      },
      {
        title: 'Shuttle Rutin',
        href: '/carfleet/fleet/admin-ga/routine-schedules',
        icon: Repeat,
        roles: GA_ROLES,
      },
      {
        title: 'Laporan Bulanan',
        href: '/carfleet/fleet/admin-ga/reports',
        icon: BarChart3,
        roles: GA_ROLES,
      },
    ],
  },
];

export const PEMINJAM_TABS: NavItem[] = SIDEBAR_NAV_GROUPS[0].items;
export const ADMIN_GA_TABS: NavItem[] = SIDEBAR_NAV_GROUPS[2].items;

export const DRIVER_MOBILE_TABS = [
  { title: 'Tugas Aktif', href: '/fleet/driver', icon: SteeringWheel },
  { title: 'Riwayat', href: '/fleet/driver?tab=history', icon: CalendarClock },
];

export const ROUTE_TITLES: Record<string, string> = {
  '/carfleet/fleet/peminjam': 'Booking Kendaraan',
  '/carfleet/fleet/peminjam/my-bookings': 'Booking Saya & Status',
  '/carfleet/fleet/peminjam/ride-share': 'Bursa Ride Share',
  '/carfleet/fleet/driver': 'Panel Tugas Driver',
  '/carfleet/fleet/admin-ga': 'Dashboard & Antrean GA',
  '/carfleet/fleet/admin-ga/vehicles': 'Armada & Servis',
  '/carfleet/fleet/admin-ga/key-handover': 'Papan Serah Terima Kunci',
  '/carfleet/fleet/admin-ga/routine-schedules': 'Jadwal Shuttle Rutin',
  '/carfleet/fleet/admin-ga/reports': 'Laporan Aktivitas Bulanan',
};

export const ROLE_LABELS: Record<Role, string> = {
  USER: 'Peminjam',
  DRIVER: 'Driver',
  ADMIN: 'Super Admin',
  ADMIN_GA: 'Admin GA',
  ADMIN_PAUD: 'Admin PAUD',
  ADMIN_SD: 'Admin SD',
  ADMIN_SMP: 'Admin SMP',
  ADMIN_SMA: 'Admin SMA',
  ADMIN_IT: 'Admin IT',
};