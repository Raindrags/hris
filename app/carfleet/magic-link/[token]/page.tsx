import type { Metadata } from "next";
import MagicLinkClient from "./MagicLinkClient";

export const metadata: Metadata = {
  title: "Persetujuan Cepat (Magic Link) — HRIS Fleet",
  description:
    "Tautan persetujuan satu kali pakai untuk peminjaman kendaraan operasional.",
};

type PageProps = {
  params: Promise<{ token: string }>;
};

export default async function MagicLinkPage({ params }: PageProps) {
  const { token } = await params;

  return <MagicLinkClient token={token} />;
}
