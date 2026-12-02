import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

const BACKEND_BASE_URL =
  process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL || '';

// Sesuaikan nama cookie token dengan yang dipakai proyek Next.js Anda
const AUTH_COOKIE_NAMES = ['access_token', 'token', 'auth_token'];

interface ProxyOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  queryString?: string;
}

export async function proxyToBackend(
  req: NextRequest,
  backendPath: string,
  options: ProxyOptions = {}
) {
  if (!BACKEND_BASE_URL) {
    return NextResponse.json(
      { message: 'Konfigurasi BACKEND_API_URL belum diatur di environment server.' },
      { status: 500 }
    );
  }

  try {
    const cookieStore = await cookies();
    const incomingAuth = req.headers.get('authorization');

    let tokenFromCookie: string | undefined;
    for (const name of AUTH_COOKIE_NAMES) {
      const val = cookieStore.get(name)?.value;
      if (val) {
        tokenFromCookie = val;
        break;
      }
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    if (incomingAuth) {
      headers['Authorization'] = incomingAuth;
    } else if (tokenFromCookie) {
      headers['Authorization'] = `Bearer ${tokenFromCookie}`;
    }

    // Teruskan seluruh cookie session jika backend memakai cookie-based auth
    const rawCookieHeader = req.headers.get('cookie');
    if (rawCookieHeader) {
      headers['Cookie'] = rawCookieHeader;
    }

    const normalizedBase = BACKEND_BASE_URL.replace(/\/+$/, '');
    const normalizedPath = backendPath.startsWith('/')
      ? backendPath
      : `/${backendPath}`;
    const qs = options.queryString ? `?${options.queryString}` : '';
    const targetUrl = `${normalizedBase}${normalizedPath}${qs}`;

    const upstreamRes = await fetch(targetUrl, {
      method: options.method || req.method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: 'no-store',
    });

    const contentType = upstreamRes.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
      ? await upstreamRes.json()
      : { message: await upstreamRes.text() };

    return NextResponse.json(payload, { status: upstreamRes.status });
  } catch (error) {
    console.error(`[API Proxy Error] ${backendPath}:`, error);
    return NextResponse.json(
      { message: 'Gagal terhubung ke server backend. Silakan coba lagi.' },
      { status: 502 }
    );
  }
}