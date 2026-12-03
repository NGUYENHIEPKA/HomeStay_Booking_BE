import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { apiRequest } from "@/lib/api-client";
import { groupGuests } from "@/lib/guests";
import { KhachQuenClient } from "@/features/guests";

export const dynamic = "force-dynamic";

export default async function KhachQuenPage() {
  const user = await getCurrentUser();
  if (!user || user.profile?.role !== "admin") redirect("/");

  const cookieStore = await cookies();
  const token = cookieStore.get("sb-access-token")?.value;

  let rows: any[] = [];
  try {
    const res = await apiRequest<{ bookings: any[] }>("/api/bookings?days=180", { token });
    rows = res.bookings || [];
  } catch (err) {
    console.error("Lỗi tải khách quen từ Backend:", err);
  }

  const guests = groupGuests(rows);
  const notes: Record<string, string[]> = {};
  for (const g of guests) notes[g.key] = [];
  for (const r of rows) {
    if (!r.note) continue;
    const g = guests.find((x) => x.name === r.guest_name.trim() || (x.phone && x.phone === r.phone));
    if (g && notes[g.key].length < 3) notes[g.key].push(`${r.check_in}: ${r.note}`);
  }

  return <KhachQuenClient guests={guests} notes={notes} />;
}
