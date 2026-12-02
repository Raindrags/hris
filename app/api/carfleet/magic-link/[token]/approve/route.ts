import { NextRequest } from "next/server";
import { forwardToNest } from "@/app/carfleet/lib/fleet-proxy";

type RouteContext = {
  params: Promise<{ token: string }>;
};

export async function POST(req: NextRequest, context: RouteContext) {
  const { token } = await context.params;
  return forwardToNest(
    req,
    `/fleet/magic-link/${encodeURIComponent(token)}/approve`,
    { method: "POST" },
  );
}
