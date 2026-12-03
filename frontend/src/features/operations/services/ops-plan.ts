import { addDaysISO, formatDateShort } from "@/lib/format";

// Bộ não của "trợ lý vận hành hằng ngày". Hàm thuần (không gọi database, không
// gọi AI trả phí): nhận danh sách booking + chỗ ở + việc lặp lại, trả về danh
// sách việc cần làm trong 1 ngày và bản tin tóm tắt cho chủ nhà. Tách riêng
// như vậy để chạy được ở cả trang web lẫn cron, và test được bằng dữ liệu giả.

export interface PlanBooking {
  id: string;
  guest_name: string;
  phone: string | null;
  check_in: string;
  check_out: string;
  status: "unconfirmed" | "checked_in" | "checked_out" | "cancelled";
  adults: number;
  children: number;
  total_guests: number;
  deposit: number;
  note: string | null;
  units: { id: string; name: string }[];
}

export interface PlanUnit {
  id: string;
  name: string;
  needs_cleaning: boolean;
}

export interface PlanRoutine {
  id: string;
  title: string;
  detail: string | null;
  due_time: string | null;
  assigned_to: string | null;
  weekdays: number[];
  is_active: boolean;
}

export type TaskCategory = "don_phong" | "don_khach" | "tra_phong" | "an_uong" | "lieu" | "viec_lap";

export interface PlanTask {
  key: string;
  title: string;
  detail?: string;
  dueTime?: string; // HH:MM
  category: TaskCategory;
  urgent: boolean;
  autoDone: boolean; // app tự biết đã xong (vd phòng đã dọn)
  assignedTo: string | null; // id tài khoản được giao (chỉ với việc lặp lại)
  unitId?: string; // với việc dọn phòng
}

export interface DayPlan {
  date: string;
  tasks: PlanTask[];
  warnings: string[];
  briefing: string;
  stats: {
    arrivals: number;
    arrivalGuests: number;
    departures: number;
    unitsToClean: number;
    dinnerGuests: number;
    breakfastGuests: number;
  };
}

const isTent = (name: string) => /^lều/i.test(name.trim());

