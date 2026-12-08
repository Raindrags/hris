import React from 'react';
import { Toaster } from 'sonner';
import { FleetRealtimeProvider } from '../components/carfleet/FleetRealtimeProvider';

const lightThemeVariables: React.CSSProperties = {
  colorScheme: 'light',
  ['--background' as string]: '#f8fafc',
  ['--foreground' as string]: '#0f172a',
  ['--card' as string]: '#ffffff',
  ['--card-foreground' as string]: '#0f172a',
  ['--popover' as string]: '#ffffff',
  ['--popover-foreground' as string]: '#0f172a',
  ['--primary' as string]: '#2563eb',
  ['--primary-foreground' as string]: '#ffffff',
  ['--secondary' as string]: '#f1f5f9',
  ['--secondary-foreground' as string]: '#0f172a',
  ['--muted' as string]: '#f1f5f9',
  ['--muted-foreground' as string]: '#64748b',
  ['--accent' as string]: '#f1f5f9',
  ['--accent-foreground' as string]: '#0f172a',
  ['--border' as string]: '#e2e8f0',
  ['--input' as string]: '#e2e8f0',
  ['--ring' as string]: '#3b82f6',
};

export default function CarfleetLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <FleetRealtimeProvider>
      <Toaster position="top-right" richColors closeButton />
      <div
        data-theme="light"
        style={lightThemeVariables}
        className="light min-h-screen bg-slate-50 text-slate-900"
      >
        {children}
      </div>
    </FleetRealtimeProvider>
  );
}