"use client";

import { useEffect, useRef } from "react";
import { X, Download, Share, ExternalLink, WifiOff, RefreshCw } from "lucide-react";
import { usePwa } from "@/lib/use-pwa";

/**
 * InstallPrompt
 *
 * Renders:
 *  1. SW update toast (bottom-right) — non-blocking, auto-dismisses after 10 s,
 *     never shown again this session once dismissed (per SW version)
 *  2. Offline banner (top) — when network drops
 *  3. Install banner (bottom) — context-aware per platform, never if already installed
 *
 * All state lives in usePwa(). Settings.tsx reads the same hook for the install card.
 */
export default function InstallPrompt() {
  const {
    isInstalled,
    platform,
    canInstall,
    isOnline,
    updateReady,
    showInstallBanner,
    promptInstall,
    applyUpdate,
    dismissUpdate,
    dismissInstallBanner,
    openInExternalBrowser,
  } = usePwa();

  // Auto-dismiss update toast after 10 s — user can still click refresh manually.
  // Clearing on unmount prevents setState-after-unmount warnings.
  const autoDismissRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (updateReady) {
      autoDismissRef.current = setTimeout(() => dismissUpdate(), 10_000);
    } else {
      if (autoDismissRef.current) {
        clearTimeout(autoDismissRef.current);
        autoDismissRef.current = null;
      }
    }
    return () => {
      if (autoDismissRef.current) clearTimeout(autoDismissRef.current);
    };
  }, [updateReady, dismissUpdate]);

  return (
    <>
      {/* ── 1. SW Update toast (bottom-right, non-blocking) ─────────────── */}
      {updateReady && (
        <div
          role="alert"
          aria-live="polite"
          className="fixed bottom-20 right-4 z-[60] flex items-center gap-3
                     px-4 py-3 text-white text-sm rounded-[var(--radius-md)] shadow-[var(--shadow-lg)]
                     animate-in slide-in-from-right-4 fade-in duration-300"
          style={{ background: "var(--color-accent)", maxWidth: "18rem" }}
        >
          <RefreshCw size={15} className="shrink-0 opacity-80" />
          <span className="flex-1 font-medium leading-tight">มีเวอร์ชันใหม่พร้อมใช้งาน</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={applyUpdate}
              className="bg-white/20 hover:bg-white/30 px-2.5 py-1 rounded-[var(--radius-md)]
                         font-semibold text-xs transition-[transform,background-color] active:scale-[0.96]"
            >
              รีเฟรช
            </button>
            <button
              onClick={dismissUpdate}
              aria-label="ปิด"
              className="p-1 opacity-70 hover:opacity-100 transition-opacity active:scale-[0.96]"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ── 2. Offline banner (top) ──────────────────────────────────────── */}
      {!isOnline && (
        <div
          role="alert"
          aria-live="polite"
          className="fixed top-0 left-0 right-0 z-[59] flex items-center gap-2
                     px-4 py-2.5 text-white text-xs font-medium shadow-[var(--shadow-md)]"
          style={{ background: "var(--color-warning)" }}
        >
          <WifiOff size={14} className="shrink-0" />
          <span>ไม่มีอินเทอร์เน็ต — ข้อมูลบางส่วนอาจไม่อัปเดต</span>
        </div>
      )}

      {/* ── 3. Install banner (bottom) — never shown when already installed */}
      {showInstallBanner && !isInstalled && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm">

          {/* LINE IAB — #06C755 is LINE's official brand green, not a system design token */}
          {platform === "line" && (
            <div className="bg-[#06C755]/10 border border-[#06C755]/40 rounded-[var(--radius-lg)] shadow-[var(--shadow-lg)] p-4
                            flex gap-3 items-start backdrop-blur">
              <img src="/icon-192x192.png" alt="Nexo" className="w-12 h-12 rounded-[var(--radius-md)] shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white leading-tight">
                  เปิดใน Browser เพื่อใช้ App
                </p>
                <p className="text-xs mt-1 leading-snug" style={{ color: "var(--color-text-muted)" }}>
                  LINE browser ไม่รองรับ PWA — กดเพื่อเปิดใน Safari หรือ Chrome
                  แล้ว app จะเปิดให้อัตโนมัติ
                </p>
                <button
                  onClick={openInExternalBrowser}
                  className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold
                             bg-[#06C755] hover:bg-[#05b34b] text-white px-3 py-1.5 rounded-[var(--radius-md)] transition-[transform,background-color] active:scale-[0.96]"
                >
                  <ExternalLink size={13} />
                  เปิดใน Browser
                </button>
              </div>
              <button
                onClick={dismissInstallBanner}
                aria-label="ปิด"
                className="shrink-0 p-1 transition-colors active:scale-[0.96]"
                style={{ color: "var(--color-text-faint)" }}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* iOS Safari */}
          {platform === "ios" && (
            <div className="rounded-[var(--radius-lg)] shadow-[var(--shadow-lg)] p-4 flex gap-3 items-start border"
              style={{ background: "var(--color-surface-raised)", borderColor: "var(--color-border)" }}>
              <img src="/icon-192x192.png" alt="Nexo" className="w-12 h-12 rounded-[var(--radius-md)] shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold leading-tight" style={{ color: "var(--color-text)" }}>
                  ติดตั้ง Nexo PMS
                </p>
                <p className="text-xs mt-1 leading-snug" style={{ color: "var(--color-text-muted)" }}>
                  แตะ{" "}
                  <span className="inline-flex items-center gap-0.5" style={{ color: "var(--color-info)" }}>
                    <Share size={11} />&nbsp;แชร์
                  </span>{" "}
                  แล้วเลือก{" "}
                  <strong style={{ color: "var(--color-text-muted)" }}>"เพิ่มบนหน้าจอโฮม"</strong>
                </p>
              </div>
              <button
                onClick={dismissInstallBanner}
                aria-label="ปิด"
                className="shrink-0 p-1 transition-colors active:scale-[0.96]"
                style={{ color: "var(--color-text-faint)" }}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Android / Desktop Chrome/Edge — native prompt available */}
          {(platform === "android" || platform === "desktop") && canInstall && (
            <div className="rounded-[var(--radius-lg)] shadow-[var(--shadow-lg)] p-4 flex gap-3 items-start border"
              style={{ background: "var(--color-surface-raised)", borderColor: "var(--color-border)" }}>
              <img src="/icon-192x192.png" alt="Nexo" className="w-12 h-12 rounded-[var(--radius-md)] shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold leading-tight" style={{ color: "var(--color-text)" }}>
                  ติดตั้ง Nexo PMS
                </p>
                <p className="text-xs mt-1" style={{ color: "var(--color-text-muted)" }}>
                  {platform === "desktop"
                    ? "ติดตั้งเป็นแอปบน desktop เพื่อเปิดได้เร็วขึ้น"
                    : "ติดตั้งเพื่อเข้าใช้งานได้เหมือน app"}
                </p>
                <button
                  onClick={promptInstall}
                  className="mt-2 flex items-center gap-1.5 text-xs font-medium
                             text-white px-3 py-1.5 rounded-[var(--radius-md)] transition-[transform,background-color] active:scale-[0.96]"
                  style={{ background: "var(--color-info)" }}
                >
                  <Download size={13} />
                  ติดตั้งเลย
                </button>
              </div>
              <button
                onClick={dismissInstallBanner}
                aria-label="ปิด"
                className="shrink-0 p-1 transition-colors active:scale-[0.96]"
                style={{ color: "var(--color-text-faint)" }}
              >
                <X size={16} />
              </button>
            </div>
          )}

        </div>
      )}
    </>
  );
}
