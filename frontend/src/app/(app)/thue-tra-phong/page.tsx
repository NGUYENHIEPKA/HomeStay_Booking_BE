import { cookies } from "next/headers";
import { CheckInOutList } from "@/features/booking";
import { apiRequest } from "@/lib/api-client";

export const dynamic = "force-dynamic";

export default async function ThueTraPhongPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("sb-access-token")?.value;

  let bookings = [];
  try {
    const res = await apiRequest<{ bookings: any[] }>("/api/bookings?days=30", { token });
    bookings = res.bookings || [];
  } catch (err) {
    console.error("Lỗi tải danh sách thuê trả phòng từ Backend:", err);
  }

  return <CheckInOutList bookings={bookings} />;
}
