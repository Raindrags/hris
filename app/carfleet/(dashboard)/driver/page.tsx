import { DriverPortalView } from "@/app/carfleet/components/driver/DriverPortalView";

interface DriverPageProps {
  searchParams: Promise<{ driverId?: string }>;
}

export default async function DriverPortalPage({
  searchParams,
}: DriverPageProps) {
  const { driverId } = await searchParams;

  return (
    <main className="min-h-screen bg-slate-50">
      <DriverPortalView initialDriverId={driverId} />
    </main>
  );
}