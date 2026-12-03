import { Router, Response } from "express";
import { AuthenticatedRequest, requireAdmin } from "../middlewares/auth";
import { getUserFromToken } from "../lib/auth";
import { toCsv } from "../lib/csv";
import { groupGuests } from "../lib/guests";
import { BOOKING_STATUS_LABEL, type BookingStatus } from "../lib/supabase/types";
import { todayISO } from "../lib/format";

export const exportRouter = Router();

// Middleware hỗ trợ token từ query params (dành cho thẻ <a href="...&token=...">)
exportRouter.use(async (req: AuthenticatedRequest, res, next) => {
  if (!req.user && req.query.token) {
    const { user, supabase } = await getUserFromToken(req.query.token as string);
    req.user = user;
    req.supabase = supabase;
  }
  next();
});

exportRouter.use(requireAdmin);

// GET /api/export/:kind
exportRouter.get("/:kind", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const rawKind = req.params.kind;
    const kind = Array.isArray(rawKind) ? rawKind[0] : rawKind;
    const from = (req.query.from as string) || "2000-01-01";
    const to = (req.query.to as string) || "2999-12-31";
    const supabase = req.supabase!;
    const stamp = todayISO();
    let csv: string;
    let name: string;

    if (kind === "dat-phong") {
      const [{ data, error }, { data: sources }] = await Promise.all([
        supabase
          .from("bookings")
          .select("*, booking_units(units(name))")
          .gte("check_in", from)
          .lte("check_in", to)
          .order("check_in"),
        supabase.from("guest_sources").select("id, name"),
      ]);

      if (error) return res.status(500).json({ error: error.message });
      const src = new Map((sources ?? []).map((s) => [s.id, s.name]));

      type Row = {
        guest_name: string;
        phone: string | null;
        check_in: string;
        check_out: string;
        status: BookingStatus;
        agreed_price: number;
        deposit: number;
        total_guests: number;
        adults: number;
        children: number;
        source_id: string | null;
        note: string | null;
        created_at: string;
        booking_units: { units: { name: string } | null }[];
      };

      csv = toCsv(
        [
          "Khách",
          "SĐT",
          "Nhận phòng",
          "Trả phòng",
          "Chỗ ở",
          "Trạng thái",
          "Giá thỏa thuận",
          "Đã cọc",
          "Còn lại",
          "Số khách",
          "Người lớn",
          "Trẻ em",
          "Nguồn",
          "Ghi chú",
          "Ngày tạo",
        ],
        ((data ?? []) as unknown as Row[]).map((b) => [
          b.guest_name,
          b.phone,
          b.check_in,
          b.check_out,
          b.booking_units.map((u) => u.units?.name).filter(Boolean).join(" + "),
          BOOKING_STATUS_LABEL[b.status] ?? b.status,
          b.agreed_price,
          b.deposit,
          Math.max(0, b.agreed_price - b.deposit),
          b.total_guests,
          b.adults,
          b.children,
          b.source_id ? src.get(b.source_id) ?? "" : "",
          b.note,
          b.created_at.slice(0, 10),
        ])
      );
      name = `dat-phong-${stamp}.csv`;
    } else if (kind === "thu-chi") {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .gte("occurred_on", from)
        .lte("occurred_on", to)
        .order("occurred_on");

      if (error) return res.status(500).json({ error: error.message });

      csv = toCsv(
        ["Ngày", "Loại", "Hạng mục", "Số tiền", "Ghi chú"],
        (data ?? []).map((t) => [
          t.occurred_on,
          t.type === "income" ? "Thu" : "Chi",
          t.category,
          t.amount,
          t.note,
        ])
      );
      name = `thu-chi-${stamp}.csv`;
    } else if (kind === "khach") {
      const { data, error } = await supabase
        .from("bookings")
        .select("guest_name, phone, check_in, agreed_price, status")
        .neq("status", "cancelled");

      if (error) return res.status(500).json({ error: error.message });

      csv = toCsv(
        ["Khách", "SĐT", "Số lần ở", "Tổng chi tiêu", "Lần gần nhất"],
        groupGuests(data ?? []).map((g) => [g.name, g.phone, g.stays, g.total, g.lastStay])
      );
      name = `khach-quen-${stamp}.csv`;
    } else {
      return res.status(404).json({ error: "Loại dữ liệu không hợp lệ." });
    }

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
    res.setHeader("Cache-Control", "no-store");
    return res.send(csv);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});
