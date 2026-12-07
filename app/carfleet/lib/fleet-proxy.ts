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

export async function forwardToNest(
  req: NextRequest,
  endpoint: string,
  options?: ForwardOptions,
) {
  const cookieStore = await cookies();
  const userData = cookieStore.get('user_data')?.value;

  if (!userData) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const normalizedEndpoint = endpoint.startsWith('/')
    ? endpoint
    : `/${endpoint}`;

  try {
    const parsedUser = JSON.parse(userData);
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
      headers['x-user-name'] = String(parsedUser.name);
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