'use client';

import { Suspense, useEffect, useState } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useAuth } from '../hooks/use-auth';
import { AppSidebar } from '../components/layout/app-sidebar';
import { TopNavbar } from '../components/layout/top-navbar';
import { FleetSectionHeader } from '../components/layout/fleet-section-header';
import { DriverMobileNav } from '../components/layout/driver-mobile-nav';
import './fleet/fleet-theme.css';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout } = useAuth();

  // Cabut class "dark" dari <html> saat di halaman CarFleet,
  // lalu kembalikan lagi saat pindah ke halaman HRIS
  useEffect(() => {
    const html = document.documentElement;
    const hadDark = html.classList.contains('dark');

    html.classList.remove('dark');
    html.classList.add('light', 'fleet-light');

    return () => {
      html.classList.remove('light', 'fleet-light');
      if (hadDark) {
        html.classList.add('dark');
      }
    };
  }, []);

  return (
    <TooltipProvider delayDuration={150}>
      <div className="light fleet-light flex min-h-screen flex-1 bg-slate-50/70 text-slate-900">
        <AppSidebar
          role={user?.role}
          collapsed={collapsed}
          onToggle={() => setCollapsed((prev) => !prev)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopNavbar user={user} onLogout={logout} />

          <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-20 md:p-6 md:pb-6">
            <FleetSectionHeader />
            {children}
          </main>
        </div>

        {user?.role === 'DRIVER' && (
          <Suspense fallback={null}>
            <DriverMobileNav />
          </Suspense>
        )}
      </div>
    </TooltipProvider>
  );
}