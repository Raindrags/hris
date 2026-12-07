import type { Metadata } from "next";
import { AdminFleetShell } from "../../components/admin-fleet/AdminFleetShell";

export const metadata: Metadata = {
  title: "Admin GA — HRIS Fleet Management",
  description:
    "Panel kontrol General Affairs untuk manajemen armada, booking, kunci, shuttle rutin, dan laporan bulanan.",
};

export default function AdminFleetPage() {
  return <AdminFleetShell />;
}
