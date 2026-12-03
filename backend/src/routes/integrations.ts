import { Router, Request, Response } from "express";
import { createAdminClient } from "../lib/supabase/admin";
import { authenticateApiKey } from "../lib/integrations/auth";
import {
  integrationBookingPayloadHash,
  parseIntegrationBookingInput,
} from "../lib/integrations/booking-api";
import {
  buildBookingCardRows,
  bookingCardStatusLabel,
  type BookingCardInput,
} from "../lib/integrations/booking-card";
import { getBookingById } from "../lib/data";
import { formatCurrency, formatDate, formatDateShort, todayISO } from "../lib/format";
import type { BookingWithUnits } from "../lib/data";
import { sendBookingNotification } from "../lib/notifications/index.js";

export const integrationsRouter = Router();

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Middleware xác thực API key chung cho toàn bộ integrations
integrationsRouter.use(async (req: Request, res: Response, next) => {
  const workspaceId = await authenticateApiKey(req, process.env.BOOKING_INTEGRATION_API_KEY, true);
  if (!workspaceId) {
    return res.status(401).json({ ok: false, error: "Unauthorized" });
  }
  (req as any).workspaceId = workspaceId;
  next();
});

// POST /api/integrations/bookings
integrationsRouter.post("/bookings", async (req: Request, res: Response) => {
  try {
    const workspaceId = (req as any).workspaceId;
    const parsed = parseIntegrationBookingInput(req.body);
    if (!parsed.ok) {
      return res.status(400).json({ ok: false, error: "Invalid booking input" });
    }

    const input = parsed.value;
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc("create_integration_booking", {
      p_workspace_id: workspaceId,
      p_idempotency_key: input.idempotencyKey,
      p_payload_hash: integrationBookingPayloadHash(input),
      p_guest_name: input.guestName,
      p_phone: input.phone,
      p_check_in: input.checkIn,
      p_check_out: input.checkOut,
      p_deposit: input.deposit,
      p_agreed_price: input.agreedPrice,
      p_adults: input.adults,
      p_children: input.children,
      p_unit_ids: input.unitIds,
      p_note: input.note,
    });

    if (error) {
      if (error.code === "23P01" || error.message === "integration_idempotency_payload_conflict") {
        return res.status(409).json({ ok: false, error: "Booking conflict" });
      }
      return res.status(500).json({ ok: false, error: "Unable to create booking" });
    }

    const result = data?.[0];
    if (!result) {
      return res.status(500).json({ ok: false, error: "Unable to create booking" });
    }

    // Gán nguồn khách nếu có
    if (input.sourceName) {
      const { data: source } = await supabase
        .from("guest_sources")
        .select("id")
        .eq("workspace_id", workspaceId)
        .ilike("name", input.sourceName.trim())
        .maybeSingle();

      if (source?.id) {
        await supabase
          .from("bookings")
          .update({ source_id: source.id })
          .eq("id", result.booking_id)
          .eq("workspace_id", workspaceId);
      }
    }

    // Gửi thông báo Telegram cho admin
    if (!result.idempotent_replay) {
      sendBookingNotification({
        guestName: input.guestName,
        phone: input.phone,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        adults: input.adults,
        children: input.children,
        note: input.note,
        bookingId: result.booking_id,
      }).catch(() => {});
    }

    return res.json({
      ok: true,
      bookingId: result.booking_id,
      idempotentReplay: result.idempotent_replay,
    });
  } catch (error: any) {
    return res.status(500).json({ ok: false, error: error.message });
  }
});

