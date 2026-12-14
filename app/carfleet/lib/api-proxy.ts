import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

const BACKEND_BASE_URL =
  process.env.BACKEND_API_URL ||
  process.env.NEXT_BACKEND_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:3434';

const AUTH_COOKIE_NAMES = ['access_token', 'token', 'auth_token'];

interface ProxyOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  queryString?: string;
}

function parseUserDataCookie(raw?: string): Record<string, any> | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    try {
      return JSON.parse(decodeURIComponent(raw));
    } catch {
      return null;
    }
  }
}

export async function proxyToBackend(
  req: NextRequest,
  backendPath: string,
  options: ProxyOptions = {},
) {
  try {
    const cookieStore = await cookies();
    const incomingAuth = req.headers.get('authorization');
    const parsedUser = parseUserDataCookie(cookieStore.get('user_data')?.value);

    let tokenFromCookie: string | undefined;
    for (const name of AUTH_COOKIE_NAMES) {
      const val = cookieStore.get(name)?.value;
      if (val) {
        tokenFromCookie = val;
        break;
      }
    }
    if (!tokenFromCookie) {
      tokenFromCookie = parsedUser?.accessToken || parsedUser?.token;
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

    if (parsedUser?.id) {
      headers['x-user-id'] = String(parsedUser.id);
    }
    if (parsedUser?.name) {
      const safeName = String(parsedUser.name).replace(/[^\x20-\x7E]/g, '');
      if (safeName) headers['x-user-name'] = safeName;
    }
    if (parsedUser?.role) {
      headers['x-user-role'] = String(parsedUser.role);
    }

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
      { status: 502 },
    );
  }
}