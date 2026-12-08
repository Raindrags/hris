import { MagicLinkApprovalCard } from "@/app/carfleet/components/admin-fleet/magic-link/magic-link-approval-card";
import { Metadata } from "next";


export const metadata: Metadata = {
  title: "Persetujuan Booking (Magic Link) | SMW PUS",
  description:
    "Halaman persetujuan cepat peminjaman kendaraan operasional melalui tautan WhatsApp Admin GA.",
};

interface MagicLinkApprovalPageProps {
  params: Promise<{
    token: string;
  }>;
}

export default async function MagicLinkApprovalPage({
  params,
}: MagicLinkApprovalPageProps) {
  const { token } = await params;

  return (
    <main className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center bg-slate-50 px-4 py-8 sm:py-12">
      <MagicLinkApprovalCard token={token} />
      <p className="mt-6 text-center text-[11px] text-slate-400">
        SMW PUS (Permit Utility System) • Tautan persetujuan terenkripsi sekali
        pakai
      </p>
    </main>
  );
}