import { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const backendBaseUrl = (
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.BACKEND_API_URL ||
    'http://localhost:3434/api'
  ).replace(/\/+$/, '');

  const searchParams = req.nextUrl.searchParams.toString();
  const targetUrl = `${backendBaseUrl}/fleet/stream${
    searchParams ? `?${searchParams}` : ''
  }`;

  const upstream = await fetch(targetUrl, {
    headers: {
      Accept: 'text/event-stream',
      'Cache-Control': 'no-cache',
      ...(req.headers.get('authorization')
        ? { Authorization: req.headers.get('authorization')! }
        : {}),
    },
    cache: 'no-store',
    signal: req.signal,
  });

  if (!upstream.ok || !upstream.body) {
    return new Response('Gagal terhubung ke Fleet SSE Stream', {
      status: upstream.status || 502,
    });
  }

  return new Response(upstream.body, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}