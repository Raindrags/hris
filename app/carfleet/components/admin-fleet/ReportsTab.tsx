"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Printer, Search } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { fleetApi } from "@/app/carfleet/lib/fleet-api";
import type {
  MonthlyReportResponse,
  Vehicle,
} from "@/app/carfleet/types/admin-fleet";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateOnly, formatKm, formatRupiah } from "./FleetBadges";

interface ReportsTabProps {
  vehicles: Vehicle[];
}

const TYPE_LABELS: Record<string, string> = {
  ALL: "Semua (Trip & Servis)",
  TRIP: "Perjalanan (Trip)",
  MAINTENANCE: "Maintenance / Servis",
};

function getCurrentYearMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function ReportsTab({ vehicles }: ReportsTabProps) {
  const [month, setMonth] = useState<string>(getCurrentYearMonth());
  const [vehicleId, setVehicleId] = useState<string>("ALL");
  const [type, setType] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");

  const [report, setReport] = useState<MonthlyReportResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const safeVehicles = Array.isArray(vehicles) ? vehicles : [];
  const selectedVehicle = safeVehicles.find((v) => v.id === vehicleId);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fleetApi.getMonthlyReport({
        month,
        vehicleId,
        type,
        search,
      });
      setReport(data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memuat laporan bulanan.",
      );
    } finally {
      setLoading(false);
    }
  }, [month, vehicleId, type, search]);

  useEffect(() => {
    const timer = setTimeout(loadReport, 250);
    return () => clearTimeout(timer);
  }, [loadReport]);

  const handleExportCsv = () => {
    if (!report || report.rows.length === 0) {
      toast.warning("Tidak ada baris laporan untuk diekspor.");
      return;
    }
    const headers = [
      "ID",
      "Tipe",
      "Tanggal",
      "Armada",
      "Plat",
      "Keterangan",
      "PIC/Driver",
      "Jarak (KM)",
      "Biaya BBM",
      "Biaya E-Toll",
      "Biaya Servis",
      "Total Biaya",
      "Status",
    ];
    const csvRows = [
      headers.join(","),
      ...report.rows.map((r) =>
        [
          r.id,
          r.recordType,
          r.date,
          `"${r.vehicleName.replace(/"/g, '""')}"`,
          `"${r.plateNumber}"`,
          `"${r.title.replace(/"/g, '""')}"`,
          `"${r.picOrDriver.replace(/"/g, '""')}"`,
          r.distanceKm,
          r.fuelCost,
          r.etollCost,
          r.maintenanceCost,
          r.totalCost,
          r.status,
        ].join(","),
      ),
    ];

    const blob = new Blob([csvRows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-fleet-${month || "semua"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <Card className="rounded-2xl border-slate-200 shadow-xs print:hidden">
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Periode Bulan
            </label>
            <Input
              type="month"
              value={month === "ALL" ? "" : month}
              onChange={(e) => setMonth(e.target.value || "ALL")}
              className="rounded-xl text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Armada
            </label>
            <Select
              value={vehicleId}
              onValueChange={(v) => setVehicleId(v ?? "ALL")}
            >
              <SelectTrigger className="w-full rounded-xl text-xs">
                <SelectValue placeholder="Semua Armada">
                  {vehicleId === "ALL"
                    ? "Semua Armada"
                    : selectedVehicle
                      ? `${selectedVehicle.name} (${selectedVehicle.plateNumber})`
                      : "Semua Armada"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Armada</SelectItem>
                {safeVehicles.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name} ({v.plateNumber})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Jenis Aktivitas
            </label>
            <Select value={type} onValueChange={(v) => setType(v ?? "ALL")}>
              <SelectTrigger className="w-full rounded-xl text-xs">
                <SelectValue>
                  {TYPE_LABELS[type] ?? "Semua (Trip & Servis)"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua (Trip &amp; Servis)</SelectItem>
                <SelectItem value="TRIP">Perjalanan (Trip)</SelectItem>
                <SelectItem value="MAINTENANCE">
                  Maintenance / Servis
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Pencarian
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tujuan / perbaikan..."
                className="rounded-xl pl-8 text-xs"
              />
            </div>
          </div>

          <div className="flex items-end gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={handleExportCsv}
              className="flex-1 rounded-xl text-xs"
            >
              <Download className="mr-1.5 h-3.5 w-3.5" /> CSV
            </Button>
            <Button
              size="sm"
              onClick={() => window.print()}
              className="flex-1 rounded-xl bg-slate-900 text-xs hover:bg-slate-800"
            >
              <Printer className="mr-1.5 h-3.5 w-3.5" /> Cetak
            </Button>
          </div>
        </CardContent>
      </Card>

      {loading || !report ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : (
        <>
          {/* Ringkasan KPI Laporan */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="rounded-2xl border-slate-200 shadow-xs">
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Total Jarak Tempuh</p>
                <p className="mt-1 text-xl font-extrabold text-slate-900">
                  {formatKm(report.summary.totalDistanceKm)}
                </p>
                <p className="text-[11px] text-slate-400">
                  {report.summary.totalTrips} perjalanan selesai
                </p>
              </CardContent>
            </Card>
            <Card className="rounded-2xl border-slate-200 shadow-xs">
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Biaya BBM &amp; E-Toll</p>
                <p className="mt-1 text-xl font-extrabold text-indigo-700">
                  {formatRupiah(
                    report.summary.totalFuelCost +
                      report.summary.totalEtollCost,
                  )}
                </p>
                <p className="text-[11px] text-slate-400">
                  BBM {formatRupiah(report.summary.totalFuelCost)} • E-Toll{" "}
                  {formatRupiah(report.summary.totalEtollCost)}
                </p>
              </CardContent>
            </Card>
            <Card className="rounded-2xl border-slate-200 shadow-xs">
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Biaya Maintenance</p>
                <p className="mt-1 text-xl font-extrabold text-rose-600">
                  {formatRupiah(report.summary.totalMaintenanceCost)}
                </p>
                <p className="text-[11px] text-slate-400">
                  {report.summary.totalMaintenances} catatan servis/pajak
                </p>
              </CardContent>
            </Card>
            <Card className="rounded-2xl border-slate-200 shadow-xs">
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Total Pengeluaran</p>
                <p className="mt-1 text-xl font-extrabold text-emerald-700">
                  {formatRupiah(report.summary.grandTotalCost)}
                </p>
                <p className="text-[11px] text-slate-400">Periode: {month}</p>
              </CardContent>
            </Card>
          </div>

          {/* Grafik KM & Biaya per Armada */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="rounded-2xl border-slate-200 shadow-xs">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold">
                  Jarak Tempuh per Armada (KM)
                </CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.byVehicle}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="plateNumber" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="totalKm"
                      name="Total KM"
                      fill="#4f46e5"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-slate-200 shadow-xs">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold">
                  Komposisi Biaya Operasional per Armada (Rp)
                </CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.byVehicle}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="plateNumber" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(v) => formatRupiah(Number(v ?? 0))}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar
                      dataKey="fuelCost"
                      name="BBM"
                      stackId="a"
                      fill="#2563eb"
                    />
                    <Bar
                      dataKey="etollCost"
                      name="E-Toll"
                      stackId="a"
                      fill="#0ea5e9"
                    />
                    <Bar
                      dataKey="maintenanceCost"
                      name="Maintenance"
                      stackId="a"
                      fill="#e11d48"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Tabel Rincian */}
          <Card className="overflow-hidden rounded-2xl border-slate-200 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Tipe &amp; ID</th>
                    <th className="px-4 py-3">Armada</th>
                    <th className="px-4 py-3">Keterangan / Tujuan</th>
                    <th className="px-4 py-3 text-right">KM</th>
                    <th className="px-4 py-3 text-right">BBM + E-Toll</th>
                    <th className="px-4 py-3 text-right">Servis</th>
                    <th className="px-4 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-10 text-center text-slate-400"
                      >
                        Tidak ada data transaksi pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    report.rows.map((row) => (
                      <tr
                        key={`${row.recordType}-${row.id}`}
                        className="hover:bg-slate-50"
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          {formatDateOnly(row.date)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-bold">
                          <span
                            className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] ${
                              row.recordType === "TRIP"
                                ? "bg-indigo-100 text-indigo-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {row.recordType}
                          </span>
                          {row.id}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {row.vehicleName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {row.plateNumber}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800">
                            {row.title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {row.picOrDriver}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {row.distanceKm > 0 ? formatKm(row.distanceKm) : "-"}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {formatRupiah(row.fuelCost + row.etollCost)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {formatRupiah(row.maintenanceCost)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold whitespace-nowrap text-slate-900">
                          {formatRupiah(row.totalCost)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}