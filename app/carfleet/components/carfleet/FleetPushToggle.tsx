'use client';

import { useCallback, useEffect, useState } from 'react';
import { BellOff, BellRing, Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';

function urlBase64ToUint8Array(base64String: string): BufferSource {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function getStoredUserId(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const direct =
      window.localStorage.getItem('userId') ||
      window.localStorage.getItem('carfleet_user_id');
    if (direct) return direct;

    const raw =
      window.localStorage.getItem('carfleet_user') ||
      window.localStorage.getItem('user');
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed?.id ? String(parsed.id) : undefined;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

interface FleetPushToggleProps {
  userId?: string;
}

export function FleetPushToggle({ userId: propUserId }: FleetPushToggleProps) {
  const [supported, setSupported] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);

  const checkStatus = useCallback(async () => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      setSupported(false);
      setLoading(false);
      return;
    }

    setSupported(true);
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
      });
      const existingSub = await registration.pushManager.getSubscription();
      setIsSubscribed(Boolean(existingSub));
    } catch (err) {
      console.error('[WebPush] Gagal mengecek Service Worker:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const handleEnablePush = async () => {
    const userId = propUserId || getStoredUserId();
    if (!userId) {
      toast.error('Sesi pengguna tidak ditemukan. Silakan login ulang.');
      return;
    }

    setLoading(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        toast.error(
          'Izin notifikasi ditolak browser. Aktifkan melalui pengaturan situs pada browser Anda.',
        );
        return;
      }

      let publicKey: string | undefined =
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!publicKey) {
        const keyRes = await fetch('/api/carfleet/fleet/push/vapid-public-key');
        const keyJson = await keyRes.json();
        publicKey = keyJson?.publicKey;
      }

      if (!publicKey) {
        throw new Error('VAPID Public Key belum dikonfigurasi di server.');
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });

      const subJson = subscription.toJSON();
      const res = await fetch('/api/carfleet/fleet/push/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({
          userId,
          endpoint: subJson.endpoint,
          keys: subJson.keys,
        }),
      });

      if (!res.ok) {
        throw new Error('Gagal menyimpan langganan notifikasi ke server.');
      }

      setIsSubscribed(true);
      toast.success(
        'Notifikasi perangkat aktif! Anda akan menerima alert meski tab ditutup.',
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Gagal mengaktifkan notifikasi perangkat.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDisablePush = async () => {
    setLoading(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const existingSub = await registration.pushManager.getSubscription();
      if (existingSub) {
        await fetch('/api/carfleet/fleet/push/unsubscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: existingSub.endpoint }),
        });
        await existingSub.unsubscribe();
      }
      setIsSubscribed(false);
      toast.info('Notifikasi perangkat dinonaktifkan.');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal menonaktifkan notifikasi.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleTestPush = async () => {
    const userId = propUserId || getStoredUserId();
    if (!userId) return;

    setTesting(true);
    try {
      const res = await fetch('/api/carfleet/fleet/push/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({ userId }),
      });
      if (!res.ok) throw new Error('Gagal mengirim tes push.');
      toast.success('Notifikasi uji coba dikirim ke perangkat Anda.');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal mengirim tes notifikasi.',
      );
    } finally {
      setTesting(false);
    }
  };

  if (!supported) return null;

  return (
    <div className="inline-flex items-center gap-1.5">
      {isSubscribed ? (
        <>
          <button
            type="button"
            disabled={loading}
            onClick={handleDisablePush}
            title="Klik untuk menonaktifkan Web Push pada perangkat ini"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <BellRing className="h-3.5 w-3.5" />
            )}
            <span>Push Aktif</span>
          </button>

          <button
            type="button"
            disabled={testing}
            onClick={handleTestPush}
            title="Kirim tes notifikasi OS"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <Send className="h-3 w-3" />
            <span>Tes</span>
          </button>
        </>
      ) : (
        <button
          type="button"
          disabled={loading}
          onClick={handleEnablePush}
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <BellOff className="h-3.5 w-3.5" />
          )}
          <span>Aktifkan Push Perangkat</span>
        </button>
      )}
    </div>
  );
}