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
import { useEffect, useMemo, useState } from "react";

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
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    formatDateKey(new Date()),
  );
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

  const selectedDayAvailability = useMemo(() => {
    if (!selectedVehicleId) return null;
    return computeDayAvailability(selectedDate, intervals);
  }, [selectedVehicleId, selectedDate, intervals]);

  const handleSelectFreeSlot = (slot: TimeSlot) => {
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
        selectedVehicle={selectedVehicle}
        currentMonth={currentMonth}
        onChangeMonth={setCurrentMonth}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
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
