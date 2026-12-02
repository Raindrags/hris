'use client';

import { usePathname } from 'next/navigation';
import { LogOut, ShieldCheck } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AuthUser } from '../../types/fleet';
import { ROLE_LABELS, ROUTE_TITLES } from '../../config/navigation';
import { MobileSidebar } from './app-sidebar';
import { NotificationPopover } from './notification-popover';

interface TopNavbarProps {
  user: AuthUser | null;
  onLogout: () => Promise<void>;
}

function getInitials(name?: string) {
  if (!name) return 'US';
  return name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export function TopNavbar({ user, onLogout }: TopNavbarProps) {
  const pathname = usePathname();
  const pageTitle = ROUTE_TITLES[pathname] ?? 'Manajemen Kendaraan';

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-white/95 px-4 backdrop-blur md:px-6 print:hidden">
      <div className="flex items-center gap-3">
        <MobileSidebar role={user?.role} />
        <div>
          <h1 className="text-base font-semibold text-slate-900 md:text-lg">
            {pageTitle}
          </h1>
          <p className="hidden text-xs text-slate-500 sm:block">
            HRIS Sekolah / Modul Kendaraan
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {user?.role && (
          <Badge
            variant="outline"
            className="hidden gap-1 border-blue-200 bg-blue-50 text-blue-700 sm:inline-flex"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {ROLE_LABELS[user.role]}
          </Badge>
        )}

        <NotificationPopover enabled={Boolean(user)} />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="flex h-9 items-center gap-2 rounded-full pl-1 pr-2"
            >
              <Avatar className="h-8 w-8">
                <AvatarImage src={user?.image ?? undefined} alt={user?.name} />
                <AvatarFallback className="bg-slate-900 text-xs text-white">
                  {getInitials(user?.name)}
                </AvatarFallback>
              </Avatar>
              <span className="hidden max-w-32 truncate text-sm font-medium text-slate-700 md:inline">
                {user?.name ?? 'Memuat...'}
              </span>
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-semibold leading-none">
                  {user?.name ?? '-'}
                </p>
                <p className="text-xs leading-none text-muted-foreground">
                  {user?.email ?? '-'}
                </p>
                {user?.divisi?.name && (
                  <p className="pt-1 text-[11px] text-slate-500">
                    Divisi: {user.divisi.name}
                  </p>
                )}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onLogout}
              className="cursor-pointer text-rose-600 focus:text-rose-600"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}