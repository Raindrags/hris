// src/components/carfleet/FleetRealtimeProvider.tsx
'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';

export type FleetConnectionStatus = 'connecting' | 'connected' | 'disconnected';

export interface FleetBookingEventPayload {
  bookingId: string;
  bookingCode: string;
  status: string;
  action: string;
  userId: string;
  driverId?: string | null;
  vehicleId?: string | null;
  destination?: string;
  timestamp: string;
}

export interface FleetRideshareEventPayload {
  bookingId: string;
  bookingCode: string;
  action: 'OPENED' | 'CLOSED' | 'JOINED' | 'LEFT' | 'BOOKING_CANCELLED';
  availableSeats: number;
  totalSeats: number;
  actorUserId?: string;
  timestamp: string;
}

export interface FleetNotificationItem {
  id: string;
  userId: string;
  bookingId?: string | null;
  rideShareId?: string | null;
  type: string;
  title: string;
  message: string;
  actionUrl?: string | null;
  isRead: boolean;
  createdAt: string;
}

type EventChannel = 'booking' | 'rideshare' | 'notification';
type ChannelListener = (payload: unknown) => void;

interface FleetRealtimeContextValue {
  connectionStatus: FleetConnectionStatus;
  notifications: FleetNotificationItem[];
  unreadCount: number;
  isLoadingNotifications: boolean;
  refreshNotifications: () => Promise<void>;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  subscribe: (channel: EventChannel, listener: ChannelListener) => () => void;
}

const FleetRealtimeContext = createContext<FleetRealtimeContextValue | null>(
  null,
);

interface FleetRealtimeProviderProps {
  children: React.ReactNode;
  userId?: string;
  role?: string;
}

function resolveStoredSession(): { userId?: string; role?: string } {
  if (typeof window === 'undefined') return {};
  try {
    const directUserId =
      window.localStorage.getItem('userId') ||
      window.localStorage.getItem('carfleet_user_id') ||
      undefined;
    const directRole =
      window.localStorage.getItem('role') ||
      window.localStorage.getItem('carfleet_user_role') ||
      undefined;

    const rawJson =
      window.localStorage.getItem('carfleet_user') ||
      window.localStorage.getItem('user');

    if (rawJson) {
      const parsed = JSON.parse(rawJson);
      return {
        userId: parsed?.id || directUserId,
        role: parsed?.role || directRole,
      };
    }

    return { userId: directUserId, role: directRole };
  } catch {
    return {};
  }
}

