export interface GuestBookingRow {
  guest_name: string;
  phone: string | null;
  check_in: string;
  agreed_price: number;
  status: string;
}

export interface GuestGroup {
  key: string;
  name: string;
  phone: string | null;
  stays: number;
  total: number;
  lastStay: string;
}

function normPhone(p: string | null): string {
  return (p ?? "").replace(/[^\d]/g, "").replace(/^84/, "0");
}

// Gom booking thành khách: ưu tiên theo số điện thoại; không có SĐT thì theo tên.
// Booking nhập từ lịch Airbnb/Booking.com ("Khách ngoài ...") không tính là khách quen.
export function groupGuests(rows: GuestBookingRow[]): GuestGroup[] {
  const map = new Map<string, GuestGroup>();
  for (const r of rows) {
    if (r.status === "cancelled" || r.guest_name.startsWith("Khách ngoài")) continue;
    const phone = normPhone(r.phone);
    const key = phone.length >= 8 ? `p:${phone}` : `n:${r.guest_name.trim().toLowerCase()}`;
    const g = map.get(key);
    if (!g) {
      map.set(key, { key, name: r.guest_name.trim(), phone: r.phone, stays: 1, total: r.agreed_price, lastStay: r.check_in });
    } else {
      g.stays++;
      g.total += r.agreed_price;
      if (r.check_in > g.lastStay) {
        g.lastStay = r.check_in;
        g.name = r.guest_name.trim();
        if (r.phone) g.phone = r.phone;
      }
    }
  }
  return [...map.values()].sort((a, b) => b.stays - a.stays || b.lastStay.localeCompare(a.lastStay));
}
