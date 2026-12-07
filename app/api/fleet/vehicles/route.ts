import { forwardToNest } from '@/app/carfleet/lib/fleet-proxy';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  return forwardToNest(req, '/vehicles', { method: 'GET' });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    return forwardToNest(req, '/vehicles', { method: 'POST', body });
  } catch {
    return NextResponse.json({ message: 'Payload tidak valid' }, { status: 400 });
  }
}