// GET /api/integrations/bookings/arrivals
integrationsRouter.get("/bookings/arrivals", async (req: Request, res: Response) => {
  try {
    const workspaceId = (req as any).workspaceId;
    const date = (req.query.date as string) ?? todayISO();
    if (!DATE_RE.test(date)) {
      return res.status(400).json({ ok: false, error: "Invalid date" });
    }

    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("bookings")
      .select("*, booking_units(unit_id, units(id, name))")
      .eq("workspace_id", workspaceId)
      .eq("check_in", date)
      .neq("status", "cancelled")
      .order("guest_name");

    if (error) throw error;
    const arrivals = (data as unknown as BookingWithUnits[]) ?? [];

    const items = arrivals.map((b) => {
      const deposit = Number(b.deposit) || 0;
      const agreedPrice = Number(b.agreed_price) || 0;
      const [y1, m1, d1] = b.check_in.split("-").map(Number);
      const [y2, m2, d2] = b.check_out.split("-").map(Number);
      const nights = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);

      return {
        id: b.id,
        guestName: b.guest_name,
        phone: b.phone,
        checkIn: b.check_in,
        checkOut: b.check_out,
        nights,
        units: (b.booking_units ?? []).flatMap((bu) => (bu.units ? [bu.units.name] : [])),
        adults: b.adults,
        children: b.children,
        deposit,
        agreedPrice,
        remaining: Math.max(0, agreedPrice - deposit),
        note: b.note,
        status: b.status,
      };
    });

    const lines: string[] = [
      `🔔 NHẮC LỊCH HÔM NAY ${formatDate(date)}`,
      `Có ${items.length} booking nhận phòng:`,
    ];
    items.forEach((b, i) => {
      const guests = [`${b.adults} người lớn`];
      if (b.children > 0) guests.push(`${b.children} trẻ em`);
      lines.push("");
      lines.push(`${i + 1}. ${b.guestName}${b.phone ? ` (${b.phone})` : ""}`);
      lines.push(`• Phòng: ${b.units.join(", ") || "chưa gán phòng"}`);
      lines.push(`• Ở: ${formatDateShort(b.checkIn)} → ${formatDateShort(b.checkOut)} (${b.nights} đêm)`);
      lines.push(`• Khách: ${guests.join(", ")}`);
      lines.push(
        `• Giá ${formatCurrency(b.agreedPrice)} – đã cọc ${formatCurrency(b.deposit)} – còn thu ${formatCurrency(b.remaining)}`
      );
      if (b.note) lines.push(`• Ghi chú: ${b.note}`);
    });
    lines.push("");
    lines.push("Mọi người chuẩn bị phòng nhé!");

    return res.json({
      ok: true,
      date,
      count: items.length,
      arrivals: items,
      text: items.length > 0 ? lines.join("\n") : null,
    });
  } catch (error: any) {
    return res.status(500).json({ ok: false, error: error.message });
  }
});

// GET /api/integrations/bookings/:bookingId
integrationsRouter.get("/bookings/:bookingId", async (req: Request, res: Response) => {
  try {
    const workspaceId = (req as any).workspaceId;
    const rawId = req.params.bookingId;
    const bookingId = Array.isArray(rawId) ? rawId[0] : rawId;
    const supabase = createAdminClient();
    const booking = await getBookingById(supabase, bookingId, workspaceId);

    if (!booking) {
      return res.status(404).json({ ok: false, error: "Booking not found" });
    }

    let source: string | null = null;
    if (booking.source_id) {
      const { data } = await supabase
        .from("guest_sources")
        .select("name")
        .eq("id", booking.source_id)
        .eq("workspace_id", workspaceId)
        .maybeSingle();
      source = data?.name ?? null;
    }

    return res.json({
      ok: true,
      booking: {
        id: booking.id,
        guestName: booking.guest_name,
        phone: booking.phone,
        checkIn: booking.check_in,
        checkOut: booking.check_out,
        deposit: booking.deposit,
        agreedPrice: booking.agreed_price,
        adults: booking.adults,
        children: booking.children,
        status: booking.status,
        note: booking.note,
        source,
        units: booking.booking_units.flatMap((bu) => (bu.units ? [{ id: bu.units.id, name: bu.units.name }] : [])),
      },
    });
  } catch (error: any) {
    return res.status(500).json({ ok: false, error: error.message });
  }
});

// GET /api/integrations/bookings/:bookingId/card
integrationsRouter.get("/bookings/:bookingId/card", async (req: Request, res: Response) => {
  try {
    const workspaceId = (req as any).workspaceId;
    const rawId = req.params.bookingId;
    const bookingId = Array.isArray(rawId) ? rawId[0] : rawId;
    const supabase = createAdminClient();
    const booking = await getBookingById(supabase, bookingId, workspaceId);

    if (!booking) {
      return res.status(404).json({ ok: false, error: "Booking not found" });
    }

    let sourceName: string | null = null;
    if (booking.source_id) {
      const { data } = await supabase
        .from("guest_sources")
        .select("name")
        .eq("id", booking.source_id)
        .eq("workspace_id", workspaceId)
        .maybeSingle();
      sourceName = data?.name ?? null;
    }

    const cardInput: BookingCardInput = {
      id: booking.id,
      guest_name: booking.guest_name,
      phone: booking.phone,
      check_in: booking.check_in,
      check_out: booking.check_out,
      deposit: Number(booking.deposit) || 0,
      agreed_price: Number(booking.agreed_price) || 0,
      adults: booking.adults,
      children: booking.children,
      status: booking.status,
      note: booking.note,
      unitNames: booking.booking_units.flatMap((bu) => (bu.units ? [bu.units.name] : [])),
      sourceName,
    };

    const rows = buildBookingCardRows(cardInput);
    return res.json({
      ok: true,
      card: cardInput,
      statusLabel: bookingCardStatusLabel(booking.status),
      rows,
    });
  } catch (error: any) {
    return res.status(500).json({ ok: false, error: error.message });
  }
});
