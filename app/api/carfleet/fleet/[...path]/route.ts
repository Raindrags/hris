import { forwardToFleetBackend } from "@/app/carfleet/lib/admin-fleet-proxy";
import { NextRequest } from "next/server";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

export async function GET(req: NextRequest, context: RouteContext) {
  const { path } = await context.params;
   console.log(">>> [ROUTE.TS HIT - GET]", path);
  return forwardToFleetBackend(req, path);
}

export async function POST(req: NextRequest, context: RouteContext) {
  const { path } = await context.params;
   console.log(">>> [ROUTE.TS HIT - POST]", path);
  return forwardToFleetBackend(req, path);
}

export async function PUT(req: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return forwardToFleetBackend(req, path);
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return forwardToFleetBackend(req, path);
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return forwardToFleetBackend(req, path);
}
