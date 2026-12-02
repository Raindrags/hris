import { NextRequest } from 'next/server';
import { proxyToBackend } from '@/app/carfleet/lib/api-proxy';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  return proxyToBackend(req, `/driver/bookings/${encodeURIComponent(id)}/logs`, {
    method: 'GET',
  });
}