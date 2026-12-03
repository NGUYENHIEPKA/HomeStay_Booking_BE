"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { BookingWithUnits } from "@/lib/data";
import { setBookingStatus } from "../actions";
import { StatusBadge } from "@/components/common/StatusBadge";
import { formatDate } from "@/lib/format";

export function CheckInOutList({ bookings }: { bookings: BookingWithUnits[] }) {
  const router = useRouter();
  const [loadingId, setLoadingId] = useState<string | null>(null);

  async function handleAction(bookingId: string, status: "checked_in" | "checked_out") {
    setLoadingId(bookingId);
    await setBookingStatus(bookingId, status);
    setLoadingId(null);
    router.refresh();
  }

  if (bookings.length === 0) {
    return (
      <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-400 ring-1 ring-slate-200">
        Không có booking nào đang chờ nhận hoặc trả phòng.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {bookings.map((b) => {
        const unitNames = b.booking_units.map((bu) => bu.units?.name).filter(Boolean).join(", ");
        return (
          <div
            key={b.id}
            className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
          >
            <div className="mb-2 flex items-start justify-between gap-2">
              <div>
                <p className="font-medium text-slate-900">{b.guest_name}</p>
                <p className="text-xs text-slate-500">{unitNames || "Chưa chọn chỗ"}</p>
              </div>
              <StatusBadge status={b.status} />
            </div>
            <p className="mb-3 text-sm text-slate-600">
              {formatDate(b.check_in)} → {formatDate(b.check_out)} · {b.total_guests} khách
              {b.phone ? ` · ${b.phone}` : ""}
            </p>

            {b.status === "unconfirmed" && (
              <button
                onClick={() => handleAction(b.id, "checked_in")}
                disabled={loadingId === b.id}
                className="w-full rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
              >
                {loadingId === b.id ? "Đang xử lý..." : "Nhận phòng"}
              </button>
            )}
            {b.status === "checked_in" && (
              <button
                onClick={() => handleAction(b.id, "checked_out")}
                disabled={loadingId === b.id}
                className="w-full rounded-xl bg-slate-700 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
              >
                {loadingId === b.id ? "Đang xử lý..." : "Trả phòng"}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
