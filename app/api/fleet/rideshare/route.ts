import { NextRequest } from 'next/server';
import { forwardToNest } from '@/app/carfleet/lib/fleet-proxy';

export async function GET(req: NextRequest) {
  return forwardToNest(req, '/fleet/rideshare', { method: 'GET' });
}