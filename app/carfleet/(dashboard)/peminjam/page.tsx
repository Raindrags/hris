"use client";

import { AvailabilityCalendar } from "@/app/carfleet/components/fleet/peminjam/availability-calendar";
import { BookingForm } from "@/app/carfleet/components/fleet/peminjam/booking-form";
import { VehicleCardGrid } from "@/app/carfleet/components/fleet/peminjam/vehicle-card-grid";
import { useVehicleAvailability } from "@/app/carfleet/hooks/fleet/use-vehicle-availability";
import { useVehicles } from "@/app/carfleet/hooks/fleet/use-vehicles";
import {
  computeDayAvailability,
  formatDateKey,
  formatMonthParam,
} from "@/app/carfleet/lib/fleet-calendar";
import { TimeSlot } from "@/app/carfleet/types/fleet";
import { type ComponentProps, useEffect, useMemo, useState } from "react";

type CalendarSelectedVehicle = ComponentProps<
  typeof AvailabilityCalendar
>["selectedVehicle"];

function getNextRoundedTime(now: Date): string {
  const totalMinutes = now.getHours() * 60 + now.getMinutes();
  const rounded = Math.ceil((totalMinutes + 5) / 30) * 30;
  const clamped = Math.min(rounded, 23 * 60 + 30);
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export default function PeminjamBookingPage() {
  const { vehicles, isLoading: isLoadingVehicles } = useVehicles();

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(
    null,
  );
  const [hasAutoSelected, setHasAutoSelected] = useState(false);

  const [currentMonth, setCurrentMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("12:00");

  // Pilih otomatis kendaraan pertama yang aktif agar kalender langsung informatif
  useEffect(() => {
    if (!hasAutoSelected && vehicles.length > 0) {
      const firstReady = vehicles.find((v) => v.activeStatus === "ACTIVE");
      if (firstReady) {
        setSelectedVehicleId(firstReady.id);
      }
      setHasAutoSelected(true);
    }
  }, [vehicles, hasAutoSelected]);

  const monthParam = useMemo(
    () => formatMonthParam(currentMonth),
    [currentMonth],
  );

  const {
    intervals,
    isLoading: isLoadingCalendar,
    refresh: refreshCalendar,
  } = useVehicleAvailability(selectedVehicleId, monthParam);

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) ?? null,
    [vehicles, selectedVehicleId],
  );

  // Salin ke object literal anonim agar memiliki implicit index signature bagi VehicleSummary
  const calendarSelectedVehicle = useMemo<CalendarSelectedVehicle>(() => {
    if (!selectedVehicle) return null;
    return { ...selectedVehicle };
  }, [selectedVehicle]);

  const selectedDayAvailability = useMemo(() => {
    if (!selectedVehicleId || !selectedDate) return null;
    return computeDayAvailability(selectedDate, intervals);
  }, [selectedVehicleId, selectedDate, intervals]);

  const handleChangeMonth = (nextMonth: Date) => {
    const now = new Date();
    const minMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const normalizedNext = new Date(
      nextMonth.getFullYear(),
      nextMonth.getMonth(),
      1,
    );
    if (normalizedNext < minMonth) return;
    setCurrentMonth(normalizedNext);
  };

  const handleSelectDate = (dateKey: string) => {
    const now = new Date();
    const todayKey = formatDateKey(now);
    if (!dateKey || dateKey < todayKey) return;

    setSelectedDate(dateKey);

    // Jika memilih hari ini dan jam berangkat default sudah terlewat, sesuaikan otomatis
    if (dateKey === todayKey) {
      const startMs = new Date(`${dateKey}T${startTime}:00`).getTime();
      if (startMs < now.getTime()) {
        const nextStart = getNextRoundedTime(now);
        setStartTime(nextStart);
        if (endTime <= nextStart) {
          const [hh] = nextStart.split(":").map(Number);
          const nextEndHour = Math.min(23, hh + 2);
          setEndTime(`${String(nextEndHour).padStart(2, "0")}:00`);
        }
      }
    }
  };

  const handleSelectFreeSlot = (slot: TimeSlot) => {
    const now = new Date();
    const todayKey = formatDateKey(now);

    if (selectedDate === todayKey) {
      const slotStartMs = new Date(`${selectedDate}T${slot.start}:00`).getTime();
      if (slotStartMs < now.getTime()) {
        const nextStart = getNextRoundedTime(now);
        setStartTime(nextStart < slot.end ? nextStart : slot.start);
        setEndTime(slot.end);
        return;
      }
    }

    setStartTime(slot.start);
    setEndTime(slot.end);
  };

  return (
    <div className="space-y-6">
      <VehicleCardGrid
        vehicles={vehicles}
        isLoading={isLoadingVehicles}
        selectedVehicleId={selectedVehicleId}
        onSelectVehicle={setSelectedVehicleId}
      />

      <AvailabilityCalendar
        selectedVehicle={calendarSelectedVehicle}
        currentMonth={currentMonth}
        onChangeMonth={handleChangeMonth}
        selectedDate={selectedDate}
        onSelectDate={handleSelectDate}
        intervals={intervals}
        isLoading={isLoadingCalendar}
        startTime={startTime}
        endTime={endTime}
        onSelectFreeSlot={handleSelectFreeSlot}
      />

      <BookingForm
        selectedVehicle={selectedVehicle}
        selectedDate={selectedDate}
        startTime={startTime}
        endTime={endTime}
        onChangeStartTime={setStartTime}
        onChangeEndTime={setEndTime}
        dayAvailability={selectedDayAvailability}
        onSuccess={refreshCalendar}
      />
    </div>
  );
}