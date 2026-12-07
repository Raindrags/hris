"use client";

import { Suspense, useState } from "react";
import { useAuth } from "@/app/carfleet/hooks/use-auth";
import { AppSidebar } from "@/app/carfleet/components/layout/app-sidebar";
import { TopNavbar } from "@/app/carfleet/components/layout/top-navbar";
import { FleetSectionHeader } from "@/app/carfleet/components/layout/fleet-section-header";
import { DriverMobileNav } from "@/app/carfleet/components/layout/driver-mobile-nav";

export default function PeminjamLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen flex-1">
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

      {user?.role === "DRIVER" && (
        <Suspense fallback={null}>
          <DriverMobileNav />
        </Suspense>
      )}
    </div>
  );
}