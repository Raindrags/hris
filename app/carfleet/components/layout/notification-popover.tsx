"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  Info,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { AppNotification, NotificationType } from "../../types/fleet";
import { useNotifications } from "../../hooks/use-notifications";

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case "BOOKING_OVERDUE":
      return <AlertTriangle className="h-4 w-4 text-rose-600" />;
    case "BOOKING_RETURN_REMINDER":
    case "BOOKING_EXTEND_REQUEST":
      return <Clock className="h-4 w-4 text-amber-600" />;
    case "RIDESHARE_CANCELLED":
    case "BOOKING_CANCELLED":
    case "BOOKING_REJECTED":
    case "BOOKING_EXTEND_REJECTED":
      return <XCircle className="h-4 w-4 text-rose-600" />;
    case "BOOKING_APPROVED":
    case "BOOKING_EXTEND_APPROVED":
    case "BOOKING_RETURN_REPORTED":
      return <CheckCircle2 className="h-4 w-4 text-emerald-600" />;
    default:
      return <Info className="h-4 w-4 text-blue-600" />;
  }
}

export function NotificationPopover({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { notifications, unreadCount, markAsRead, markAllAsRead } =
    useNotifications(enabled);

  const handleSelect = async (item: AppNotification) => {
    if (!item.isRead) {
      await markAsRead(item.id);
    }
    setOpen(false);
    if (item.actionUrl) {
      router.push(item.actionUrl);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label="Notifikasi"
          />
        }
      >
        <Bell className="h-5 w-5 text-slate-600" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-semibold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 p-0 sm:w-96">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">Notifikasi</span>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="text-xs">
                {unreadCount} baru
              </Badge>
            )}
          </div>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-blue-600 hover:text-blue-700"
              onClick={markAllAsRead}
            >
              <CheckCheck className="mr-1 h-3.5 w-3.5" />
              Tandai dibaca
            </Button>
          )}
        </div>

        <Separator />

        <ScrollArea className="h-80">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-sm text-muted-foreground">
              <Bell className="mb-2 h-8 w-8 opacity-30" />
              <p>Belum ada notifikasi</p>
            </div>
          ) : (
            <div className="divide-y">
              {notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item)}
                  className={cn(
                    "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50",
                    !item.isRead && "bg-blue-50/50",
                  )}
                >
                  <div className="mt-0.5 shrink-0">
                    {getNotificationIcon(item.type)}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {item.title}
                      </p>
                      {!item.isRead && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                      )}
                    </div>
                    <p className="line-clamp-2 text-xs text-slate-600">
                      {item.message}
                    </p>
                    <p
                      suppressHydrationWarning
                      className="text-[11px] text-slate-400"
                    >
                      {new Date(item.createdAt).toLocaleString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}