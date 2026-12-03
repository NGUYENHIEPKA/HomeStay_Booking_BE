"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import type { BookingStatus } from "@/lib/supabase/types";
import { setBookingStatus, deleteBooking } from "../actions";
import type { BookingWithUnits } from "@/lib/data";

export function BookingActionSheet({
  booking,
  anchor,
  onClose,
  onEdit,
}: {
  booking: BookingWithUnits;
  anchor: { x: number; y: number } | null;
  onClose: () => void;
  onEdit: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>(() =>
    anchor
      ? { position: "fixed", top: anchor.y, left: anchor.x, visibility: "hidden" }
      : {}
  );

  // Neo bảng chọn nhanh ngay sát vị trí vừa bấm (thay vì luôn hiện giữa màn
  // hình), đồng thời tránh tràn ra ngoài mép trên/dưới/trái/phải màn hình.
  useLayoutEffect(() => {
    if (!anchor || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const margin = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = anchor.x - rect.width / 2;
    left = Math.min(Math.max(left, margin), Math.max(margin, vw - rect.width - margin));

    let top = anchor.y + 14;
    if (top + rect.height > vh - margin) {
      top = anchor.y - rect.height - 14;
    }
    top = Math.min(Math.max(top, margin), Math.max(margin, vh - rect.height - margin));

    setStyle({ position: "fixed", top, left, visibility: "visible" });
  }, [anchor]);

  async function handleStatus(next: BookingStatus) {
    setBusy(true);
    await setBookingStatus(booking.id, next);
    setBusy(false);
    router.refresh();
    onClose();
  }

  async function handleDelete() {
    if (!confirm(`Xoá booking của "${booking.guest_name}"? Hành động này không thể hoàn tác.`)) {
      return;
    }
    setBusy(true);
    await deleteBooking(booking.id);
    setBusy(false);
    router.refresh();
    onClose();
  }

  const unitNames = booking.booking_units.map((bu) => bu.units?.name).filter(Boolean).join(", ");

  return (
    <div className="fixed inset-0 z-50 bg-black/30" onClick={onClose}>
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        style={style}
        className={`w-64 overflow-hidden rounded-2xl bg-white shadow-xl ${
          anchor ? "" : "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        }`}
      >
        <div className="border-b border-slate-100 px-4 py-3">
          <p className="font-semibold text-slate-900">{booking.guest_name}</p>
          <p className="text-xs text-slate-500">{unitNames || "Chưa chọn chỗ"}</p>
        </div>

        <div className="divide-y divide-slate-100">
          <button
            type="button"
            onClick={onEdit}
            className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-slate-700 hover:bg-slate-50"
          >
            <span className="text-lg">✏️</span> Sửa booking
          </button>

          {booking.status === "unconfirmed" && (
            <button
              type="button"
              onClick={() => handleStatus("checked_in")}
              disabled={busy}
              className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-emerald-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <span className="text-lg">🔑</span> Nhận phòng
            </button>
          )}

          {booking.status === "checked_in" && (
            <button
              type="button"
              onClick={() => handleStatus("checked_out")}
              disabled={busy}
              className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <span className="text-lg">🚪</span> Trả phòng
            </button>
          )}

          {booking.status !== "cancelled" && booking.status !== "checked_out" && (
            <button
              type="button"
              onClick={() => handleStatus("cancelled")}
              disabled={busy}
              className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-amber-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <span className="text-lg">🚫</span> Huỷ đặt phòng
            </button>
          )}

          <button
            type="button"
            onClick={handleDelete}
            disabled={busy}
            className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-red-600 hover:bg-slate-50 disabled:opacity-60"
          >
            <span className="text-lg">🗑️</span> Xoá
          </button>
        </div>

        <div className="border-t border-slate-100 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-600"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
