"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Bell,
  CalendarClock,
  CarFront,
  ClipboardCheck,
  KeyRound,
  LayoutDashboard,
  RefreshCw,
  ShieldCheck,
  Siren,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { fleetApi } from "@/app/carfleet/lib/fleet-api";
import type {
  Booking,
  FleetUser,
  KeyHandoverLog,
  MaintenanceLog,
  RoutineSchedule,
  Vehicle,
} from "@/app/carfleet/types/admin-fleet";

import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { DashboardTab } from "./DashboardTab";
import { BookingsTab } from "./BookingsTab";
import { FleetMaintenanceTab } from "./FleetMaintenanceTab";
import { KeyLogsTab } from "./KeyLogsTab";
import { RoutinesTab } from "./RoutinesTab";
import { ReportsTab } from "./ReportsTab";
import { BookingDetailDrawer } from "./BookingDetailDrawer";
import { formatDateTime, isBookingOverdue } from "./FleetBadges";
import {
  useFleetEvent,
  useFleetRealtime,
  type FleetNotificationItem,
} from "../carfleet/FleetRealtimeProvider";
import { FleetPushToggle } from "../carfleet/FleetPushToggle";
import { UrgentTaskTab } from "./UrgenttaskTab";

export type AdminTabKey =
  | "dashboard"
  | "bookings"
  | "fleet"
  | "keys"
  | "routines"
  | "urgent"
  | "reports";

