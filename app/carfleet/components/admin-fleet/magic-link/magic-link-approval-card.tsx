"use client";

import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  Car,
  CheckCircle2,
  FileText,
  KeyRound,
  Loader2,
  MapPin,
  Phone,
  ShieldAlert,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { useMagicLinkApproval } from "@/hooks/use-magic-link-approval";
import { MagicLinkBookingStatus } from "@/types/magic-link";

interface MagicLinkApprovalCardProps {
  token: string;
}

const STATUS_STYLES: Record<
  MagicLinkBookingStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "Menunggu Persetujuan",
    className: "bg-amber-100 text-amber-800 border-amber-200",
  },
  APPROVED: {
    label: "Disetujui",
    className: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  CONFIRMED: {
    label: "Dikonfirmasi",
    className: "bg-indigo-100 text-indigo-800 border-indigo-200",
  },
  KEY_HANDED_OVER: {
    label: "Kunci Diserahkan",
    className: "bg-purple-100 text-purple-800 border-purple-200",
  },
  ON_TRIP: {
    label: "Sedang Berjalan",
    className: "bg-blue-600 text-white border-blue-700",
  },
  COMPLETED: {
    label: "Selesai",
    className: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  REJECTED: {
    label: "Ditolak",
    className: "bg-rose-100 text-rose-800 border-rose-200",
  },
  CANCELLED: {
    label: "Dibatalkan",
    className: "bg-slate-200 text-slate-700 border-slate-300",
  },
};

function formatDateTimeID(iso?: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatTimeID(iso?: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function MagicLinkApprovalCard({ token }: MagicLinkApprovalCardProps) {
  const {
    booking,
    availableVehicles,
    availableDrivers,
    isLoading,
    isSubmitting,
    isUsed,
    isExpired,
    errorMessage,
    validationError,
    completedDecision,
    selectedVehicleId,
    setSelectedVehicleId,
    selectedDriverId,
    setSelectedDriverId,
    rejectionReason,
    setRejectionReason,
    adminNote,
    setAdminNote,
    submitDecision,
    refetch,
  } = useMagicLinkApproval(token);

  // 1. State Loading
  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-8 shadow-lg">
        <div className="flex flex-col items-center justify-center space-y-3 py-8 text-center">
          <Loader2 className="h-9 w-9 animate-spin text-indigo-600" />
          <div className="text-sm font-bold text-slate-900">
            Memverifikasi Tautan Persetujuan...
          </div>
          <p className="text-xs text-slate-500">
            Menghubungkan ke sistem manajemen armada SMW PUS.
          </p>
        </div>
      </div>
    );
  }

  // 2. State Error / Token Tidak Ditemukan
  if (errorMessage && !booking) {
    return (
      <div className="mx-auto w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg">
        <div className="bg-slate-900 px-6 py-5 text-white">
          <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
            <KeyRound className="h-4 w-4" />
            <span>Magic Link Approval • WhatsApp Bot</span>
          </div>
          <h1 className="mt-1 text-lg font-extrabold">
            Tautan Tidak Dapat Diakses
          </h1>
        </div>

        <div className="space-y-4 p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              {isExpired
                ? "Tautan Persetujuan Kedaluwarsa"
                : "Token Magic Link Tidak Valid"}
            </h2>
            <p className="text-xs leading-relaxed text-slate-500">
              {errorMessage}
            </p>
          </div>

          <div className="flex flex-col justify-center gap-2 pt-2 sm:flex-row">
            <button
              type="button"
              onClick={refetch}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Coba Muat Ulang
            </button>
            <Link
              href="/carfleet/admin"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
            >
              Buka Dashboard Admin GA
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!booking) return null;

  const statusMeta =
    STATUS_STYLES[booking.status] ?? STATUS_STYLES.PENDING;
  const requesterName =
    booking.picName || booking.user?.name || "Karyawan Pemohon";
  const requesterDivision = booking.user?.divisi?.name;
  const requesterPhone = booking.contactNumber || booking.user?.phone;

  return (
    <div className="mx-auto w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg">
      {/* Header Card */}
      <div className="bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-5 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
            <KeyRound className="h-3 w-3" />
            WhatsApp Fast Approval
          </span>
          <span className="font-mono text-[11px] text-indigo-100">
            #{booking.code || booking.id.slice(0, 8).toUpperCase()}
          </span>
        </div>
        <h1 className="mt-2 text-lg font-extrabold tracking-tight sm:text-xl">
          Persetujuan Peminjaman Kendaraan
        </h1>
        <p className="mt-0.5 text-xs text-indigo-100">
          Tinjau detail pengajuan di bawah ini untuk menyetujui atau menolak
          langsung tanpa login penuh.
        </p>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        {/* Banner Konfirmasi Setelah Admin GA Menekan Approve/Reject */}
        {completedDecision && (
          <div
            className={`flex items-start gap-3 rounded-2xl border p-4 text-xs ${
              completedDecision === "APPROVED"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            {completedDecision === "APPROVED" ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            )}
            <div className="space-y-1">
              <div className="font-bold">
                {completedDecision === "APPROVED"
                  ? "Pengajuan Booking Berhasil Disetujui!"
                  : "Pengajuan Booking Telah Ditolak"}
              </div>
              <p className="leading-relaxed opacity-90">
                Status booking telah diperbarui dan notifikasi otomatis sudah
                dikirimkan ke pemohon ({requesterName}).
              </p>
            </div>
          </div>
        )}

        {/* Ringkasan Detail Booking */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
            <span className="font-bold text-slate-700">Status Pengajuan</span>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.className}`}
            >
              {statusMeta.label}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <div className="text-[11px] text-slate-400">Pemohon / PIC</div>
                <div className="font-bold text-slate-900">{requesterName}</div>
                {requesterDivision && (
                  <div className="text-[11px] text-slate-500">
                    Divisi: {requesterDivision}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <div className="text-[11px] text-slate-400">
                  Kapasitas &amp; Kontak
                </div>
                <div className="font-bold text-slate-900">
                  {booking.passengers} Penumpang
                </div>
                {requesterPhone && (
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Phone className="h-3 w-3" />
                    {requesterPhone}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2.5 sm:col-span-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              <div>
                <div className="text-[11px] text-slate-400">
                  Tujuan &amp; Keperluan
                </div>
                <div className="font-bold text-slate-900">
                  {booking.destination}
                </div>
                {booking.purpose && (
                  <div className="text-slate-600">{booking.purpose}</div>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Car className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <div className="text-[11px] text-slate-400">
                  Armada Diminta
                </div>
                <div className="font-bold text-slate-900">
                  {booking.vehicle
                    ? `${booking.vehicle.name} (${booking.vehicle.plateNumber})`
                    : "Serahkan Pilihan ke Admin GA"}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <div className="text-[11px] text-slate-400">
                  Jadwal Pemakaian
                </div>
                <div className="font-bold text-slate-900">
                  {formatDateTimeID(booking.startAt)}
                </div>
                <div className="text-slate-500">
                  s/d {formatTimeID(booking.endAt)} WIB
                </div>
              </div>
            </div>
          </div>

          {booking.note && (
            <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600">
              <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>
                <strong className="text-slate-800">Catatan Pemohon:</strong>{" "}
                {booking.note}
              </span>
            </div>
          )}

          {booking.rejectionReason && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-rose-800">
              <strong>Alasan Penolakan:</strong> {booking.rejectionReason}
            </div>
          )}
        </div>

        {/* 3. State Token Sudah Pernah Dipakai / Booking Sudah Diproses */}
        {isUsed ? (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900">
                Tautan Persetujuan Sudah Diproses
              </h2>
              <p className="text-xs text-slate-500">
                Magic link bersifat satu kali pakai. Pengajuan ini saat ini
                berstatus <strong>{statusMeta.label}</strong>.
              </p>
            </div>
            <Link
              href="/carfleet/admin"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Masuk ke Dashboard Admin GA
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          /* 4. Form Keputusan Cepat Admin GA */
          <div className="space-y-4">
            {/* Opsi Alokasi Armada / Driver jika backend mengirim daftarnya */}
            {(availableVehicles.length > 0 || availableDrivers.length > 0) && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {availableVehicles.length > 0 && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Alokasi Armada
                    </label>
                    <select
                      value={selectedVehicleId}
                      onChange={(e) => setSelectedVehicleId(e.target.value)}
                      disabled={isSubmitting}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value="">-- Pilih Armada --</option>
                      {availableVehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} ({v.plateNumber}) • {v.capacity} kursi
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {availableDrivers.length > 0 && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Tugaskan Driver (Opsional)
                    </label>
                    <select
                      value={selectedDriverId}
                      onChange={(e) => setSelectedDriverId(e.target.value)}
                      disabled={isSubmitting}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value="">Lepas Kunci / Self-Drive</option>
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

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Catatan Admin GA (Opsional)
              </label>
              <input
                type="text"
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                disabled={isSubmitting}
                placeholder="Contoh: Kunci & kartu e-toll ambil di pos GA"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Alasan Penolakan{" "}
                <span className="font-normal text-slate-400">
                  (wajib diisi jika menolak)
                </span>
              </label>
              <textarea
                rows={2}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                disabled={isSubmitting}
                placeholder="Isi alasan apabila pengajuan tidak dapat disetujui..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
              />
            </div>

            {validationError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{validationError}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => submitDecision("REJECTED")}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                Tolak Booking
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => submitDecision("APPROVED")}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Setujui Sekarang
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}