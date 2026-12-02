import { NextRequest, NextResponse } from 'next/server';
import { forwardToNest } from '@/app/carfleet/lib/fleet-proxy';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = await req.json();
    return forwardToNest(req, `/fleet/rideshare/${id}/join`, {
      method: 'POST',
      body,
    });
  } catch {
    return NextResponse.json({ message: 'Payload tidak valid' }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return forwardToNest(req, `/fleet/rideshare/${id}/join`, {
    method: 'DELETE',
  });
}