export function AdminFleetShell() {
  const {
    connectionStatus,
    notifications,
    unreadCount,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
  } = useFleetRealtime();

  const [activeTab, setActiveTab] = useState<AdminTabKey>("dashboard");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clockTick, setClockTick] = useState<number>(() => Date.now());

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [drivers, setDrivers] = useState<FleetUser[]>([]);
  const [keyLogs, setKeyLogs] = useState<KeyHandoverLog[]>([]);
  const [maintenances, setMaintenances] = useState<MaintenanceLog[]>([]);
  const [routines, setRoutines] = useState<RoutineSchedule[]>([]);

  const [drawerBookingId, setDrawerBookingId] = useState<string | null>(null);

  const fetchAllData = useCallback(async (isSilent = false) => {
    if (isSilent) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const [
        vehiclesRes,
        bookingsRes,
        driversRes,
        keyLogsRes,
        maintenancesRes,
        routinesRes,
      ] = await Promise.allSettled([
        fleetApi.getVehicles(),
        fleetApi.getBookings(),
        fleetApi.getDrivers(),
        fleetApi.getKeyLogs(),
        fleetApi.getMaintenances(),
        fleetApi.getRoutines(),
      ]);

      if (
        vehiclesRes.status === "fulfilled" &&
        Array.isArray(vehiclesRes.value)
      ) {
        setVehicles(vehiclesRes.value);
      }
      if (
        bookingsRes.status === "fulfilled" &&
        Array.isArray(bookingsRes.value)
      ) {
        setBookings(bookingsRes.value);
      }
      if (
        driversRes.status === "fulfilled" &&
        Array.isArray(driversRes.value)
      ) {
        setDrivers(driversRes.value);
      }
      if (
        keyLogsRes.status === "fulfilled" &&
        Array.isArray(keyLogsRes.value)
      ) {
        setKeyLogs(keyLogsRes.value);
      }
      if (
        maintenancesRes.status === "fulfilled" &&
        Array.isArray(maintenancesRes.value)
      ) {
        setMaintenances(maintenancesRes.value);
      }
      if (
        routinesRes.status === "fulfilled" &&
        Array.isArray(routinesRes.value)
      ) {
        setRoutines(routinesRes.value);
      }

      const criticalFailure = [
        vehiclesRes,
        maintenancesRes,
        routinesRes,
      ].find((res) => res.status === "rejected");

      if (criticalFailure && criticalFailure.status === "rejected") {
        const msg =
          criticalFailure.reason instanceof Error
            ? criticalFailure.reason.message
            : "Gagal memuat data armada.";
        setError(msg);
        if (!isSilent) {
          toast.error(msg);
        }
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData(false);
  }, [fetchAllData]);

  useFleetEvent("booking", () => {
    fetchAllData(true);
  });

  useFleetEvent("rideshare", () => {
    fetchAllData(true);
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setClockTick(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const handleManualRefresh = async () => {
    await Promise.all([fetchAllData(true), refreshNotifications()]);
  };

  const pendingBookingsCount = useMemo(
    () => bookings.filter((b) => b.status === "PENDING").length,
    [bookings],
  );

  const overdueBookingsCount = useMemo(
    () => bookings.filter((b) => isBookingOverdue(b)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bookings, clockTick],
  );

  const keysOutCount = useMemo(
    () => keyLogs.filter((k) => !k.returnedAt).length,
    [keyLogs],
  );

  const activeUrgentCount = useMemo(
    () =>
      bookings.filter(
        (b) =>
          ((b as any).isUrgent || b.purpose?.startsWith("[URGENT:")) &&
          ["APPROVED", "CONFIRMED", "KEY_HANDED_OVER", "ON_TRIP"].includes(
            b.status,
          ),
      ).length,
    [bookings],
  );

  const handleMarkRead = async (notif: FleetNotificationItem) => {
    try {
      if (!notif.isRead) {
        await markAsRead(notif.id);
      }
      if (notif.bookingId) {
        setDrawerBookingId(notif.bookingId);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menandai notifikasi.",
      );
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllAsRead();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menandai semua notifikasi.",
      );
    }
  };

  const navItems: Array<{
    key: AdminTabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: "amber" | "rose";
  }> = [
    {
      key: "dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      badge: overdueBookingsCount || undefined,
      badgeTone: "rose",
    },
    {
      key: "bookings",
      label: "Booking & Approval",
      icon: ClipboardCheck,
      badge: pendingBookingsCount || undefined,
      badgeTone: "amber",
    },
    { key: "fleet", label: "Armada & Servis", icon: Wrench },
    {
      key: "keys",
      label: "Log Kunci",
      icon: KeyRound,
      badge: keysOutCount || undefined,
      badgeTone: "amber",
    },
    { key: "routines", label: "Jadwal Rutin", icon: CalendarClock },
    {
      key: "urgent",
      label: "Urgent Task",
      icon: Siren,
      badge: activeUrgentCount || undefined,
      badgeTone: "rose",
    },
    { key: "reports", label: "Laporan Bulanan", icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Header Sticky */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-sm">
              <CarFront className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-slate-900">
                  HRIS Fleet — Admin GA
                </h1>
                <Badge className="bg-indigo-50 text-indigo-700 hover:bg-indigo-50 border border-indigo-200 text-[10px] font-bold">
                  <ShieldCheck className="mr-1 h-3 w-3" /> General Affairs
                </Badge>
                <span
                  title={
                    connectionStatus === "connected"
                      ? "Sinkronisasi real-time aktif"
                      : "Menghubungkan ke server real-time..."
                  }
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600"
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      connectionStatus === "connected"
                        ? "bg-emerald-500"
                        : "bg-amber-400 animate-pulse"
                    }`}
                  />
                  {connectionStatus === "connected" ? "Live" : "Sinkronisasi"}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Pusat kendali peminjaman kendaraan, kunci, perawatan armada
                &amp; laporan bulanan
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleManualRefresh}
              disabled={refreshing}
              className="rounded-xl text-xs"
            >
              <RefreshCw
                className={`mr-1.5 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              Muat Ulang
            </Button>

            <FleetPushToggle />

            {/* Popover Notifikasi Real-time */}
            <Popover>
              <PopoverTrigger
                className={cn(
                  buttonVariants({ variant: "outline", size: "icon" }),
                  "relative rounded-xl",
                )}
              >
                <Bell className="h-4 w-4" />
                <span
                  className={`absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full ${
                    connectionStatus === "connected"
                      ? "bg-emerald-500"
                      : "bg-amber-400 animate-pulse"
                  }`}
                />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-80 p-0 sm:w-96 rounded-2xl overflow-hidden"
              >
                <div className="flex items-center justify-between border-b bg-slate-50 px-4 py-3">
                  <div>
                    <span className="block text-xs font-bold text-slate-900">
                      Notifikasi ({unreadCount} belum dibaca)
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {connectionStatus === "connected"
                        ? "Pembaruan otomatis real-time aktif"
                        : "Menyambungkan ulang aliran notifikasi..."}
                    </span>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] font-semibold text-indigo-600 hover:underline"
                    >
                      Tandai semua dibaca
                    </button>
                  )}
                </div>
                <div className="max-h-80 divide-y overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      Belum ada notifikasi.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        type="button"
                        key={n.id}
                        onClick={() => handleMarkRead(n)}
                        className={`flex w-full items-start gap-2.5 px-4 py-3 text-left transition hover:bg-slate-50 ${
                          !n.isRead ? "bg-indigo-50/40" : ""
                        }`}
                      >
                        <span
                          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                            !n.isRead ? "bg-rose-500" : "bg-slate-300"
                          }`}
                        />
                        <div className="space-y-0.5 text-xs">
                          <p className="font-bold text-slate-900">{n.title}</p>
                          <p className="text-slate-600 leading-relaxed">
                            {n.message}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {formatDateTime(n.createdAt)}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {/* Sub-navigasi 7 Tab Admin GA */}
        <div className="mx-auto max-w-7xl px-4 pb-3 sm:px-6">
          <nav className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-slate-100/80 p-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.key;
              return (
                <button
                  type="button"
                  key={item.key}
                  onClick={() => setActiveTab(item.key)}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    isActive
                      ? "bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200"
                      : "text-slate-600 hover:bg-white/60 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  {item.badge ? (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold text-white ${
                        item.badgeTone === "rose"
                          ? "bg-rose-600"
                          : "bg-amber-500"
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {error && (
          <Alert variant="destructive" className="mb-6 rounded-2xl bg-rose-50">
            <AlertTitle>Gagal memuat data dari backend</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>{error}</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => fetchAllData(false)}
              >
                Coba Lagi
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {loading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-28 rounded-2xl" />
              ))}
            </div>
            <Skeleton className="h-80 rounded-2xl" />
          </div>
        ) : (
          <>
            {activeTab === "dashboard" && (
              <DashboardTab
                vehicles={vehicles}
                bookings={bookings}
                keyLogs={keyLogs}
                maintenances={maintenances}
                onOpenTab={setActiveTab}
                onOpenTimeline={setDrawerBookingId}
                onDataChanged={() => fetchAllData(true)}
              />
            )}

            {activeTab === "bookings" && (
              <BookingsTab
                bookings={bookings}
                vehicles={vehicles}
                drivers={drivers}
                onOpenTimeline={setDrawerBookingId}
                onDataChanged={() => fetchAllData(true)}
              />
            )}

            {activeTab === "fleet" && (
              <FleetMaintenanceTab
                vehicles={vehicles}
                maintenances={maintenances}
                drivers={drivers}
                onDataChanged={() => fetchAllData(true)}
              />
            )}

            {activeTab === "keys" && (
              <KeyLogsTab
                keyLogs={keyLogs}
                vehicles={vehicles}
                bookings={bookings}
                maintenances={maintenances}
                onDataChanged={() => fetchAllData(true)}
              />
            )}

            {activeTab === "routines" && (
              <RoutinesTab
                routines={routines}
                vehicles={vehicles}
                drivers={drivers}
                onDataChanged={() => fetchAllData(true)}
              />
            )}

            {activeTab === "urgent" && (
              <UrgentTaskTab
                vehicles={vehicles}
                bookings={bookings}
                drivers={drivers}
                onOpenTimeline={setDrawerBookingId}
                onDataChanged={() => fetchAllData(true)}
              />
            )}

            {activeTab === "reports" && <ReportsTab vehicles={vehicles} />}
          </>
        )}
      </main>

      {/* Drawer Timeline Booking Global */}
      <BookingDetailDrawer
        bookingId={drawerBookingId}
        onClose={() => setDrawerBookingId(null)}
      />
    </div>
  );
}