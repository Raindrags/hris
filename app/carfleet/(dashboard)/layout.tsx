
import React from 'react';
import { Toaster } from 'sonner';
import { FleetRealtimeProvider } from '../components/carfleet/FleetRealtimeProvider';
import { FleetNotificationBell } from '../components/carfleet/FleetNotificationBell';


export default function CarfleetLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <FleetRealtimeProvider>
      <Toaster position="top-right" richColors closeButton />

      {/* Contoh penempatan lonceng notifikasi pada top bar / header modul */}
      <div className="min-h-screen bg-slate-50">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-xs">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
            <span className="text-sm font-bold text-slate-800">
              GA Super App — Fleet Management
            </span>
            <FleetNotificationBell />
          </div>
        </header>

        <main>{children}</main>
      </div>
    </FleetRealtimeProvider>
  );
}