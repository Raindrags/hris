// src/components/carfleet/FleetNotificationBell.tsx
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, Circle, ExternalLink } from 'lucide-react';
import {
  useFleetRealtime,
  type FleetNotificationItem,
} from './FleetRealtimeProvider';

function formatRelativeTime(isoString: string): string {
  const diffSec = Math.max(
    1,
    Math.floor((Date.now() - new Date(isoString).getTime()) / 1000),
  );
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(isoString));
}

export function FleetNotificationBell() {
  const router = useRouter();
  const {
    connectionStatus,
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
  } = useFleetRealtime();

  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectNotification = async (item: FleetNotificationItem) => {
    if (!item.isRead) {
      await markAsRead(item.id);
    }
    setIsOpen(false);
    if (item.actionUrl) {
      router.push(item.actionUrl);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Notifikasi Armada"
        className="relative inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-700 shadow-xs transition hover:bg-slate-50"
      >
        <Bell className="h-5 w-5" />

        {/* Indikator status koneksi SSE */}
        <span
          title={
            connectionStatus === 'connected'
              ? 'Real-time aktif'
              : 'Menyambungkan ulang...'
          }
          className={`absolute bottom-1.5 right-1.5 h-2 w-2 rounded-full ring-2 ring-white ${
            connectionStatus === 'connected'
              ? 'bg-emerald-500'
              : 'bg-amber-400 animate-pulse'
          }`}
        />

        {/* Badge jumlah unread */}
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white shadow-xs">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 z-50 mt-2 w-88 sm:w-96 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Notifikasi Armada
              </h3>
              <p className="text-[11px] text-slate-500">
                {connectionStatus === 'connected'
                  ? 'Sinkronisasi real-time aktif'
                  : 'Menghubungkan ke server...'}
              </p>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Tandai dibaca
              </button>
            )}
          </div>

          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-slate-400">
                Belum ada notifikasi baru.
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNotification(item)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${
                    !item.isRead ? 'bg-blue-50/40' : 'bg-white'
                  }`}
                >
                  <div className="mt-1.5 shrink-0">
                    <Circle
                      className={`h-2.5 w-2.5 ${
                        !item.isRead
                          ? 'fill-blue-600 text-blue-600'
                          : 'fill-transparent text-slate-300'
                      }`}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`truncate text-xs ${
                          !item.isRead
                            ? 'font-semibold text-slate-900'
                            : 'font-medium text-slate-700'
                        }`}
                      >
                        {item.title}
                      </p>
                      <span className="shrink-0 text-[10px] text-slate-400">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>

                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                      {item.message}
                    </p>

                    {item.actionUrl && (
                      <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600">
                        Buka halaman
                        <ExternalLink className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}