import { NextRequest } from 'next/server';
import { forwardToNest } from '@/app/carfleet/lib/fleet-proxy';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return forwardToNest(req, `/fleet/bookings/${id}/cancel`, {
    method: 'PATCH',
  });
}