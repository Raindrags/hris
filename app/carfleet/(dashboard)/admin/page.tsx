import type { Metadata } from 'next';
import { Toaster } from 'sonner';

import { AdminFleetShell } from '../../components/admin-fleet/AdminFleetShell';
import { FleetRealtimeProvider } from '../../components/carfleet/FleetRealtimeProvider';

export const metadata: Metadata = {
  title: 'Admin GA — HRIS Fleet Management',
  description:
    'Panel kontrol General Affairs untuk manajemen armada, booking, kunci, shuttle rutin, dan laporan bulanan.',
};

export default function AdminFleetPage() {
  return (
    <FleetRealtimeProvider role="ADMIN_GA">
      <Toaster position="top-right" richColors closeButton />
      <AdminFleetShell />
    </FleetRealtimeProvider>
  );
}