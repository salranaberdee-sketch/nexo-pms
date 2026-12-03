"use client";

export default function RetryButton() {
  return (
    <button
      onClick={() => window.location.reload()}
      className="px-6 py-2.5 text-sm font-medium text-white rounded-[var(--radius-md)] transition-[transform,background-color] active:scale-[0.96] shadow-[var(--shadow-sm)]"
      style={{ background: "var(--color-accent)" }}
    >
      ลองอีกครั้ง
    </button>
  );
}
