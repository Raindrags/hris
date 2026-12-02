import { NextRequest, NextResponse } from 'next/server';
import { forwardToNest } from '@/app/carfleet/lib/fleet-proxy';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return forwardToNest(req, `/fleet/bookings/${id}`, { method: 'GET' });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = await req.json();
    return forwardToNest(req, `/fleet/bookings/${id}`, {
      method: 'PATCH',
      body,
    });
  } catch {
    return NextResponse.json({ message: 'Payload tidak valid' }, { status: 400 });
  }
}