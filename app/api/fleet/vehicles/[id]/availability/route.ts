import { NextRequest } from 'next/server';
import { forwardToNest } from '@/app/carfleet/lib/fleet-proxy';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return forwardToNest(req, `/fleet/vehicles/${id}/availability`, {
    method: 'GET',
  });
}