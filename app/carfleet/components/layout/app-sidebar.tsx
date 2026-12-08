"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CarFront, ChevronLeft, ChevronRight, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Role } from "../../types/fleet";
import { SIDEBAR_NAV_GROUPS } from "../../config/navigation";

interface SidebarNavListProps {
  role?: Role;
  collapsed?: boolean;
  onNavigate?: () => void;
}

function SidebarNavList({ role, collapsed, onNavigate }: SidebarNavListProps) {
  const pathname = usePathname() ?? "";
  const activeRole: Role = role ?? "USER";

  return (
    <nav className="space-y-5 px-3 py-4">
      {SIDEBAR_NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter((item) =>
          item.roles.includes(activeRole),
        );
        if (visibleItems.length === 0) return null;

        return (
          <div key={group.label} className="space-y-1">
            {!collapsed && (
              <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.label}
              </p>
            )}
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? pathname === item.href
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

              const linkClassName = cn(
                "flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                collapsed && "justify-center px-2",
                isActive
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              );

              if (collapsed) {
                return (
                  <Tooltip key={item.href}>
                    <TooltipTrigger
                      render={
                        <Link
                          href={item.href}
                          onClick={onNavigate}
                          aria-label={item.title}
                          className={linkClassName}
                        />
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                    </TooltipTrigger>
                    <TooltipContent side="right">{item.title}</TooltipContent>
                  </Tooltip>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={linkClassName}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.title}</span>
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

interface AppSidebarProps {
  role?: Role;
  collapsed: boolean;
  onToggle: () => void;
}

export function AppSidebar({ role, collapsed, onToggle }: AppSidebarProps) {
  const homeHref =
    role === "DRIVER"
      ? "/carfleet/driver"
      : role === "ADMIN_GA" || role === "ADMIN"
        ? "/carfleet/admin"
        : "/carfleet/peminjam";

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col border-r bg-white transition-all duration-200 md:flex print:hidden",
        collapsed ? "w-16" : "w-64",
      )}
    >
      <div
        className={cn(
          "flex h-16 items-center border-b px-3",
          collapsed ? "justify-center" : "justify-between",
        )}
      >
        <Link
          href={homeHref}
          className={cn(
            "flex items-center gap-2.5 overflow-hidden",
            collapsed && "justify-center",
          )}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
            <CarFront className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">
                HRIS Fleet
              </p>
              <p className="truncate text-[11px] text-slate-500">
                Manajemen Kendaraan
              </p>
            </div>
          )}
        </Link>

        {!collapsed && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-slate-500"
            onClick={onToggle}
            aria-label="Perkecil sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        )}
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <SidebarNavList role={role} collapsed={collapsed} />
      </ScrollArea>

      {collapsed && (
        <div className="flex justify-center border-t p-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-slate-500"
            onClick={onToggle}
            aria-label="Perbesar sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </aside>
  );
}

export function MobileSidebar({ role }: { role?: Role }) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Buka menu navigasi"
          />
        }
      >
        <Menu className="h-5 w-5" />
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-0">
        <SheetHeader className="border-b px-4 py-4 text-left">
          <SheetTitle className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <CarFront className="h-4 w-4" />
            </span>
            <span>HRIS Fleet</span>
          </SheetTitle>
        </SheetHeader>
        <ScrollArea className="h-[calc(100vh-4.5rem)]">
          <SidebarNavList role={role} onNavigate={() => setOpen(false)} />
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}