export function FleetRealtimeProvider({
  children,
  userId: propUserId,
  role: propRole,
}: FleetRealtimeProviderProps) {
  const [resolvedAuth, setResolvedAuth] = useState<{
    userId?: string;
    role?: string;
  }>({
    userId: propUserId,
    role: propRole,
  });

  const [connectionStatus, setConnectionStatus] =
    useState<FleetConnectionStatus>('connecting');
  const [notifications, setNotifications] = useState<FleetNotificationItem[]>(
    [],
  );
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);

  const listenersRef = useRef<Record<EventChannel, Set<ChannelListener>>>({
    booking: new Set(),
    rideshare: new Set(),
    notification: new Set(),
  });

  // Sinkronkan userId & role dari props atau localStorage
  useEffect(() => {
    if (propUserId || propRole) {
      setResolvedAuth({ userId: propUserId, role: propRole });
      return;
    }
    setResolvedAuth(resolveStoredSession());
  }, [propUserId, propRole]);

  const emitToChannel = useCallback(
    (channel: EventChannel, payload: unknown) => {
      listenersRef.current[channel].forEach((listener) => {
        try {
          listener(payload);
        } catch (err) {
          console.error(`[FleetRealtime] Listener error on ${channel}:`, err);
        }
      });
    },
    [],
  );

  const subscribe = useCallback(
    (channel: EventChannel, listener: ChannelListener) => {
      listenersRef.current[channel].add(listener);
      return () => {
        listenersRef.current[channel].delete(listener);
      };
    },
    [],
  );

  // Ambil riwayat notifikasi awal dari database
  const refreshNotifications = useCallback(async () => {
    const query = resolvedAuth.userId
      ? `?userId=${encodeURIComponent(resolvedAuth.userId)}`
      : '';

    setIsLoadingNotifications(true);
    try {
      const res = await fetch(`/api/carfleet/fleet/notifications${query}`, {
        headers: resolvedAuth.userId
          ? { 'x-user-id': resolvedAuth.userId }
          : undefined,
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data)) {
        setNotifications(data);
      }
    } catch (err) {
      console.error('[FleetRealtime] Gagal memuat notifikasi:', err);
    } finally {
      setIsLoadingNotifications(false);
    }
  }, [resolvedAuth.userId]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  // Koneksi utama Server-Sent Events (SSE)
  useEffect(() => {
    const params = new URLSearchParams();
    if (resolvedAuth.userId) params.set('userId', resolvedAuth.userId);
    if (resolvedAuth.role) params.set('role', resolvedAuth.role);

    const streamUrl = `/api/fleet/stream${
      params.toString() ? `?${params.toString()}` : ''
    }`;

    setConnectionStatus('connecting');
    const eventSource = new EventSource(streamUrl);

    eventSource.addEventListener('connected', () => {
      setConnectionStatus('connected');
    });

    eventSource.addEventListener('ping', () => {
      setConnectionStatus('connected');
    });

    eventSource.addEventListener('booking.updated', (event: MessageEvent) => {
      try {
        const payload = JSON.parse(event.data) as FleetBookingEventPayload;
        emitToChannel('booking', payload);
      } catch (err) {
        console.error('[FleetRealtime] Invalid booking.updated payload:', err);
      }
    });

    eventSource.addEventListener('rideshare.updated', (event: MessageEvent) => {
      try {
        const payload = JSON.parse(event.data) as FleetRideshareEventPayload;
        emitToChannel('rideshare', payload);
      } catch (err) {
        console.error(
          '[FleetRealtime] Invalid rideshare.updated payload:',
          err,
        );
      }
    });

    eventSource.addEventListener(
      'notification.created',
      (event: MessageEvent) => {
        try {
          const payload = JSON.parse(
            event.data,
          ) as Omit<FleetNotificationItem, 'isRead'> & { id?: string };

          const newItem: FleetNotificationItem = {
            id:
              payload.id ||
              `live-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            userId: payload.userId,
            bookingId: payload.bookingId ?? null,
            rideShareId: payload.rideShareId ?? null,
            type: payload.type,
            title: payload.title,
            message: payload.message,
            actionUrl: payload.actionUrl ?? null,
            isRead: false,
            createdAt: payload.createdAt || new Date().toISOString(),
          };

          setNotifications((prev) => {
            const exists = prev.some((item) => item.id === newItem.id);
            if (exists) return prev;
            return [newItem, ...prev].slice(0, 40);
          });

          // Tampilkan pop-up toast menggunakan sonner
          toast.info(newItem.title, {
            description: newItem.message,
            duration: 6000,
          });

          emitToChannel('notification', newItem);
        } catch (err) {
          console.error(
            '[FleetRealtime] Invalid notification.created payload:',
            err,
          );
        }
      },
    );

    eventSource.onerror = () => {
      // EventSource otomatis mencoba reconnect; update indikator status
      setConnectionStatus('disconnected');
    };

    return () => {
      eventSource.close();
      setConnectionStatus('disconnected');
    };
  }, [resolvedAuth.userId, resolvedAuth.role, emitToChannel]);

  const markAsRead = useCallback(
    async (notificationId: string) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n)),
      );

      // Item sementara (belum punya ID UUID dari DB) cukup disinkronkan ulang
      if (notificationId.startsWith('live-')) {
        await refreshNotifications();
        return;
      }

      try {
        await fetch(`/api/carfleet/fleet/notifications/${notificationId}/read`, {
          method: 'PATCH',
        });
      } catch (err) {
        console.error('[FleetRealtime] Gagal menandai notifikasi dibaca:', err);
      }
    },
    [refreshNotifications],
  );

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));

    const query = resolvedAuth.userId
      ? `?userId=${encodeURIComponent(resolvedAuth.userId)}`
      : '';

    try {
      await fetch(`/api/carfleet/fleet/notifications/read-all${query}`, {
        method: 'PATCH',
        headers: resolvedAuth.userId
          ? { 'x-user-id': resolvedAuth.userId }
          : undefined,
      });
    } catch (err) {
      console.error(
        '[FleetRealtime] Gagal menandai semua notifikasi dibaca:',
        err,
      );
    }
  }, [resolvedAuth.userId]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  const value = useMemo(
    () => ({
      connectionStatus,
      notifications,
      unreadCount,
      isLoadingNotifications,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
      subscribe,
    }),
    [
      connectionStatus,
      notifications,
      unreadCount,
      isLoadingNotifications,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
      subscribe,
    ],
  );

  return (
    <FleetRealtimeContext.Provider value={value}>
      {children}
    </FleetRealtimeContext.Provider>
  );
}

export function useFleetRealtime() {
  const ctx = useContext(FleetRealtimeContext);
  if (!ctx) {
    throw new Error(
      'useFleetRealtime harus digunakan di dalam <FleetRealtimeProvider>.',
    );
  }
  return ctx;
}

/**
 * Hook untuk mendengarkan perubahan real-time pada channel tertentu ('booking' | 'rideshare' | 'notification')
 * dengan debounce otomatis agar silent-refresh tidak berjalan berulang kali secara bersamaan.
 */
export function useFleetEvent<T = unknown>(
  channel: EventChannel,
  onEvent: (payload: T) => void,
  debounceMs = 250,
) {
  const { subscribe } = useFleetRealtime();
  const callbackRef = useRef(onEvent);
  callbackRef.current = onEvent;

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    const unsubscribe = subscribe(channel, (payload) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        callbackRef.current(payload as T);
      }, debounceMs);
    });

    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [channel, debounceMs, subscribe]);
}