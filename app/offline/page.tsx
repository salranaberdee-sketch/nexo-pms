import type { Metadata } from "next";
import RetryButton from "./retry-button";

export const metadata: Metadata = {
  title: "ออฟไลน์อยู่ — Nexo PMS",
  robots: "noindex",
};

export default function OfflinePage() {
  return (
    <div
      className="min-h-dvh flex flex-col items-center justify-center px-6 py-12 text-center"
      style={{ background: "var(--color-canvas)" }}
    >
      {/* Logo */}
      <div
        className="size-16 rounded-[var(--radius-lg)] flex items-center justify-center mb-6 font-bold text-white text-2xl font-ibm shadow-[var(--shadow-md)]"
        style={{ background: "var(--color-accent)" }}
      >
        N
      </div>

      {/* Heading */}
      <h1
        className="text-xl font-semibold font-ibm mb-3"
        style={{ color: "var(--color-text)" }}
      >
        ไม่มีอินเทอร์เน็ต
      </h1>

      {/* Description */}
      <p
        className="text-sm leading-relaxed mb-6 max-w-xs"
        style={{ color: "var(--color-text-muted)" }}
      >
        กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตของคุณ
        แล้วลองอีกครั้ง
      </p>

      {/* Retry button */}
      <RetryButton />

      {/* Back link */}
      <a
        href="/dashboard"
        className="mt-4 text-sm font-medium transition-colors"
        style={{ color: "var(--color-text-muted)" }}
      >
        กลับไปหน้าหลัก
      </a>
    </div>
  );
}
