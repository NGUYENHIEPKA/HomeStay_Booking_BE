import { Router, Response } from "express";
import { AuthenticatedRequest, requireAuth } from "../middlewares/auth";
import { listUnits, listGuestSources, listBookingsInRange, getBookingById, listOccupiedUnitIds } from "../lib/data";
import { addDaysISO, todayISO, formatDate } from "../lib/format";
import { sendPushToAll } from "../lib/push";
import { friendlyBookingDbError } from "../lib/db-errors";
import type { BookingStatus } from "../lib/supabase/types";

export const bookingsRouter = Router();

bookingsRouter.use(requireAuth);

function validate(input: any): string | null {
  if (!input.guestName?.trim()) return "Vui lòng nhập họ tên khách.";
  if (!input.checkIn || !input.checkOut) return "Vui lòng chọn ngày nhận và trả phòng.";
  if (input.checkOut <= input.checkIn) return "Ngày trả phòng phải sau ngày nhận phòng.";
  if (!input.unitIds || input.unitIds.length === 0) return "Vui lòng chọn ít nhất một chỗ ở.";
  if (input.adults < 1) return "Số người lớn phải từ 1 trở lên.";
  return null;
}

// GET /api/bookings: Lấy danh sách booking và thông tin phòng
bookingsRouter.get("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const supabase = req.supabase!;
    const start = (req.query.start as string) || addDaysISO(todayISO(), -1);
    const days = parseInt((req.query.days as string) || "14", 10);
    const end = addDaysISO(start, days);

    const [units, guestSources, bookings] = await Promise.all([
      listUnits(supabase),
      listGuestSources(supabase),
      listBookingsInRange(supabase, start, end),
    ]);

    return res.json({ units, guestSources, bookings, windowStart: start, windowEnd: end });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Lỗi tải danh sách đặt phòng." });
  }
});

// GET /api/bookings/:id
bookingsRouter.get("/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const bookingId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const booking = await getBookingById(req.supabase!, bookingId);
    if (!booking) return res.status(404).json({ error: "Không tìm thấy đặt phòng." });
    return res.json(booking);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// POST /api/bookings: Tạo booking mới
bookingsRouter.post("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const input = req.body;
    const validationError = validate(input);
    if (validationError) return res.status(400).json({ ok: false, error: validationError });

    const supabase = req.supabase!;
    const { data: booking, error: insertError } = await supabase
      .from("bookings")
      .insert({
        guest_name: input.guestName.trim(),
        phone: input.phone?.trim() || null,
        check_in: input.checkIn,
        check_out: input.checkOut,
        deposit: input.deposit ?? 0,
        agreed_price: input.agreedPrice ?? 0,
        adults: input.adults ?? 1,
        children: input.children ?? 0,
        source_id: input.sourceId || null,
        note: input.note?.trim() || null,
        status: input.status,
      })
      .select("id")
      .single();

    if (insertError) {
      return res.status(400).json({ ok: false, error: insertError.message });
    }

    const bookingUnits = input.unitIds.map((unitId: string) => ({
      booking_id: booking.id,
      unit_id: unitId,
    }));
    const { error: unitsError } = await supabase.from("booking_units").insert(bookingUnits);

    if (unitsError) {
      await supabase.from("bookings").delete().eq("id", booking.id);
      return res.status(400).json({ ok: false, error: unitsError.message });
    }

    // Gửi push notification ngầm
    if (req.user?.profile?.workspace_id) {
      sendPushToAll(req.user.profile.workspace_id, {
        title: "Đặt phòng mới",
        body: `${input.guestName} - ${formatDate(input.checkIn)} đến ${formatDate(input.checkOut)}`,
        url: "/dat-phong",
      }).catch(() => {});
    }

    return res.json({ ok: true, bookingId: booking.id });
  } catch (error: any) {
    return res.status(400).json({ ok: false, error: error.message || "Không thể tạo đặt phòng." });
  }
});

// PUT /api/bookings/:id: Cập nhật booking
bookingsRouter.put("/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const bookingId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const input = req.body;
    const validationError = validate(input);
    if (validationError) return res.status(400).json({ ok: false, error: validationError });

    const supabase = req.supabase!;
    const { error: updateError } = await supabase
      .from("bookings")
      .update({
        guest_name: input.guestName.trim(),
        phone: input.phone?.trim() || null,
        check_in: input.checkIn,
        check_out: input.checkOut,
        deposit: input.deposit ?? 0,
        agreed_price: input.agreedPrice ?? 0,
        adults: input.adults ?? 1,
        children: input.children ?? 0,
        source_id: input.sourceId || null,
        note: input.note?.trim() || null,
        status: input.status,
      })
      .eq("id", bookingId);

    if (updateError) {
      return res.status(400).json({ ok: false, error: updateError.message });
    }

    await supabase.from("booking_units").delete().eq("booking_id", bookingId);
    const bookingUnits = input.unitIds.map((unitId: string) => ({
      booking_id: bookingId,
      unit_id: unitId,
    }));
    await supabase.from("booking_units").insert(bookingUnits);

    return res.json({ ok: true });
  } catch (error: any) {
    return res.status(400).json({ ok: false, error: error.message });
  }
});

// PATCH /api/bookings/:id/status: Chỉ cập nhật trạng thái booking
bookingsRouter.patch("/:id/status", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const bookingId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { status } = req.body;
    if (!status) return res.status(400).json({ ok: false, error: "Thiếu trạng thái." });

    const { error } = await req.supabase!
      .from("bookings")
      .update({ status })
      .eq("id", bookingId);

    if (error) return res.status(400).json({ ok: false, error: error.message });
    revalidateBookingPaths();
    return res.json({ ok: true });
  } catch (error: any) {
    return res.status(400).json({ ok: false, error: error.message });
  }
});

function revalidateBookingPaths() {} // placeholder

// DELETE /api/bookings/:id
bookingsRouter.delete("/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const bookingId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { error } = await req.supabase!.from("bookings").delete().eq("id", bookingId);
    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true });
  } catch (error: any) {
    return res.status(400).json({ ok: false, error: error.message });
  }
});
