import { cookies } from "next/headers";
import { DriverPortalView } from "@/app/carfleet/components/driver/DriverPortalView";

interface DriverPageProps {
  searchParams: Promise<{ driverId?: string }>;
}

interface DriverPortalSessionUser {
  id: string;
  name?: string;
  role?: string;
}

function parseUserDataCookie(raw?: string): DriverPortalSessionUser | null {
  if (!raw) return null;

  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    try {
      parsed = JSON.parse(decodeURIComponent(raw)) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  if (!parsed || typeof parsed !== "object" || !parsed.id) return null;

  return {
    id: String(parsed.id),
    name: parsed.name ? String(parsed.name) : undefined,
    role: parsed.role ? String(parsed.role) : undefined,
  };
}

export default async function DriverPortalPage({
  searchParams,
}: DriverPageProps) {
  const { driverId } = await searchParams;
  const cookieStore = await cookies();
  const currentUser = parseUserDataCookie(cookieStore.get("user_data")?.value);

  return (
    <main className="min-h-screen bg-slate-50">
      <DriverPortalView
        initialDriverId={driverId}
        currentUser={currentUser}
      />
    </main>
  );
}