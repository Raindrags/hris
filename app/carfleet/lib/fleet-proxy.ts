import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

function getNestApiUrl(): string {
  const rawUrl =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_BACKEND_API_URL ||
    'http://localhost:3434';

  return rawUrl.replace(/\/+$/, '');
}

interface ForwardOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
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

export async function forwardToNest(
  req: NextRequest,
  endpoint: string,
  options?: ForwardOptions,
) {
  const cookieStore = await cookies();
  const parsedUser = parseUserDataCookie(cookieStore.get('user_data')?.value);

  if (!parsedUser) {
    return NextResponse.json(
      { message: 'Sesi pengguna tidak ditemukan. Silakan login ulang.' },
      { status: 401 },
    );
  }

  const normalizedEndpoint = endpoint.startsWith('/')
    ? endpoint
    : `/${endpoint}`;

  try {
    const token =
      cookieStore.get('access_token')?.value ||
      cookieStore.get('token')?.value ||
      parsedUser?.accessToken ||
      parsedUser?.token;

    const search = req.nextUrl.search || '';
    const targetUrl = `${getNestApiUrl()}${normalizedEndpoint}${search}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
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

    const method =
      options?.method || (req.method as ForwardOptions['method']) || 'GET';
    const hasBody =
      method !== 'GET' && method !== 'DELETE' && options?.body !== undefined;

    const res = await fetch(targetUrl, {
      method,
      headers,
      body: hasBody ? JSON.stringify(options.body) : undefined,
      cache: 'no-store',
    });

    if (res.status === 204) {
      return new NextResponse(null, { status: 204 });
    }

    const rawText = await res.text();
    let data: unknown = {};

    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { message: rawText };
      }
    }

    if (!res.ok) {
      console.warn(
        `[Fleet Proxy ${res.status}] ${method} ${targetUrl} ->`,
        data,
      );
    }

    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error(`[Fleet Proxy Error] ${normalizedEndpoint}:`, error);
    return NextResponse.json(
      { message: 'Gagal terhubung ke server backend' },
      { status: 500 },
    );
  }
}