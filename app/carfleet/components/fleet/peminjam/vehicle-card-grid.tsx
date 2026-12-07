'use client';

import { useMemo, useState } from 'react';
import {
  Bike,
  Bus,
  Car,
  CheckCircle2,
  Fuel,
  Gauge,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { Vehicle } from '@/app/carfleet/types/fleet';

interface VehicleCardGridProps {
  vehicles: Vehicle[];
  isLoading: boolean;
  selectedVehicleId: string | null;
  onSelectVehicle: (vehicleId: string | null) => void;
}

type CategoryFilter = 'ALL' | 'MOBIL' | 'BUS' | 'MOTOR';

const FILTER_OPTIONS: { label: string; value: CategoryFilter }[] = [
  { label: 'Semua Armada', value: 'ALL' },
  { label: 'Mobil', value: 'MOBIL' },
  { label: 'Bus / Minibus', value: 'BUS' },
  { label: 'Motor', value: 'MOTOR' },
];

function normalizeVehicleType(type: string): CategoryFilter {
  const upper = (type || '').toUpperCase();
  if (upper === 'MOBIL' || upper === 'CAR') return 'MOBIL';
  if (upper === 'BUS') return 'BUS';
  if (upper === 'MOTOR' || upper === 'MOTORCYCLE') return 'MOTOR';
  return 'MOBIL';
}

function getVehicleIcon(type: string) {
  switch (normalizeVehicleType(type)) {
    case 'BUS':
      return Bus;
    case 'MOTOR':
      return Bike;
    default:
      return Car;
  }
}

export function VehicleCardGrid({
  vehicles,
  isLoading,
  selectedVehicleId,
  onSelectVehicle,
}: VehicleCardGridProps) {
  const [typeFilter, setTypeFilter] = useState<CategoryFilter>('ALL');

  const filteredVehicles = useMemo(() => {
    const activeOnly = vehicles.filter(
      (v) => v.activeStatus !== 'NON_ACTIVE' && (v.activeStatus as string) !== 'INACTIVE'
    );
    if (typeFilter === 'ALL') return activeOnly;
    return activeOnly.filter((v) => normalizeVehicleType(v.type) === typeFilter);
  }, [vehicles, typeFilter]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            1. Pilih Kendaraan
          </h2>
          <p className="text-xs text-slate-500">
            Pilih unit untuk melihat kalender ketersediaan dan slot jam kosong.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_OPTIONS.map((opt) => (
            <Button
              key={opt.value}
              type="button"
              size="sm"
              variant={typeFilter === opt.value ? 'default' : 'outline'}
              onClick={() => setTypeFilter(opt.value)}
              className="h-8 text-xs"
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-36 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Opsi Fleksibel: Serahkan ke Admin GA */}
          <Card
            role="button"
            tabIndex={0}
            onClick={() => onSelectVehicle(null)}
            onKeyDown={(e) => e.key === 'Enter' && onSelectVehicle(null)}
            className={cn(
              'cursor-pointer border-2 transition-all hover:border-blue-300 hover:shadow-sm',
              selectedVehicleId === null
                ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/15'
                : 'border-dashed border-slate-300 bg-white'
            )}
          >
            <CardContent className="flex h-full flex-col justify-between p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                  <Sparkles className="h-5 w-5" />
                </div>
                {selectedVehicleId === null && (
                  <CheckCircle2 className="h-5 w-5 text-blue-600" />
                )}
              </div>

              <div className="mt-3 space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Serahkan ke Admin GA
                </p>
                <p className="text-xs text-slate-500">
                  Admin GA akan pilihkan unit paling sesuai dengan jadwal &amp;
                  jumlah penumpang.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Kartu Unit Armada */}
          {filteredVehicles.map((vehicle) => {
            const Icon = getVehicleIcon(vehicle.type);
            const isSelected = selectedVehicleId === vehicle.id;
            const isMaintenance = vehicle.activeStatus === 'MAINTENANCE';

            return (
              <Card
                key={vehicle.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectVehicle(vehicle.id)}
                onKeyDown={(e) =>
                  e.key === 'Enter' && onSelectVehicle(vehicle.id)
                }
                className={cn(
                  'cursor-pointer border-2 transition-all hover:border-blue-300 hover:shadow-sm',
                  isSelected
                    ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/15'
                    : 'border-slate-200 bg-white',
                  isMaintenance && 'opacity-80'
                )}
              >
                <CardContent className="flex h-full flex-col justify-between p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={cn(
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                          isMaintenance
                            ? 'bg-rose-100 text-rose-700'
                            : isSelected
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-700'
                        )}
                      >
                        {isMaintenance ? (
                          <Wrench className="h-5 w-5" />
                        ) : (
                          <Icon className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {vehicle.name}
                        </p>
                        <p className="text-xs font-medium text-slate-500">
                          {vehicle.plateNumber}
                        </p>
                      </div>
                    </div>

                    {isSelected && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-blue-600" />
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-slate-600">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {vehicle.capacity} kursi
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Gauge className="h-3.5 w-3.5 text-slate-400" />
                        {(vehicle.currentKm ?? 0).toLocaleString('id-ID')} km
                      </span>
                      {typeof vehicle.currentFuelBar === 'number' && (
                        <span className="inline-flex items-center gap-1">
                          <Fuel className="h-3.5 w-3.5 text-slate-400" />
                          {vehicle.currentFuelBar} bar
                        </span>
                      )}
                    </div>

                    <Badge
                      variant="outline"
                      className={cn(
                        'text-[10px]',
                        isMaintenance
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : vehicle.activityStatus === 'IN_USE'
                            ? 'border-amber-200 bg-amber-50 text-amber-700'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      )}
                    >
                      {isMaintenance
                        ? 'Servis'
                        : vehicle.activityStatus === 'IN_USE'
                          ? 'Dipakai'
                          : 'Siap Pakai'}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}