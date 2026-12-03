"use client";

import type { Unit } from "@/lib/supabase/types";
import { BOOKING_STATUS_COLOR } from "@/lib/supabase/types";
import { addDaysISO, diffDaysISO, formatDateShort } from "@/lib/format";
import type { BookingWithUnits } from "@/lib/data";
import { getVnHoliday, isRedDay, weekdayShort } from "@/lib/vn-holidays";

const LABEL_WIDTH = 108;
// 84px/ngày (trước 56px): thanh 1 đêm đủ rộng để đọc tên khách.
const DAY_WIDTH = 84;
const HALF_DAY_WIDTH = DAY_WIDTH / 2;
const ROW_HEIGHT = 46;

export function BookingGrid({
  units,
  bookings,
  windowStart,
  numDays,
  todayISO,
  onOpenNew,
  onOpenEdit,
}: {
  units: Unit[];
  bookings: BookingWithUnits[];
  windowStart: string;
  numDays: number;
  todayISO: string;
  onOpenNew: (unitId: string, dateISO: string) => void;
  onOpenEdit: (bookingId: string, anchor: { x: number; y: number }) => void;
}) {
  const days = Array.from({ length: numDays }, (_, i) => addDaysISO(windowStart, i));

  return (
    <div className="flex overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {/* Cột tên chỗ ở: khối riêng, đứng yên tuyệt đối, không nằm trong
          vùng cuộn ngang bên dưới - tránh phụ thuộc "position: sticky"
          (một số trình duyệt Android xử lý sticky trong CSS grid không ổn
          định khi vuốt ngang). */}
      <div className="flex-none" style={{ width: LABEL_WIDTH }}>
        <div
          className="sticky top-0 z-10 border-b border-r border-slate-200 bg-slate-50"
          style={{ height: ROW_HEIGHT }}
        />
        {units.map((unit) => (
          <div
            key={unit.id}
            className="flex items-center border-b border-r border-slate-200 bg-white px-2 text-xs font-medium text-slate-700"
            style={{ height: ROW_HEIGHT }}
          >
            <span className="truncate">{unit.name}</span>
          </div>
        ))}
      </div>

      {/* Phần lịch: cuộn ngang riêng, không ảnh hưởng cột tên chỗ ở.
          Mỗi ngày chia làm 2 "nửa ô" (sub-column) để thanh booking có thể
          hiện lệch nửa ngày - nhận phòng chiếm nửa sau ngày nhận, trả
          phòng chiếm nửa đầu ngày trả (giống quy ước app khách sạn: nhận
          phòng buổi chiều, trả phòng buổi sáng). */}
      <div className="min-w-0 flex-1 overflow-x-auto">
        <div
          className="relative grid"
          style={{
            gridTemplateColumns: `repeat(${numDays * 2}, ${HALF_DAY_WIDTH}px)`,
            gridTemplateRows: `${ROW_HEIGHT}px repeat(${units.length}, ${ROW_HEIGHT}px)`,
            width: numDays * DAY_WIDTH,
          }}
        >
          {/* Hàng ngày (mỗi ngày chiếm 2 nửa-ô) */}
          {days.map((day, j) => {
            const isToday = day === todayISO;
            const holiday = getVnHoliday(day);
            const red = isRedDay(day);
            // Thứ 7, Chủ nhật, ngày lễ Tết: chữ đỏ; ngày lễ có thêm nền đỏ nhạt.
            const bg = isToday ? "bg-teal-50" : holiday ? "bg-red-50" : "bg-slate-50";
            const color = red ? "text-red-600" : isToday ? "text-teal-700" : "text-slate-500";
            return (
              <div
                key={day}
                title={holiday ?? undefined}
                className={`sticky top-0 z-20 flex flex-col items-center justify-center border-b border-slate-200 text-xs leading-tight ${bg} ${color} ${
                  isToday ? "font-semibold" : ""
                }`}
                style={{ gridColumn: `${j * 2 + 1} / span 2`, gridRow: 1 }}
              >
                <span className={`text-[10px] ${red ? "font-semibold" : ""}`}>{weekdayShort(day)}</span>
                <span>{formatDateShort(day)}</span>
                {holiday && <span className="w-full truncate px-0.5 text-center text-[9px]">{holiday}</span>}
              </div>
            );
          })}

          {/* Ô nền trống - bấm để thêm booking (mỗi ngày vẫn 1 ô bấm, chiếm 2 nửa-ô) */}
          {units.map((unit, i) =>
            days.map((day, j) => (
              <button
                key={`${unit.id}-${day}`}
                type="button"
                onClick={() => onOpenNew(unit.id, day)}
                className="border-b border-r border-slate-100 hover:bg-teal-50/60"
                style={{ gridColumn: `${j * 2 + 1} / span 2`, gridRow: i + 2 }}
                aria-label={`Thêm booking ${unit.name} ${day}`}
              />
            ))
          )}

          {/* Thanh booking - lệch nửa ngày: bắt đầu từ nửa sau ngày nhận
              phòng, kết thúc ở nửa đầu ngày trả phòng. */}
          {bookings.map((booking) => {
            const rawStart = diffDaysISO(windowStart, booking.check_in);
            const rawEnd = diffDaysISO(windowStart, booking.check_out);
            const start = Math.max(0, rawStart);
            const end = Math.min(numDays, rawEnd);
            if (end <= start) return null;

            // Booking bắt đầu trước khung lịch -> thanh chạy từ mép trái;
            // trả phòng sau khung -> chạy tới mép phải (không tạo cột thừa).
            const colStart = rawStart < 0 ? 1 : start * 2 + 2;
            const colEnd = rawEnd > numDays ? numDays * 2 + 1 : end * 2 + 2;

            return booking.booking_units.map((bu) => {
              const unitIndex = units.findIndex((u) => u.id === bu.unit_id);
              if (unitIndex === -1) return null;
              return (
                <button
                  key={`${booking.id}-${bu.unit_id}`}
                  type="button"
                  onClick={(e) =>
                    onOpenEdit(booking.id, {
                      x: e.clientX,
                      y: e.clientY,
                    })
                  }
                  className={`z-10 m-0.5 flex items-center overflow-hidden rounded-lg border px-1.5 text-left text-xs font-medium shadow-sm ${BOOKING_STATUS_COLOR[booking.status]}`}
                  style={{
                    gridColumn: `${colStart} / ${colEnd}`,
                    gridRow: unitIndex + 2,
                  }}
                  title={`${booking.guest_name} (${booking.check_in} → ${booking.check_out})`}
                >
                  <span className="truncate">{booking.guest_name}</span>
                </button>
              );
            });
          })}
        </div>
      </div>
    </div>
  );
}
