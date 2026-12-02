"use client";

import { useState } from "react";
import { CheckCircle2, KeyRound, Plus } from "lucide-react";
import type {
  Booking,
  KeyHandoverLog,
  MaintenanceLog,
  Vehicle,
} from "@/app/carfleet/types/admin-fleet";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime } from "./FleetBadges";
import { CreateKeyLogDialog, ReturnKeyLogDialog } from "./AdminFleetModals";

interface KeyLogsTabProps {
  keyLogs: KeyHandoverLog[];
  vehicles: Vehicle[];
  bookings: Booking[];
  maintenances: MaintenanceLog[];
  onDataChanged: () => void;
}

export function KeyLogsTab({
  keyLogs,
  vehicles,
  bookings,
  maintenances,
  onDataChanged,
}: KeyLogsTabProps) {
  const [subTab, setSubTab] = useState<"OUT" | "RETURNED">("OUT");
  const [createOpen, setCreateOpen] = useState(false);
  const [returnTarget, setReturnTarget] = useState<KeyHandoverLog | null>(null);

  const logsOut = keyLogs.filter((k) => !k.returnedAt);
  const logsReturned = keyLogs.filter((k) => Boolean(k.returnedAt));
  const visibleLogs = subTab === "OUT" ? logsOut : logsReturned;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1">
          <button
            onClick={() => setSubTab("OUT")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              subTab === "OUT"
                ? "bg-white text-indigo-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Kunci Di Luar ({logsOut.length})
          </button>
          <button
            onClick={() => setSubTab("RETURNED")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              subTab === "RETURNED"
                ? "bg-white text-indigo-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Riwayat Kembali ({logsReturned.length})
          </button>
        </div>

        <Button
          size="sm"
          onClick={() => setCreateOpen(true)}
          className="rounded-xl bg-indigo-600 text-xs hover:bg-indigo-700"
        >
          <Plus className="mr-1.5 h-4 w-4" /> Catat Kunci Keluar
        </Button>
      </div>

      {visibleLogs.length === 0 ? (
        <Card className="rounded-2xl border-dashed p-10 text-center text-sm text-slate-400">
          {subTab === "OUT"
            ? "Seluruh kunci kendaraan berada di pos GA."
            : "Belum ada riwayat pengembalian kunci."}
        </Card>
      ) : (
        <div className="space-y-3">
          {visibleLogs.map((log) => {
            const vehicle =
              log.vehicle || vehicles.find((v) => v.id === log.vehicleId);
            return (
              <Card
                key={log.id}
                className="rounded-2xl border-slate-200 shadow-xs"
              >
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-800">
                        <KeyRound className="h-3 w-3" /> {log.referenceType} •{" "}
                        {log.referenceId}
                      </span>
                      <span className="font-bold text-slate-900">
                        {vehicle
                          ? `${vehicle.name} (${vehicle.plateNumber})`
                          : log.vehicleId}
                      </span>
                    </div>
                    <p className="text-slate-600">
                      Diambil oleh: <strong>{log.takerName}</strong> pada{" "}
                      {formatDateTime(log.takenAt)}
                    </p>
                    {log.returnedAt && (
                      <p className="text-emerald-700">
                        Dikembalikan oleh: <strong>{log.returnedBy}</strong>{" "}
                        pada {formatDateTime(log.returnedAt)} • Kondisi:{" "}
                        {log.returnCondition || "-"}
                      </p>
                    )}
                    {log.notes && (
                      <p className="text-slate-500">Catatan: {log.notes}</p>
                    )}
                  </div>

                  {!log.returnedAt && (
                    <Button
                      size="sm"
                      onClick={() => setReturnTarget(log)}
                      className="shrink-0 rounded-xl bg-emerald-600 text-xs hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" /> Terima
                      Kunci
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <CreateKeyLogDialog
        open={createOpen}
        vehicles={vehicles}
        bookings={bookings}
        maintenances={maintenances}
        onClose={() => setCreateOpen(false)}
        onSuccess={onDataChanged}
      />

      <ReturnKeyLogDialog
        keyLog={returnTarget}
        onClose={() => setReturnTarget(null)}
        onSuccess={onDataChanged}
      />
    </div>
  );
}
