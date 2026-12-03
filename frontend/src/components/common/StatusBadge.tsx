import { BOOKING_STATUS_COLOR, BOOKING_STATUS_LABEL, type BookingStatus } from "@/lib/supabase/types";

export function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${BOOKING_STATUS_COLOR[status]}`}
    >
      {BOOKING_STATUS_LABEL[status]}
    </span>
  );
}
