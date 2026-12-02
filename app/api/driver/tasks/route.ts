import { NextRequest } from 'next/server';
import { proxyToBackend } from '@/app/carfleet/lib/api-proxy';

export async function GET(req: NextRequest) {
  const qs = req.nextUrl.searchParams.toString();
  // Sesuaikan path backend jika endpoint Anda berbeda (mis. /api/v1/fleet/driver/tasks)
  return proxyToBackend(req, '/driver/tasks', {
    method: 'GET',
    queryString: qs,
  });
}