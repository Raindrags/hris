'use client';

import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Loader2,
  MapPin,
  Send,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { DayAvailability, Vehicle } from '@/app/carfleet/types/fleet';
import { useCreateBooking } from '@/app/carfleet/hooks/fleet/fleet/use-booking-mutations';
import { hasTimeConflict, timeToMinutes } from '@/app/carfleet/lib/fleet-calendar';

interface BookingFormProps {
  selectedVehicle: Vehicle | null;
  selectedDate: string;
  startTime: string;
  endTime: string;
  onChangeStartTime: (val: string) => void;
  onChangeEndTime: (val: string) => void;
  dayAvailability: DayAvailability | null;
  onSuccess: () => void;
}

export function BookingForm({
  selectedVehicle,
  selectedDate,
  startTime,
  endTime,
  onChangeStartTime,
  onChangeEndTime,
  dayAvailability,
  onSuccess,
}: BookingFormProps) {
  const { createBooking, isSubmitting } = useCreateBooking();

  const [destination, setDestination] = useState('');
  const [purpose, setPurpose] = useState('');
  const [passengerCount, setPassengerCount] = useState(2);
  const [needDriver, setNeedDriver] = useState(true);
  const [allowRideShare, setAllowRideShare] = useState(true);
  const [notes, setNotes] = useState('');

  const isInvalidTimeRange = useMemo(
    () => timeToMinutes(endTime) <= timeToMinutes(startTime),
    [startTime, endTime]
  );

  const conflict = useMemo(() => {
    if (!selectedVehicle || !dayAvailability) return null;
    return hasTimeConflict(dayAvailability.busySlots, startTime, endTime);
  }, [selectedVehicle, dayAvailability, startTime, endTime]);

  const isOverCapacity =
    selectedVehicle !== null && passengerCount > selectedVehicle.capacity;

  const isMaintenance = selectedVehicle?.activeStatus === 'MAINTENANCE';

  const canSubmit =
    !isSubmitting &&
    !isInvalidTimeRange &&
    !conflict &&
    !isOverCapacity &&
    !isMaintenance &&
    destination.trim().length > 0 &&
    purpose.trim().length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    try {
      await createBooking({
        vehicleId: selectedVehicle?.id ?? null,
        startAt: new Date(`${selectedDate}T${startTime}:00`).toISOString(),
        endAt: new Date(`${selectedDate}T${endTime}:00`).toISOString(),
        destination: destination.trim(),
        purpose: purpose.trim(),
        passengerCount,
        needDriver,
        allowRideShare,
        notes: notes.trim() || undefined,
      });

      toast.success('Pengajuan booking berhasil dikirim!', {
        description:
          'Notifikasi & Magic Link persetujuan telah diteruskan ke Admin GA.',
      });

      setDestination('');
      setPurpose('');
      setNotes('');
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal mengirim pengajuan booking'
      );
    }
  };

  return (
    <Card>
      <CardHeader className="border-b pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarClock className="h-4 w-4 text-blue-600" />
          3. Form Pengajuan Booking
        </CardTitle>
      </CardHeader>

      <CardContent className="pt-5">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Peringatan Real-Time */}
          {isMaintenance && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Kendaraan Sedang Maintenance</AlertTitle>
              <AlertDescription>
                Unit ini sedang dalam perawatan. Pilih armada lain atau opsi
                Serahkan ke Admin GA.
              </AlertDescription>
            </Alert>
          )}

          {conflict && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Jadwal Bentrok</AlertTitle>
              <AlertDescription>
                Jam yang dipilih bertabrakan dengan jadwal{' '}
                <strong>{conflict.title}</strong>. Klik salah satu pill{' '}
                <strong>Slot Jam Kosong</strong> di kalender atas.
              </AlertDescription>
            </Alert>
          )}

          {isInvalidTimeRange && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Jam kembali harus lebih akhir daripada jam berangkat.
              </AlertDescription>
            </Alert>
          )}

          {isOverCapacity && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Jumlah penumpang ({passengerCount}) melebihi kapasitas{' '}
                {selectedVehicle?.name} ({selectedVehicle?.capacity} kursi).
              </AlertDescription>
            </Alert>
          )}

          {/* Baris 1: Tanggal & Jam */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Tanggal Peminjaman</Label>
              <Input value={selectedDate} readOnly className="bg-slate-50" />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="startTime">Jam Berangkat</Label>
              <Input
                id="startTime"
                type="time"
                value={startTime}
                onChange={(e) => onChangeStartTime(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="endTime">Estimasi Jam Kembali</Label>
              <Input
                id="endTime"
                type="time"
                value={endTime}
                onChange={(e) => onChangeEndTime(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Baris 2: Tujuan & Jumlah Penumpang */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="destination" className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                Lokasi Tujuan
              </Label>
              <Input
                id="destination"
                placeholder="Contoh: Dinas Pendidikan Kota Medan"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="passengerCount"
                className="flex items-center gap-1.5"
              >
                <Users className="h-3.5 w-3.5 text-slate-400" />
                Jumlah Penumpang
              </Label>
              <Input
                id="passengerCount"
                type="number"
                min={1}
                max={selectedVehicle?.capacity ?? 50}
                value={passengerCount}
                onChange={(e) =>
                  setPassengerCount(Math.max(1, Number(e.target.value) || 1))
                }
                required
              />
            </div>
          </div>

          {/* Baris 3: Keperluan & Catatan */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="purpose">Keperluan Dinas</Label>
              <Input
                id="purpose"
                placeholder="Contoh: Rapat koordinasi akreditasi sekolah"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">Catatan Tambahan (Opsional)</Label>
              <Textarea
                id="notes"
                rows={1}
                placeholder="Contoh: Membawa berkas & proyektor"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          {/* Opsi Switch: Butuh Driver & Izinkan Ride Share */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border bg-slate-50/70 p-4 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="needDriver" className="text-sm font-medium">
                  Butuh Driver Sekolah
                </Label>
                <p className="text-xs text-slate-500">
                  Matikan jika kamu mengemudi sendiri (lepas kunci).
                </p>
              </div>
              <Switch
                id="needDriver"
                checked={needDriver}
                onCheckedChange={setNeedDriver}
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="allowRideShare" className="text-sm font-medium">
                  Buka Bursa Ride Share
                </Label>
                <p className="text-xs text-slate-500">
                  Izinkan rekan satu arah menumpang jika ada kursi kosong.
                </p>
              </div>
              <Switch
                id="allowRideShare"
                checked={allowRideShare}
                onCheckedChange={setAllowRideShare}
              />
            </div>
          </div>

          {/* Tombol Aksi Utama */}
          <div className="flex flex-col items-stretch justify-between gap-3 border-t pt-4 sm:flex-row sm:items-center">
            <p className="text-xs text-slate-500">
              Unit terpilih:{' '}
              <strong className="text-slate-800">
                {selectedVehicle
                  ? `${selectedVehicle.name} (${selectedVehicle.plateNumber})`
                  : 'Serahkan ke Admin GA'}
              </strong>
            </p>

            <Button
              type="submit"
              size="lg"
              disabled={!canSubmit}
              className="gap-2 bg-blue-600 hover:bg-blue-700"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Mengirim Pengajuan...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Booking Sekarang
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}