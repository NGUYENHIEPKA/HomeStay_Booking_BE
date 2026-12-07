import { Router, Request, Response } from "express";
import { createAdminClient } from "../lib/supabase/admin";
import { authenticateApiKey } from "../lib/integrations/auth";
import { listUnits, listOccupiedUnitIds, listOccupancyRanges } from "../lib/data";
import { addDaysISO, todayISO } from "../lib/format";

export const publicRouter = Router();

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/public/availability
publicRouter.get("/availability", async (req: Request, res: Response) => {
  try {
    const workspaceId = await authenticateApiKey(req, process.env.BOT_API_KEY, true);
    if (!workspaceId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const checkIn = (req.query.check_in as string) ?? (req.query.date as string);
    let checkOut = req.query.check_out as string | undefined;

    const admin = createAdminClient();

    // Nếu không truyền check_in thì trả về danh sách toàn bộ phòng đang hoạt động, giá niêm yết và loại phòng
    if (!checkIn) {
      const [allUnits, { data: roomTypes }] = await Promise.all([
        listUnits(admin, workspaceId),
        admin
          .from("room_types")
          .select("id, slug, ten, phu, img, alt, tien_ich, rows, luu_tru, video, sort_order")
          .eq("workspace_id", workspaceId)
          .eq("is_active", true)
          .order("sort_order", { ascending: true }),
      ]);
      const units = allUnits
        .filter((u) => u.is_active)
        .map((u) => ({
          id: u.id,
          name: u.name,
          base_price: u.base_price,
          is_active: u.is_active,
          room_type_id: u.room_type_id ?? null,
        }));
      return res.json({
        success: true,
        units,
        roomTypes: roomTypes ?? [],
        timestamp: new Date().toISOString(),
      });
    }

    if (!DATE_RE.test(checkIn)) {
      return res.status(400).json({ error: "Thiếu hoặc sai định dạng tham số check_in (yyyy-mm-dd)." });
    }

    if (!checkOut || !DATE_RE.test(checkOut)) {
      checkOut = addDaysISO(checkIn, 1);
    }

    if (checkOut <= checkIn) {
      return res.status(400).json({ error: "check_out phải sau check_in." });
    }

    const [units, occupied, { data: roomTypes }] = await Promise.all([
      listUnits(admin, workspaceId),
      listOccupiedUnitIds(admin, checkIn, checkOut, undefined, workspaceId),
      admin
        .from("room_types")
        .select("id, slug")
        .eq("workspace_id", workspaceId)
        .eq("is_active", true),
    ]);

    const slugByTypeId = new Map<string, string>();
    for (const rt of roomTypes ?? []) {
      slugByTypeId.set(rt.id, rt.slug);
    }

    const occupiedSet = new Set(occupied.map((o) => o.unitId));
    const activeUnits = units.filter((u) => u.is_active);
    const availableUnits = activeUnits
      .filter((u) => !occupiedSet.has(u.id))
      .map((u) => ({ id: u.id, name: u.name, base_price: u.base_price }));
    const allUnitsStatus = activeUnits.map((u) => ({
      id: u.id,
      name: u.name,
      base_price: u.base_price,
      available: !occupiedSet.has(u.id),
      room_type_id: u.room_type_id ?? null,
      room_type_slug: u.room_type_id ? slugByTypeId.get(u.room_type_id) ?? null : null,
    }));

    return res.json({
      success: true,
      checkIn,
      checkOut,
      availableUnits,
      units: allUnitsStatus,
      occupiedUnitsCount: occupiedSet.size,
      totalUnits: activeUnits.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// GET /api/public/occupancy
publicRouter.get("/occupancy", async (req: Request, res: Response) => {
  try {
    const workspaceId = await authenticateApiKey(req, process.env.BOT_API_KEY, true);
    if (!workspaceId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const today = todayISO();
    const from = (req.query.from as string) ?? today;
    const to = (req.query.to as string) ?? addDaysISO(from, 30);

    if (!DATE_RE.test(from) || !DATE_RE.test(to)) {
      return res.status(400).json({ error: "Sai định dạng tham số from/to (yyyy-mm-dd)." });
    }
    if (to <= from) {
      return res.status(400).json({ error: "to phải sau from." });
    }

    const admin = createAdminClient();
    const [units, ranges] = await Promise.all([
      listUnits(admin, workspaceId),
      listOccupancyRanges(admin, from, to, workspaceId),
    ]);

    const byUnit = new Map<string, { check_in: string; check_out: string }[]>();
    for (const u of units) {
      if (u.is_active) byUnit.set(u.id, []);
    }
    for (const r of ranges) {
      byUnit.get(r.unitId)?.push({ check_in: r.checkIn, check_out: r.checkOut });
    }

    const rooms = units
      .filter((u) => u.is_active)
      .map((u) => ({
        id: u.id,
        name: u.name,
        occupied_ranges: byUnit.get(u.id) ?? [],
      }));

    return res.json({
      from,
      to,
      total_rooms: rooms.length,
      rooms,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// GET /api/public/health
publicRouter.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});
