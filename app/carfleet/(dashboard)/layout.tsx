"use client";

import { useEffect } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./fleet-theme.css";

export default function CarfleetThemeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    const html = document.documentElement;
    const hadDark = html.classList.contains("dark");

    html.classList.remove("dark");
    html.classList.add("light", "fleet-light");

    return () => {
      html.classList.remove("light", "fleet-light");
      if (hadDark) {
        html.classList.add("dark");
      }
    };
  }, []);

  return (
    <TooltipProvider delay={150}>
      <div className="light fleet-light min-h-screen bg-slate-50/70 text-slate-900">
        {children}
      </div>
    </TooltipProvider>
  );
}