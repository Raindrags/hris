"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CarFront,
  CheckCircle2,
  Clock,
  FileText,
  Link2,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  User,
  Users,
  XCircle,
} from "lucide-react";
import type {
  ApproveMagicLinkPayload,
  BookingStatus,
  MagicLinkBooking,
  MagicLinkDetailResponse,
  MagicLinkDriver,
  MagicLinkVehicle,
  RejectMagicLinkPayload,
} from "./types";

interface MagicLinkClientProps {
  token: string;
}

const STATUS_BADGE_MAP: Record<BookingStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  APPROVED: "bg-sky-100 text-sky-800 border-sky-200",
  CONFIRMED: "bg-indigo-100 text-indigo-800 border-indigo-200",
  KEY_HANDED_OVER: "bg-purple-100 text-purple-800 border-purple-200",
  ON_TRIP: "bg-blue-600 text-white border-blue-700",
  COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200",
  CANCELLED: "bg-slate-200 text-slate-700 border-slate-300",
};

function formatDateTime(isoStr?: string | null): string {
  if (!isoStr) return "-";
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatTimeOnly(isoStr?: string | null): string {
  if (!isoStr) return "-";
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * Normalisasi response API:
 * Mendukung bentuk { booking, ... } maupun { data: { booking, ... } } atau objek booking langsung.
 */
function normalizeMagicLinkResponse(
  raw: unknown,
): MagicLinkDetailResponse | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const payload = (
    obj.data && typeof obj.data === "object" ? obj.data : obj
  ) as Record<string, unknown>;

  if (payload.booking && typeof payload.booking === "object") {
    return {
      booking: payload.booking as MagicLinkBooking,
      isUsed: Boolean(payload.isUsed),
      expiresAt: (payload.expiresAt as string | null) ?? null,
      availableVehicles: Array.isArray(payload.availableVehicles)
        ? (payload.availableVehicles as MagicLinkVehicle[])
        : [],
      availableDrivers: Array.isArray(payload.availableDrivers)
        ? (payload.availableDrivers as MagicLinkDriver[])
        : [],
    };
  }

  // Fallback jika backend mengembalikan objek booking di root
  if (
    typeof payload.id === "string" &&
    typeof payload.destination === "string"
  ) {
    return {
      booking: payload as unknown as MagicLinkBooking,
      isUsed: payload.status !== "PENDING",
      expiresAt: null,
      availableVehicles: [],
      availableDrivers: [],
    };
  }

  return null;
}

export default function MagicLinkClient({ token }: MagicLinkClientProps) {
  const [data, setData] = useState<MagicLinkDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<number | null>(null);

  // State form keputusan
  const [decisionMode, setDecisionMode] = useState<"APPROVE" | "REJECT">(
    "APPROVE",
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>("");
  const [selectedDriverId, setSelectedDriverId] = useState<string>("");
  const [isPendingAlternative, setIsPendingAlternative] = useState(false);
  const [approvalNote, setApprovalNote] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  // State submit
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completedAction, setCompletedAction] = useState<
    "APPROVED" | "REJECTED" | null
  >(null);

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    setErrorCode(null);

    try {
      const res = await fetch(
        `/api/carfleet/magic-link/${encodeURIComponent(token)}`,
        {
          method: "GET",
          cache: "no-store",
        },
      );

      const json = await res.json().catch(() => null);

      if (!res.ok) {
        setErrorCode(res.status);
        setErrorMessage(
          json?.message ||
            (res.status === 404
              ? "Tautan Magic Link tidak ditemukan atau sudah tidak berlaku."
              : res.status === 410
                ? "Tautan Magic Link ini sudah kedaluwarsa atau telah digunakan."
                : "Gagal memuat data pengajuan kendaraan."),
        );
        setData(null);
        return;
      }

      const normalized = normalizeMagicLinkResponse(json);
      if (!normalized) {
        setErrorMessage("Format respons server tidak sesuai.");
        setData(null);
        return;
      }

      setData(normalized);
      setSelectedVehicleId(normalized.booking.vehicleId ?? "");
      setSelectedDriverId(normalized.booking.driverId ?? "");
      setIsPendingAlternative(Boolean(normalized.booking.isPendingAlternative));
    } catch {
      setErrorMessage(
        "Tidak dapat terhubung ke server. Periksa koneksi internet Anda.",
      );
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const booking = data?.booking ?? null;
  const availableVehicles = data?.availableVehicles ?? [];
  const availableDrivers = data?.availableDrivers ?? [];

  const isAlreadyProcessed = useMemo(() => {
    if (!data || !booking) return false;
    return Boolean(data.isUsed) || booking.status !== "PENDING";
  }, [data, booking]);

  const isVehicleChanged = useMemo(() => {
    if (!booking || !selectedVehicleId) return false;
    return Boolean(
      booking.vehicleId && selectedVehicleId !== booking.vehicleId,
    );
  }, [booking, selectedVehicleId]);

  async function handleSubmitDecision(e: React.FormEvent) {
    e.preventDefault();
    if (!booking || submitting) return;

    setSubmitError(null);

    if (decisionMode === "REJECT" && !rejectionReason.trim()) {
      setSubmitError("Alasan penolakan wajib diisi.");
      return;
    }

    setSubmitting(true);

    try {
      const endpoint =
        decisionMode === "APPROVE"
          ? `/api/carfleet/magic-link/${encodeURIComponent(token)}/approve`
          : `/api/carfleet/magic-link/${encodeURIComponent(token)}/reject`;

      let payload: ApproveMagicLinkPayload | RejectMagicLinkPayload;

      if (decisionMode === "APPROVE") {
        const chosenDriver = availableDrivers.find(
          (d) => d.id === selectedDriverId,
        );
        payload = {
          vehicleId: selectedVehicleId || booking.vehicleId || null,
          driverId: selectedDriverId || null,
          driverName: chosenDriver?.name ?? null,
          isPendingAlternative: isVehicleChanged ? true : isPendingAlternative,
          note: approvalNote.trim() || undefined,
        };
      } else {
        payload = {
          rejectionReason: rejectionReason.trim(),
        };
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json().catch(() => null);

      if (!res.ok) {
        setSubmitError(
          json?.message || "Gagal memproses keputusan. Silakan coba lagi.",
        );
        return;
      }

      const updated = normalizeMagicLinkResponse(json);
      if (updated) {
        setData({ ...updated, isUsed: true });
      } else if (data) {
        setData({
          ...data,
          isUsed: true,
          booking: {
            ...booking,
            status: decisionMode === "APPROVE" ? "APPROVED" : "REJECTED",
            rejectionReason:
              decisionMode === "REJECT" ? rejectionReason.trim() : null,
          },
        });
      }

      setCompletedAction(decisionMode === "APPROVE" ? "APPROVED" : "REJECTED");
    } catch {
      setSubmitError("Terjadi kesalahan jaringan saat mengirim keputusan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col">
      {/* Top Bar Minimalis untuk Approver Magic Link */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-linear-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-sm">
              <CarFront className="w-5 h-5" />
            </div>
            <div>
              <div className="font-extrabold text-slate-900 text-sm sm:text-base leading-tight">
                HRIS Fleet
              </div>
              <div className="text-[11px] text-slate-500 font-medium">
                Persetujuan Cepat via Magic Link
              </div>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-bold">
            <Link2 className="w-3.5 h-3.5" />
            One-Time Secure Link
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 space-y-5">
        {/* 1. LOADING STATE */}
        {loading && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-xs">
            <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
            <div className="text-sm font-bold text-slate-800">
              Memverifikasi Magic Link...
            </div>
            <p className="text-xs text-slate-500">
              Mengambil detail pengajuan kendaraan dari server.
            </p>
          </div>
        )}

        {/* 2. ERROR / INVALID / EXPIRED TOKEN STATE */}
        {!loading && errorMessage && (
          <div className="bg-white rounded-2xl border border-rose-200 p-6 sm:p-8 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
                {errorCode === 404
                  ? "Tautan Tidak Valid"
                  : errorCode === 410
                    ? "Tautan Sudah Kedaluwarsa"
                    : "Gagal Memuat Pengajuan"}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                {errorMessage}
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={fetchDetail}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Muat Ulang
              </button>
            </div>
          </div>
        )}

        {/* 3. DETAIL BOOKING & PANEL KEPUTUSAN */}
        {!loading && !errorMessage && booking && (
          <>
            {/* Banner Feedback Setelah Submit */}
            {completedAction && (
              <div
                className={`rounded-2xl border p-4 sm:p-5 flex items-start gap-3 shadow-xs ${
                  completedAction === "APPROVED"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-rose-50 border-rose-200 text-rose-900"
                }`}
              >
                {completedAction === "APPROVED" ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1 text-xs sm:text-sm">
                  <div className="font-extrabold">
                    {completedAction === "APPROVED"
                      ? `Pengajuan ${booking.id} Berhasil Disetujui`
                      : `Pengajuan ${booking.id} Telah Ditolak`}
                  </div>
                  <p className="opacity-90">
                    Keputusan Anda telah tersimpan dan notifikasi dikirim ke
                    pemohon serta Admin GA. Tautan Magic Link ini otomatis
                    dinonaktifkan untuk keamanan.
                  </p>
                </div>
              </div>
            )}

            {/* Banner Jika Tautan Sudah Pernah Diproses Sebelumnya */}
            {!completedAction && isAlreadyProcessed && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-900">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">
                    Tautan Sudah Digunakan / Pengajuan Telah Diproses
                  </div>
                  <p className="text-amber-800 mt-0.5">
                    Status pengajuan saat ini adalah{" "}
                    <strong>{booking.status.replace(/_/g, " ")}</strong>. Tidak
                    diperlukan tindakan tambahan.
                  </p>
                </div>
              </div>
            )}

            {/* Kartu Ringkasan Pengajuan */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-5 py-4 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-extrabold text-slate-900 text-sm sm:text-base">
                    {booking.id}
                  </span>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      STATUS_BADGE_MAP[booking.status] ??
                      "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {booking.status.replace(/_/g, " ")}
                  </span>
                </div>
                {data?.expiresAt && !isAlreadyProcessed && (
                  <span className="text-[11px] text-slate-500">
                    Berlaku s/d:{" "}
                    <strong>{formatDateTime(data.expiresAt)}</strong>
                  </span>
                )}
              </div>

              <div className="p-5 space-y-5">
                {/* Tujuan & Keperluan */}
                <div className="space-y-1.5">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-indigo-600 shrink-0 mt-1" />
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Tujuan Perjalanan
                      </div>
                      <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                        {booking.destination}
                      </h2>
                    </div>
                  </div>
                  {booking.purpose && (
                    <p className="text-xs sm:text-sm text-slate-600 pl-6">
                      {booking.purpose}
                    </p>
                  )}
                </div>

                {/* Grid Informasi Detail */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-400 text-xs font-medium">
                      <Calendar className="w-3.5 h-3.5" />
                      Jadwal Pemakaian
                    </div>
                    <div className="font-bold text-slate-900">
                      {formatDateTime(booking.startAt)} –{" "}
                      {formatTimeOnly(booking.endAt)}
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-400 text-xs font-medium">
                      <CarFront className="w-3.5 h-3.5" />
                      Armada Diajukan
                    </div>
                    <div className="font-bold text-slate-900">
                      {booking.vehicle
                        ? `${booking.vehicle.name} (${booking.vehicle.plateNumber})`
                        : "Serahkan ke Admin GA"}
                    </div>
                    {booking.vehicle && (
                      <div className="text-[11px] text-slate-500">
                        Kapasitas {booking.vehicle.capacity} kursi •{" "}
                        {booking.vehicle.type}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-400 text-xs font-medium">
                      <User className="w-3.5 h-3.5" />
                      Pemohon / PIC
                    </div>
                    <div className="font-bold text-slate-900">
                      {booking.picName || booking.user?.name || "-"}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500">
                      {booking.user?.divisi && (
                        <span>{booking.user.divisi}</span>
                      )}
                      {booking.contactNumber && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {booking.contactNumber}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-400 text-xs font-medium">
                      <Users className="w-3.5 h-3.5" />
                      Penumpang &amp; Driver
                    </div>
                    <div className="font-bold text-slate-900">
                      {booking.passengers} Orang
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Driver:{" "}
                      {booking.driverName || "Belum ditentukan / Self-Drive"}
                    </div>
                  </div>
                </div>

                {/* Catatan Pemohon */}
                {booking.note && (
                  <div className="rounded-xl bg-indigo-50/50 border border-indigo-100 p-3.5 text-xs sm:text-sm text-slate-700 flex items-start gap-2">
                    <FileText className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-slate-900">
                        Catatan Pemohon:{" "}
                      </span>
                      {booking.note}
                    </div>
                  </div>
                )}

                {/* Alasan Penolakan (jika sudah berstatus REJECTED) */}
                {booking.rejectionReason && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs sm:text-sm text-rose-900">
                    <span className="font-bold">Alasan Penolakan: </span>
                    {booking.rejectionReason}
                  </div>
                )}
              </div>
            </section>

            {/* Panel Aksi Persetujuan (Hanya Tampil Jika Masih PENDING & Belum Dipakai) */}
            {!isAlreadyProcessed && (
              <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-indigo-600" />
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
                      Tindakan Persetujuan
                    </h3>
                    <p className="text-xs text-slate-500">
                      Pilih keputusan untuk pengajuan ini. Tautan hanya dapat
                      digunakan satu kali.
                    </p>
                  </div>
                </div>

                {/* Switch Mode Approve / Reject */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDecisionMode("APPROVE");
                      setSubmitError(null);
                    }}
                    className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 text-xs sm:text-sm font-bold transition ${
                      decisionMode === "APPROVE"
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Setujui Booking
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDecisionMode("REJECT");
                      setSubmitError(null);
                    }}
                    className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 text-xs sm:text-sm font-bold transition ${
                      decisionMode === "REJECT"
                        ? "border-rose-600 bg-rose-50 text-rose-800"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <XCircle className="w-4 h-4" />
                    Tolak Booking
                  </button>
                </div>

                {submitError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmitDecision} className="space-y-4">
                  {decisionMode === "APPROVE" ? (
                    <>
                      {/* Opsi Pilih Armada & Driver (tampil jika backend mengirim daftarnya) */}
                      {(availableVehicles.length > 0 ||
                        availableDrivers.length > 0) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {availableVehicles.length > 0 && (
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Alokasi Kendaraan
                              </label>
                              <select
                                value={selectedVehicleId}
                                onChange={(e) =>
                                  setSelectedVehicleId(e.target.value)
                                }
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                              >
                                <option value="">
                                  -- Gunakan sesuai pengajuan --
                                </option>
                                {availableVehicles.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.name} ({v.plateNumber}) • {v.capacity}{" "}
                                    kursi
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          {availableDrivers.length > 0 && (
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Tugaskan Driver (Opsional)
                              </label>
                              <select
                                value={selectedDriverId}
                                onChange={(e) =>
                                  setSelectedDriverId(e.target.value)
                                }
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                              >
                                <option value="">
                                  Self-Drive / Tanpa Driver
                                </option>
                                {availableDrivers.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.name} {d.phone ? `(${d.phone})` : ""}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      )}

                      {isVehicleChanged && (
                        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isPendingAlternative}
                            onChange={(e) =>
                              setIsPendingAlternative(e.target.checked)
                            }
                            className="mt-0.5 rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                          />
                          <span>
                            <strong>Tandai sebagai Unit Alternatif:</strong>{" "}
                            Pemohon akan diminta mengonfirmasi perubahan unit
                            armada ini.
                          </span>
                        </label>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Catatan Persetujuan (Opsional)
                        </label>
                        <textarea
                          rows={2}
                          value={approvalNote}
                          onChange={(e) => setApprovalNote(e.target.value)}
                          placeholder="Contoh: Disetujui, silakan ambil kunci di loket GA 15 menit sebelum berangkat."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-bold shadow-sm transition"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Memproses Persetujuan...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            Konfirmasi &amp; Setujui Booking
                          </>
                        )}
                      </button>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Alasan Penolakan{" "}
                          <span className="text-rose-600">*</span>
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder="Jelaskan alasan penolakan agar pemohon dapat menjadwalkan ulang..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 outline-none resize-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white text-sm font-bold shadow-sm transition"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Memproses Penolakan...
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4" />
                            Konfirmasi Tolak Booking
                          </>
                        )}
                      </button>
                    </>
                  )}
                </form>
              </section>
            )}
          </>
        )}
      </main>

      <footer className="py-4 text-center text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
        <Clock className="w-3.5 h-3.5" />
        <span>
          HRIS Fleet Management • Tautan persetujuan aman sekali pakai
        </span>
      </footer>
    </div>
  );
}
