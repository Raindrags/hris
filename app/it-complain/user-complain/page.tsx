"use client";

import React, { Suspense, useEffect, useCallback } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useComplaint } from "./hooks/complain";
import { ComplaintForm } from "./components/complain-form";
import { HistoryList } from "./components/HistoryList";

function UserComplainContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const tabParam = searchParams.get("tab");
  const confirmTicketId = searchParams.get("confirm");

  const complaintState = useComplaint();

  // Otomatis pindah ke tab "history" jika URL mengandung ?tab=history atau ?confirm=<id>
  useEffect(() => {
    if (tabParam === "history" || confirmTicketId) {
      complaintState.setActiveTab("history");
    }
  }, [tabParam, confirmTicketId, complaintState.setActiveTab]);

  // Bersihkan parameter ?confirm=... setelah modal otomatis terbuka agar tidak terbuka ulang saat ditutup
  const handleAutoOpenHandled = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("confirm");
    if (!params.get("tab")) {
      params.set("tab", "history");
    }
    const nextQuery = params.toString();
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
      scroll: false,
    });
  }, [searchParams, router, pathname]);

  return (
    <div className="w-full font-mono">
      {/* HEADER MECHA */}
      <div className="flex items-end justify-between mb-8 pb-4 border-b-2 border-slate-500 relative">
        <div className="absolute -bottom-[2px] left-8 w-48 h-[2px] bg-slate-800"></div>
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-slate-800 tracking-widest uppercase flex items-center">
            <span className="text-emerald-600 mr-4">{"//"}</span> IT_HELPDESK
          </h1>
          <p className="text-slate-500 text-xs md:text-sm font-bold tracking-widest uppercase mt-2">
            Terminal Pelaporan Kendala IT & Permintaan Pengecekan CCTV
          </p>
        </div>
      </div>

      {/* TAB NAVIGASI */}
      <div className="flex space-x-4 mb-6">
        <button
          type="button"
          onClick={() => complaintState.setActiveTab("form")}
          className={`px-6 py-2.5 font-bold text-xs md:text-sm uppercase tracking-widest transition-all border-2 cursor-pointer ${
            complaintState.activeTab === "form"
              ? "bg-slate-800 text-white border-slate-800 shadow-md"
              : "bg-transparent text-slate-500 border-slate-400 hover:border-slate-700 hover:text-slate-800"
          }`}
        >
          FORM_PENGAJUAN
        </button>

        <button
          type="button"
          onClick={() => complaintState.setActiveTab("history")}
          className={`px-6 py-2.5 font-bold text-xs md:text-sm uppercase tracking-widest transition-all border-2 cursor-pointer flex items-center space-x-2 ${
            complaintState.activeTab === "history"
              ? "bg-slate-800 text-white border-slate-800 shadow-md"
              : "bg-transparent text-slate-500 border-slate-400 hover:border-slate-700 hover:text-slate-800"
          }`}
        >
          <span>HISTORI_TIKET</span>
          {complaintState.history.length > 0 && (
            <span className="px-2 py-0.5 text-[10px] bg-emerald-600 text-white font-black">
              {complaintState.history.length}
            </span>
          )}
        </button>
      </div>

      {/* PANEL UTAMA */}
      <div
        className="bg-[#eef1f5] border-2 border-slate-400 p-6 md:p-8 relative shadow-xl"
        style={{
          clipPath:
            "polygon(0 0, 100% 0, 100% calc(100% - 30px), calc(100% - 30px) 100%, 0 100%, 0 30px)",
        }}
      >
        <div className="absolute top-0 left-0 w-8 h-8 bg-slate-800 flex items-center justify-center">
          <div className="w-2 h-2 bg-emerald-500 animate-pulse"></div>
        </div>

        <div className="mt-2">
          {complaintState.activeTab === "form" ? (
            <ComplaintForm
              formType={complaintState.formType}
              setFormType={complaintState.setFormType}
              userIdentity={complaintState.userIdentity}
              itData={complaintState.itData}
              setItData={complaintState.setItData}
              cctvData={complaintState.cctvData}
              setCctvData={complaintState.setCctvData}
              onSubmit={complaintState.submitComplaint}
              isSubmitting={complaintState.isSubmitting}
            />
          ) : (
            <HistoryList
              history={complaintState.history}
              onConfirm={complaintState.confirmComplaint}
              autoOpenTicketId={confirmTicketId}
              onAutoOpenHandled={handleAutoOpenHandled}
            />
          )}
        </div>
      </div>

      {/* MODAL NOTIFIKASI SUBMIT / KONFIRMASI */}
      {complaintState.isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
          <div
            className="bg-[#eef1f5] border-2 border-slate-800 p-6 max-w-md w-full relative shadow-[0_0_40px_rgba(0,0,0,0.5)]"
            style={{
              clipPath:
                "polygon(0 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%, 0 20px)",
            }}
          >
            <h3 className="text-lg font-black text-slate-800 mb-4 uppercase tracking-widest border-b-2 border-slate-300 pb-2">
              SYS_NOTIFICATION
            </h3>
            <p className="text-xs md:text-sm text-slate-700 leading-relaxed mb-6">
              {complaintState.modalMessage}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => complaintState.setIsModalOpen(false)}
                className="px-6 py-2 bg-slate-800 text-white text-xs font-bold uppercase tracking-widest hover:bg-slate-700 transition-colors cursor-pointer"
                style={{
                  clipPath:
                    "polygon(0 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%)",
                }}
              >
                MENGERTI
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function UserComplainPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full py-20 text-center font-mono text-xs font-bold uppercase tracking-widest text-slate-500">
          MEMUAT MODUL IT_HELPDESK...
        </div>
      }
    >
      <UserComplainContent />
    </Suspense>
  );
}
