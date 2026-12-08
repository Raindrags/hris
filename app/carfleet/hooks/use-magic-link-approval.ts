"use client";

import { useCallback, useEffect, useState } from "react";
import {
  MagicLinkActionResponse,
  MagicLinkBookingDetail,
  MagicLinkDecision,
  MagicLinkDecisionPayload,
  MagicLinkDriverOption,
  MagicLinkVehicleOption,
  MagicLinkVerifyResponse,
} from "@/app/carfleet/types/magic-link";

interface UseMagicLinkApprovalReturn {
  booking: MagicLinkBookingDetail | null;
  availableVehicles: MagicLinkVehicleOption[];
  availableDrivers: MagicLinkDriverOption[];
  isLoading: boolean;
  isSubmitting: boolean;
  isUsed: boolean;
  isExpired: boolean;
  errorMessage: string | null;
  validationError: string | null;
  completedDecision: MagicLinkDecision | null;
  selectedVehicleId: string;
  setSelectedVehicleId: (val: string) => void;
  selectedDriverId: string;
  setSelectedDriverId: (val: string) => void;
  rejectionReason: string;
  setRejectionReason: (val: string) => void;
  adminNote: string;
  setAdminNote: (val: string) => void;
  submitDecision: (decision: MagicLinkDecision) => Promise<boolean>;
  refetch: () => Promise<void>;
}

export function useMagicLinkApproval(token: string): UseMagicLinkApprovalReturn {
  const [booking, setBooking] = useState<MagicLinkBookingDetail | null>(null);
  const [availableVehicles, setAvailableVehicles] = useState<
    MagicLinkVehicleOption[]
  >([]);
  const [availableDrivers, setAvailableDrivers] = useState<
    MagicLinkDriverOption[]
  >([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isUsed, setIsUsed] = useState<boolean>(false);
  const [isExpired, setIsExpired] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [completedDecision, setCompletedDecision] =
    useState<MagicLinkDecision | null>(null);

  const [selectedVehicleId, setSelectedVehicleId] = useState<string>("");
  const [selectedDriverId, setSelectedDriverId] = useState<string>("");
  const [rejectionReason, setRejectionReason] = useState<string>("");
  const [adminNote, setAdminNote] = useState<string>("");

  const syncMagicSessionNavbar = useCallback(
    (data: MagicLinkVerifyResponse) => {
      if (typeof window === "undefined") return;
      const magicUserPayload = {
        id: data.approver?.id ?? "magic-approver",
        name: data.approver?.name ?? "Admin GA (Magic Link)",
        email: data.approver?.email ?? null,
        role: data.approver?.role ?? "ADMIN_GA",
        isMagicLink: true,
      };
      window.localStorage.setItem(
        "magic_user",
        JSON.stringify(magicUserPayload)
      );
      window.dispatchEvent(new Event("auth-user-updated"));
    },
    []
  );

  const fetchTokenDetail = useCallback(async () => {
    if (!token) {
      setErrorMessage("Token persetujuan tidak ditemukan di tautan.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch(
        `/api/carfleet/admin/magic-link/${encodeURIComponent(token)}`,
        {
          method: "GET",
          headers: { Accept: "application/json" },
        }
      );

      const data: MagicLinkVerifyResponse = await response.json();

      if (!response.ok && !data.booking) {
        setIsExpired(Boolean(data.isExpired));
        setIsUsed(Boolean(data.isUsed));
        setErrorMessage(
          data.message ||
            "Tautan persetujuan tidak valid atau sudah kedaluwarsa."
        );
        return;
      }

      setBooking(data.booking);
      setAvailableVehicles(data.availableVehicles ?? []);
      setAvailableDrivers(data.availableDrivers ?? []);
      setIsUsed(
        Boolean(data.isUsed) || data.booking?.status !== "PENDING"
      );
      setIsExpired(Boolean(data.isExpired));

      if (data.booking?.vehicleId) {
        setSelectedVehicleId(data.booking.vehicleId);
      }
      if (data.booking?.driverId) {
        setSelectedDriverId(data.booking.driverId);
      }

      syncMagicSessionNavbar(data);
    } catch {
      setErrorMessage(
        "Tidak dapat memuat data persetujuan. Periksa koneksi internet Anda."
      );
    } finally {
      setIsLoading(false);
    }
  }, [token, syncMagicSessionNavbar]);

  useEffect(() => {
    fetchTokenDetail();
  }, [fetchTokenDetail]);

  const submitDecision = useCallback(
    async (decision: MagicLinkDecision): Promise<boolean> => {
      if (!booking) return false;
      setValidationError(null);

      if (decision === "REJECTED" && !rejectionReason.trim()) {
        setValidationError(
          "Alasan penolakan wajib diisi sebelum menolak pengajuan booking."
        );
        return false;
      }

      if (
        decision === "APPROVED" &&
        !booking.vehicleId &&
        availableVehicles.length > 0 &&
        !selectedVehicleId
      ) {
        setValidationError(
          "Pemohon menyerahkan pilihan unit ke GA. Silakan pilih armada terlebih dahulu."
        );
        return false;
      }

      setIsSubmitting(true);

      try {
        const chosenDriver = availableDrivers.find(
          (d) => d.id === selectedDriverId
        );
        const isSwitchedVehicle =
          Boolean(booking.vehicleId) &&
          Boolean(selectedVehicleId) &&
          booking.vehicleId !== selectedVehicleId;

        const payload: MagicLinkDecisionPayload = {
          decision,
          rejectionReason:
            decision === "REJECTED" ? rejectionReason.trim() : undefined,
          vehicleId:
            decision === "APPROVED"
              ? selectedVehicleId || booking.vehicleId || null
              : undefined,
          driverId:
            decision === "APPROVED" ? selectedDriverId || null : undefined,
          driverName:
            decision === "APPROVED"
              ? chosenDriver?.name || booking.driverName || null
              : undefined,
          isPendingAlternative:
            decision === "APPROVED" ? isSwitchedVehicle : undefined,
          note: adminNote.trim() || undefined,
        };

        const response = await fetch(
          `/api/carfleet/admin/magic-link/${encodeURIComponent(token)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );

        const result: MagicLinkActionResponse = await response.json();

        if (!response.ok || !result.success) {
          setValidationError(
            result.message || "Gagal memproses keputusan booking."
          );
          return false;
        }

        if (result.booking) {
          setBooking(result.booking);
        } else {
          setBooking((prev) =>
            prev
              ? {
                  ...prev,
                  status: decision,
                  rejectionReason:
                    decision === "REJECTED" ? rejectionReason.trim() : null,
                }
              : null
          );
        }

        setIsUsed(true);
        setCompletedDecision(decision);
        return true;
      } catch {
        setValidationError(
          "Gagal mengirim keputusan ke server. Silakan coba kembali."
        );
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      adminNote,
      availableDrivers,
      availableVehicles.length,
      booking,
      rejectionReason,
      selectedDriverId,
      selectedVehicleId,
      token,
    ]
  );

  return {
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
    refetch: fetchTokenDetail,
  };
}