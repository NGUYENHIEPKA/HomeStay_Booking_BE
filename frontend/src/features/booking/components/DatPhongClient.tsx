"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { GuestSource, Unit } from "@/lib/supabase/types";
import type { BookingWithUnits } from "@/lib/data";
import { addDaysISO, formatDate, todayISO } from "@/lib/format";
import { BookingGrid } from "./BookingGrid";
import { BookingFormModal, type BookingFormInitial } from "./BookingFormModal";
import { BookingActionSheet } from "./BookingActionSheet";

const NUM_DAYS = 14;

export function DatPhongClient({
  units,
  guestSources,
  bookings,
  windowStart,
  initialOpenBookingId,
}: {
  units: Unit[];
  guestSources: GuestSource[];
  bookings: BookingWithUnits[];
  windowStart: string;
  initialOpenBookingId?: string;
}) {
  const router = useRouter();
  const [modalInitial, setModalInitial] = useState<BookingFormInitial | null>(null);
  const [actionBookingId, setActionBookingId] = useState<string | null>(() =>
    initialOpenBookingId && bookings.some((b) => b.id === initialOpenBookingId)
      ? initialOpenBookingId
      : null
  );
  const [actionAnchor, setActionAnchor] = useState<{ x: number; y: number } | null>(null);

  function goToWeek(offsetDays: number) {
    const next = addDaysISO(windowStart, offsetDays);
    router.push(`/dat-phong?start=${next}`);
  }

  function goToday() {
    router.push(`/dat-phong`);
  }

  function openNew(unitId: string, dateISO: string) {
    setModalInitial({
      checkIn: dateISO,
      checkOut: addDaysISO(dateISO, 1),
      unitIds: [unitId],
      adults: 2,
      children: 0,
      status: "unconfirmed",
    });
  }

  function openEdit(booking: BookingWithUnits) {
    setModalInitial({
      id: booking.id,
      guestName: booking.guest_name,
      phone: booking.phone ?? "",
      checkIn: booking.check_in,
      checkOut: booking.check_out,
      deposit: booking.deposit,
      agreedPrice: booking.agreed_price,
      adults: booking.adults,
      children: booking.children,
      sourceId: booking.source_id,
      note: booking.note ?? "",
      status: booking.status,
      unitIds: booking.booking_units.map((bu) => bu.unit_id),
    });
  }

  function openNewBlank() {
    setModalInitial({
      checkIn: todayISO(),
      checkOut: addDaysISO(todayISO(), 1),
      unitIds: [],
      adults: 2,
      children: 0,
      status: "unconfirmed",
    });
  }

  const actionBooking = bookings.find((b) => b.id === actionBookingId) ?? null;

  return (
    <div className="p-4">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-lg font-semibold text-slate-900">Đặt phòng</h1>
        <button
          onClick={() => goToWeek(-7)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600"
        >
          ← Tuần trước
        </button>
        <button
          onClick={goToday}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600"
        >
          Hôm nay
        </button>
        <button
          onClick={() => goToWeek(7)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600"
        >
          Tuần sau →
        </button>
      </div>

      <p className="mb-3 text-sm text-slate-500">
        {formatDate(windowStart)} – {formatDate(addDaysISO(windowStart, NUM_DAYS - 1))}
      </p>

      <BookingGrid
        units={units}
        bookings={bookings}
        windowStart={windowStart}
        numDays={NUM_DAYS}
        todayISO={todayISO()}
        onOpenNew={openNew}
        onOpenEdit={(bookingId, anchor) => {
          setActionBookingId(bookingId);
          setActionAnchor(anchor);
        }}
      />

      <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500">
        <LegendDot colorClass="bg-amber-100 border-amber-300" label="Chưa nhận phòng" />
        <LegendDot colorClass="bg-emerald-100 border-emerald-300" label="Đã nhận phòng" />
        <LegendDot colorClass="bg-slate-200 border-slate-300" label="Đã trả phòng" />
        <LegendDot colorClass="bg-red-100 border-red-300" label="Đã huỷ" />
      </div>

      <button
        onClick={openNewBlank}
        className="fixed bottom-24 right-4 flex h-14 w-14 items-center justify-center rounded-full bg-teal-600 text-3xl text-white shadow-lg md:bottom-8 md:right-8"
        aria-label="Thêm booking"
      >
        +
      </button>

      {actionBooking && (
        <BookingActionSheet
          booking={actionBooking}
          anchor={actionAnchor}
          onClose={() => {
            setActionBookingId(null);
            setActionAnchor(null);
          }}
          onEdit={() => {
            openEdit(actionBooking);
            setActionBookingId(null);
            setActionAnchor(null);
          }}
        />
      )}

      {modalInitial && (
        <BookingFormModal
          units={units}
          guestSources={guestSources}
          initial={modalInitial}
          onClose={() => setModalInitial(null)}
        />
      )}
    </div>
  );
}

function LegendDot({ colorClass, label }: { colorClass: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-3 w-3 rounded border ${colorClass}`} />
      {label}
    </span>
  );
}