function weekdayOf(dateISO: string): number {
  const [y, m, d] = dateISO.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function unitNames(b: PlanBooking): string {
  return b.units.map((u) => u.name).join(", ") || "chưa chọn chỗ";
}

function guestText(b: PlanBooking): string {
  return b.children > 0
    ? `${b.total_guests} khách (${b.adults} lớn, ${b.children} trẻ em)`
    : `${b.total_guests} khách`;
}

function active(b: PlanBooking): boolean {
  return b.status !== "cancelled";
}

export function buildDayPlan(input: {
  date: string;
  bookings: PlanBooking[];
  units: PlanUnit[];
  routines: PlanRoutine[];
  // Homestay có phục vụ bữa sáng / bữa tối cho khách không (cấu hình theo từng homestay).
  options?: { breakfast: boolean; dinner: boolean };
}): DayPlan {
  const { date } = input;
  const serveBreakfast = input.options?.breakfast ?? false;
  const serveDinner = input.options?.dinner ?? false;
  const bookings = input.bookings.filter(active);
  const tasks: PlanTask[] = [];
  const warnings: string[] = [];

  const arrivals = bookings.filter((b) => b.check_in === date);
  const departures = bookings.filter((b) => b.check_out === date);
  // Khách ngủ đêm nay (đã nhận hoặc sắp nhận phòng, chưa đến ngày trả).
  const stayingTonight = bookings.filter((b) => b.check_in <= date && b.check_out > date);
  // Khách ăn sáng hôm nay: đã ngủ đêm qua (kể cả khách trả phòng sáng nay).
  const breakfastBookings = bookings.filter((b) => b.check_in < date && b.check_out >= date);

  const arrivingUnitIds = new Set(arrivals.flatMap((b) => b.units.map((u) => u.id)));
  const unitById = new Map(input.units.map((u) => [u.id, u]));

  // 1) Tiễn khách + dọn phòng sau khi trả
  const cleanedFromDeparture = new Set<string>();
  for (const b of departures) {
    tasks.push({
      key: `checkout:${b.id}`,
      title: `Tiễn khách ${b.guest_name}, kiểm tra phòng`,
      detail: `${unitNames(b)} · ${guestText(b)} · trả phòng trước 11:00`,
      dueTime: "11:00",
      category: "tra_phong",
      urgent: false,
      autoDone: b.status === "checked_out",
      assignedTo: null,
    });

    for (const u of b.units) {
      cleanedFromDeparture.add(u.id);
      const unit = unitById.get(u.id);
      const hasArrival = arrivingUnitIds.has(u.id);
      tasks.push({
        key: `clean:${u.id}`,
        title: `Dọn ${u.name}`,
        detail: hasArrival
          ? "Có khách nhận phòng chiều nay - phải dọn xong trước 14:00"
          : `Sau khi khách ${b.guest_name} trả phòng`,
        dueTime: hasArrival ? "13:30" : "13:00",
        category: "don_phong",
        urgent: hasArrival,
        autoDone: b.status === "checked_out" && unit ? !unit.needs_cleaning : false,
        assignedTo: null,
        unitId: u.id,
      });
    }
  }

  // 2) Chỗ còn tồn "cần dọn" từ trước (không thuộc khách trả hôm nay)
  for (const unit of input.units) {
    if (!unit.needs_cleaning || cleanedFromDeparture.has(unit.id)) continue;
    const hasArrival = arrivingUnitIds.has(unit.id);
    tasks.push({
      key: `clean:${unit.id}`,
      title: `Dọn ${unit.name}`,
      detail: hasArrival
        ? "Còn tồn từ trước và hôm nay có khách nhận phòng - dọn trước 14:00"
        : "Còn tồn từ trước, chưa dọn",
      dueTime: hasArrival ? "13:30" : undefined,
      category: "don_phong",
      urgent: hasArrival,
      autoDone: false,
      assignedTo: null,
      unitId: unit.id,
    });
  }

  // 3) Đón khách
  for (const b of arrivals) {
    const lines = [`${unitNames(b)} · ${guestText(b)}`];
    if (b.phone) lines.push(`SĐT ${b.phone}`);
    if (b.note?.trim()) lines.push(`Ghi chú: ${b.note.trim()}`);
    tasks.push({
      key: `prep:${b.id}`,
      title: `Chuẩn bị đón khách ${b.guest_name}`,
      detail: lines.join(" · "),
      dueTime: "13:30",
      category: "don_khach",
      urgent: false,
      autoDone: b.status === "checked_in",
      assignedTo: null,
    });

    const tents = b.units.filter((u) => isTent(u.name));
    if (tents.length > 0) {
      tasks.push({
        key: `tent:${b.id}`,
        title: `Chuẩn bị ${tents.map((t) => t.name).join(", ")} cho ${b.guest_name}`,
        detail: "Dựng/kiểm tra lều, nệm, chăn gối, đèn",
        dueTime: "13:00",
        category: "lieu",
        urgent: false,
        autoDone: false,
        assignedTo: null,
      });
    }
  }

  // 4) Ăn uống
  const breakfastGuests = serveBreakfast
    ? breakfastBookings.reduce((s, b) => s + b.total_guests, 0)
    : 0;
  const breakfastKids = breakfastBookings.reduce((s, b) => s + b.children, 0);
  if (breakfastGuests > 0) {
    tasks.push({
      key: "breakfast",
      title: `Bữa sáng cho ${breakfastGuests} khách`,
      detail:
        (breakfastKids > 0 ? `Trong đó ${breakfastKids} trẻ em · ` : "") +
        `${breakfastBookings.length} nhóm · phục vụ từ 6:30`,
      dueTime: "06:00",
      category: "an_uong",
      urgent: false,
      autoDone: false,
      assignedTo: null,
    });
  }

  const dinnerGuests = serveDinner
    ? stayingTonight.reduce((s, b) => s + b.total_guests, 0)
    : 0;
  const dinnerKids = stayingTonight.reduce((s, b) => s + b.children, 0);
  if (dinnerGuests > 0) {
    const extras = stayingTonight
      .filter((b) => b.note?.trim())
      .map((b) => `${b.guest_name}: ${b.note!.trim()}`);
    tasks.push({
      key: "dinner-bbq",
      title: `Chuẩn bị bữa tối cho ${dinnerGuests} khách`,
      detail:
        `${stayingTonight.length} nhóm` +
        (dinnerKids > 0 ? ` · ${dinnerKids} trẻ em` : "") +
        (extras.length > 0 ? ` · Lưu ý: ${extras.join("; ")}` : ""),
      dueTime: "16:00",
      category: "an_uong",
      urgent: false,
      autoDone: false,
      assignedTo: null,
    });
  }

  // 5) Việc lặp lại do admin đặt
  const weekday = weekdayOf(date);
  for (const r of input.routines) {
    if (!r.is_active || !r.weekdays.includes(weekday)) continue;
    tasks.push({
      key: `routine:${r.id}`,
      title: r.title,
      detail: r.detail ?? undefined,
      dueTime: r.due_time ?? undefined,
      category: "viec_lap",
      urgent: false,
      autoDone: false,
      assignedTo: r.assigned_to,
    });
  }

  // 6) Cảnh báo cho chủ nhà
  for (const b of input.bookings.filter(active)) {
    if (b.check_out < date && (b.status === "unconfirmed" || b.status === "checked_in")) {
      warnings.push(
        `Booking "${b.guest_name}" (${unitNames(b)}) trả phòng ngày ${formatDateShort(b.check_out)} nhưng chưa đóng - cần chuyển sang "Đã trả phòng" hoặc huỷ.`
      );
    }
  }
  for (const b of arrivals) {
    if (b.deposit <= 0) {
      warnings.push(`Khách "${b.guest_name}" nhận phòng hôm nay nhưng chưa ghi tiền cọc.`);
    }
    if (b.units.length === 0) {
      warnings.push(`Khách "${b.guest_name}" nhận phòng hôm nay nhưng chưa chọn chỗ ở.`);
    }
  }

  // Sắp xếp: việc gấp trước, rồi theo giờ, việc không có giờ xuống cuối.
  tasks.sort((a, b) => {
    if (a.urgent !== b.urgent) return a.urgent ? -1 : 1;
    const ta = a.dueTime ?? "99:99";
    const tb = b.dueTime ?? "99:99";
    if (ta !== tb) return ta < tb ? -1 : 1;
    return a.title.localeCompare(b.title, "vi");
  });

  const arrivalGuests = arrivals.reduce((s, b) => s + b.total_guests, 0);
  const cleanTasks = tasks.filter((t) => t.category === "don_phong");
  const unitsToClean = cleanTasks.filter((t) => !t.autoDone).length;

  const stats = {
    arrivals: arrivals.length,
    arrivalGuests,
    departures: departures.length,
    unitsToClean,
    dinnerGuests,
    breakfastGuests,
  };

  return { date, tasks, warnings, briefing: buildBriefing(date, input.bookings, tasks, stats), stats };
}

function buildBriefing(
  date: string,
  allBookings: PlanBooking[],
  tasks: PlanTask[],
  stats: DayPlan["stats"]
): string {
  const parts: string[] = [];
  const arrivalNames = allBookings
    .filter((b) => active(b) && b.check_in === date)
    .map((b) => `${b.guest_name} (${unitNamesShort(b)})`);

  if (stats.arrivals > 0) {
    parts.push(
      `Đón ${stats.arrivals} nhóm / ${stats.arrivalGuests} khách: ${arrivalNames.join("; ")}.`
    );
  } else {
    parts.push("Hôm nay không có khách nhận phòng.");
  }
  if (stats.departures > 0) parts.push(`Tiễn ${stats.departures} nhóm trả phòng.`);

  const mustClean = tasks.filter((t) => t.category === "don_phong" && !t.autoDone);
  if (mustClean.length > 0) {
    const urgent = mustClean.filter((t) => t.urgent);
    parts.push(
      `Cần dọn ${mustClean.length} chỗ: ${mustClean.map((t) => t.title.replace(/^Dọn /, "")).join(", ")}` +
        (urgent.length > 0 ? ` (gấp: ${urgent.map((t) => t.title.replace(/^Dọn /, "")).join(", ")} - có khách đến chiều nay)` : "") +
        "."
    );
  }
  if (stats.breakfastGuests > 0) parts.push(`Sáng nay ${stats.breakfastGuests} khách ăn sáng.`);
  if (stats.dinnerGuests > 0) parts.push(`Tối nay ${stats.dinnerGuests} khách ăn tối.`);

  const tomorrow = addDaysISO(date, 1);
  const tomorrowArrivals = allBookings.filter((b) => active(b) && b.check_in === tomorrow);
  if (tomorrowArrivals.length > 0) {
    parts.push(
      `Ngày mai có ${tomorrowArrivals.length} nhóm / ${tomorrowArrivals.reduce((s, b) => s + b.total_guests, 0)} khách nhận phòng.`
    );
  }
  return parts.join(" ");
}

function unitNamesShort(b: PlanBooking): string {
  return b.units.map((u) => u.name).join(", ") || "chưa chọn chỗ";
}

// Giờ hiện tại theo giờ Việt Nam, dạng HH:MM, để đánh dấu việc trễ hạn.
export function nowHHMMVN(): string {
  const vn = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return vn.toISOString().slice(11, 16);
}
