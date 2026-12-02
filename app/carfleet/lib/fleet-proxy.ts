import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

const NEST_API_URL =
  process.env.BACKEND_API_URL || process.env.NEXT_BACKEND_API_URL || 'http://localhost:3434/api';

interface ForwardOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
}

export async function forwardToNest(
  req: NextRequest,
  endpoint: string,
  options?: ForwardOptions
) {
  const cookieStore = await cookies();
  const userData = cookieStore.get('user_data')?.value;

  if (!userData) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  try {
    const parsedUser = JSON.parse(userData);
    const token =
      cookieStore.get('access_token')?.value ||
      cookieStore.get('token')?.value ||
      parsedUser?.accessToken ||
      parsedUser?.token;

    const search = req.nextUrl.search || '';
    const targetUrl = `${NEST_API_URL}${endpoint}${search}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    if (parsedUser?.id) {
      headers['x-user-id'] = String(parsedUser.id);
    }
    if (parsedUser?.role) {
      headers['x-user-role'] = String(parsedUser.role);
    }

    const method = options?.method || (req.method as ForwardOptions['method']) || 'GET';
    const hasBody = method !== 'GET' && method !== 'DELETE' && options?.body !== undefined;

    const res = await fetch(targetUrl, {
      method,
      headers,
      body: hasBody ? JSON.stringify(options.body) : undefined,
      cache: 'no-store',
    });

    const rawText = await res.text();
    let data: unknown = {};

    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { message: rawText };
      }
    }

    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error(`[Fleet Proxy Error] ${endpoint}:`, error);
    return NextResponse.json(
      { message: 'Gagal terhubung ke server backend' },
      { status: 500 }
    );
  }
}