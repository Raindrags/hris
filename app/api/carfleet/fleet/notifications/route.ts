import { NextRequest, NextResponse } from 'next/server';

const BACKEND_BASE_URL = (
  process.env.BACKEND_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:3001'
).replace(/\/$/, '');

function buildForwardHeaders(req: NextRequest): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const auth = req.headers.get('authorization');
  if (auth) headers['authorization'] = auth;

  const cookie = req.headers.get('cookie');
  if (cookie) headers['cookie'] = cookie;

  const userId =
    req.headers.get('x-user-id') || req.nextUrl.searchParams.get('userId');
  if (userId) headers['x-user-id'] = userId;

  return headers;
}

export async function GET(req: NextRequest) {
  const search = req.nextUrl.search || '';
  const headers = buildForwardHeaders(req);

  const candidateUrls = [
    `${BACKEND_BASE_URL}/api/fleet/notifications${search}`,
    `${BACKEND_BASE_URL}/fleet/notifications${search}`,
    `${BACKEND_BASE_URL}/api/notifications${search}`,
    `${BACKEND_BASE_URL}/notifications${search}`,
  ];

  for (const url of candidateUrls) {
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers,
        cache: 'no-store',
      });

      if (res.status === 404) continue;

      const data = await res.json().catch(() => []);
      return NextResponse.json(data, { status: res.status });
    } catch {
      // Coba kandidat URL berikutnya jika gagal terhubung
    }
  }

  return NextResponse.json([], { status: 200 });
}