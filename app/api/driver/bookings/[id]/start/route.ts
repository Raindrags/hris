import { proxyToBackend } from '@/app/carfleet/lib/api-proxy';
import { NextRequest } from 'next/server';


export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json();

  return proxyToBackend(req, `/driver/bookings/${encodeURIComponent(id)}/start`, {
    method: 'POST',
    body,
  });
}