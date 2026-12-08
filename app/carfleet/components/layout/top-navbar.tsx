"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AuthUser } from "../../types/fleet";
import { ROLE_LABELS, ROUTE_TITLES } from "../../config/navigation";
import { MobileSidebar } from "./app-sidebar";
import { NotificationPopover } from "./notification-popover";

interface TopNavbarProps {
  user: AuthUser | null;
  onLogout: () => Promise<void>;
}

interface ResolvedUser extends Partial<AuthUser> {
  displayUsername?: string | null;
  username?: string | null;
  picName?: string | null;
  approverName?: string | null;
  isMagicLink?: boolean;
}

function readCookieValue(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  if (!match) return null;
  const raw = match.split("=").slice(1).join("=");
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function parseStoredUser(raw: string | null): ResolvedUser | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const candidate =
      parsed.user && typeof parsed.user === "object" ? parsed.user : parsed;
    return candidate as ResolvedUser;
  } catch {
    return null;
  }
}

function resolveUserName(
  user: ResolvedUser | null,
  isMagicLink: boolean,
  isHydrated: boolean
): string {
  const name =
    user?.name?.trim() ||
    user?.displayUsername?.trim() ||
    user?.username?.trim() ||
    user?.approverName?.trim() ||
    user?.picName?.trim() ||
    (user?.email ? user.email.split("@")[0] : "");

  if (name) return name;
  if (!isHydrated) return "Memuat...";
  return isMagicLink ? "Approver (Magic Link)" : "Pengguna";
}

function getInitials(name?: string) {
  if (!name || name === "Memuat...") return "US";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export function TopNavbar({ user, onLogout }: TopNavbarProps) {
  const pathname = usePathname() ?? "";
  const pageTitle =
    ROUTE_TITLES[pathname] ?? "Sistem Peminjaman Kendaraan Sekolah";

  const [fallbackUser, setFallbackUser] = useState<ResolvedUser | null>(null);
  const [isMagicLinkSession, setIsMagicLinkSession] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const syncSessionUser = () => {
      const searchParams = new URLSearchParams(window.location.search);
      const hasMagicQuery =
        searchParams.has("token") ||
        searchParams.has("magicToken") ||
        pathname.includes("magic");

      const fromCookie =
        parseStoredUser(readCookieValue("user_data")) ||
        parseStoredUser(readCookieValue("magic_user")) ||
        parseStoredUser(readCookieValue("auth_user"));

      const fromStorage =
        parseStoredUser(window.localStorage.getItem("user_data")) ||
        parseStoredUser(window.localStorage.getItem("magic_user")) ||
        parseStoredUser(window.sessionStorage.getItem("magic_user"));

      const resolved = fromCookie || fromStorage;
      setFallbackUser(resolved);
      setIsMagicLinkSession(Boolean(hasMagicQuery || resolved?.isMagicLink));
      setIsHydrated(true);
    };

    syncSessionUser();
    window.addEventListener("storage", syncSessionUser);
    window.addEventListener("auth-user-updated", syncSessionUser);

    return () => {
      window.removeEventListener("storage", syncSessionUser);
      window.removeEventListener("auth-user-updated", syncSessionUser);
    };
  }, [pathname]);

  const effectiveUser: ResolvedUser | null = useMemo(() => {
    if (!user && !fallbackUser) return null;
    return {
      ...fallbackUser,
      ...user,
      name:
        user?.name?.trim() ||
        fallbackUser?.name?.trim() ||
        fallbackUser?.displayUsername?.trim() ||
        fallbackUser?.username?.trim() ||
        fallbackUser?.approverName?.trim() ||
        fallbackUser?.picName?.trim() ||
        undefined,
      email: user?.email || fallbackUser?.email,
      role: user?.role || fallbackUser?.role,
      image: user?.image ?? fallbackUser?.image,
      divisi: user?.divisi ?? fallbackUser?.divisi,
    };
  }, [user, fallbackUser]);

  const displayName = useMemo(
    () => resolveUserName(effectiveUser, isMagicLinkSession, isHydrated),
    [effectiveUser, isMagicLinkSession, isHydrated]
  );

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-white/95 px-4 backdrop-blur md:px-6 print:hidden">
      <div className="flex items-center gap-3">
        <MobileSidebar role={effectiveUser?.role} />
        <div>
          <h1 className="text-base font-semibold text-slate-900 md:text-lg">
            {pageTitle}
          </h1>
          <p className="hidden text-xs text-slate-500 sm:block">
            SMW PUS (Permit Utility System).
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {effectiveUser?.role && (
          <Badge
            variant="outline"
            className="hidden gap-1 border-blue-200 bg-blue-50 text-blue-700 sm:inline-flex"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {ROLE_LABELS[effectiveUser.role] ?? effectiveUser.role}
          </Badge>
        )}

        {isMagicLinkSession && (
          <Badge
            variant="outline"
            className="hidden gap-1 border-amber-200 bg-amber-50 text-amber-700 sm:inline-flex"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Magic Link
          </Badge>
        )}

        <NotificationPopover enabled={Boolean(effectiveUser)} />

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                className="flex h-9 items-center gap-2 rounded-full pl-1 pr-2"
              />
            }
          >
            <Avatar className="h-8 w-8">
              <AvatarImage
                src={effectiveUser?.image ?? undefined}
                alt={displayName}
              />
              <AvatarFallback className="bg-slate-900 text-xs text-white">
                {getInitials(displayName)}
              </AvatarFallback>
            </Avatar>
            <span className="hidden max-w-36 truncate text-sm font-medium text-slate-700 md:inline">
              {displayName}
            </span>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-semibold leading-none">
                  {displayName}
                </p>
                <p className="text-xs leading-none text-muted-foreground">
                  {effectiveUser?.email ??
                    (isMagicLinkSession ? "Sesi Magic Link" : "-")}
                </p>
                {effectiveUser?.divisi?.name && (
                  <p className="pt-1 text-[11px] text-slate-500">
                    Divisi: {effectiveUser.divisi.name}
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