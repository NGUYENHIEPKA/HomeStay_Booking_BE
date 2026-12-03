import { cookies } from "next/headers";
import { DatPhongClient } from "@/features/booking";
import { apiRequest } from "@/lib/api-client";
import { addDaysISO, todayISO } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DatPhongPage(props: {
  searchParams?: Promise<{ start?: string; days?: string }>;
}) {
  const searchParams = props.searchParams ? await props.searchParams : undefined;
  const cookieStore = await cookies();
  const token = cookieStore.get("sb-access-token")?.value;

  const windowStart = searchParams?.start || addDaysISO(todayISO(), -1);
  const days = Math.min(Math.max(parseInt(searchParams?.days || "14", 10) || 14, 7), 60);

  let units = [];
  let guestSources = [];
  let bookings = [];

  try {
    const res = await apiRequest<any>(`/api/bookings?start=${windowStart}&days=${days}`, { token });
    units = res.units || [];
    guestSources = res.guestSources || [];
    bookings = res.bookings || [];
  } catch (err) {
    console.error("Lỗi tải dữ liệu đặt phòng từ Backend:", err);
  }

  return (
    <DatPhongClient
      units={units}
      guestSources={guestSources}
      bookings={bookings}
      windowStart={windowStart}
    />
  );
}
