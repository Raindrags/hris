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

export async function PATCH(req: NextRequest) {
  const search = req.nextUrl.search || '';
  const headers = buildForwardHeaders(req);

  const candidateUrls = [
    `${BACKEND_BASE_URL}/api/fleet/notifications/read-all${search}`,
    `${BACKEND_BASE_URL}/fleet/notifications/read-all${search}`,
    `${BACKEND_BASE_URL}/api/notifications/read-all${search}`,
    `${BACKEND_BASE_URL}/notifications/read-all${search}`,
  ];

  for (const url of candidateUrls) {
    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers,
      });

      if (res.status === 404) continue;

      const data = await res.json().catch(() => ({ success: true }));
      return NextResponse.json(data, { status: res.status });
    } catch {
      // Coba kandidat URL berikutnya
    }
  }

  return NextResponse.json({ success: true }, { status: 200 });
}