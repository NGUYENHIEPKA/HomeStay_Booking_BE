import { Router, Response } from "express";
import { AuthenticatedRequest, requireAuth, requireRole } from "../middlewares/auth.js";
import { listUnits, listGuestSources } from "../lib/data.js";
import { detectOtaConflicts } from "../lib/conflicts.js";

export const systemRouter = Router();
systemRouter.use(requireAuth);

// GET /api/system/units: Danh sách tất cả các phòng
systemRouter.get("/units", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const units = await listUnits(req.supabase!, workspaceId);
    return res.json({ ok: true, data: units });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/system/units: Tạo phòng mới (Admin)
systemRouter.post("/units", requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const { name, basePrice, sortOrder } = req.body;

    if (!name?.trim()) return res.status(400).json({ ok: false, error: "Vui lòng nhập tên chỗ ở." });

    const { data, error } = await (req.supabase!
      .from("units") as any)
      .insert({
        workspace_id: workspaceId,
        name: name.trim(),
        base_price: Number(basePrice) || 0,
        sort_order: Number(sortOrder) || 0,
      })
      .select()
      .single();

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true, data });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// PATCH /api/system/units/:id: Sửa thông tin phòng (Admin)
systemRouter.patch("/units/:id", requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const id = String(req.params.id);
    const { name, basePrice, isActive, sortOrder } = req.body;

    const updates: Record<string, any> = {};
    if (name !== undefined) updates.name = name.trim();
    if (basePrice !== undefined) updates.base_price = Number(basePrice);
    if (isActive !== undefined) updates.is_active = Boolean(isActive);
    if (sortOrder !== undefined) updates.sort_order = Number(sortOrder);

    const { error } = await (req.supabase!
      .from("units") as any)
      .update(updates)
      .eq("id", id)
      .eq("workspace_id", workspaceId);

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// GET /api/system/guest-sources: Danh sách nguồn khách
systemRouter.get("/guest-sources", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const sources = await listGuestSources(req.supabase!);
    return res.json({ ok: true, data: sources });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/system/guest-sources: Thêm nguồn khách mới (Admin)
systemRouter.post("/guest-sources", requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const { name, sortOrder } = req.body;

    if (!name?.trim()) return res.status(400).json({ ok: false, error: "Vui lòng nhập tên nguồn khách." });

    const { data, error } = await (req.supabase!
      .from("guest_sources") as any)
      .insert({
        workspace_id: workspaceId,
        name: name.trim(),
        sort_order: Number(sortOrder) || 0,
      })
      .select()
      .single();

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true, data });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// GET /api/system/conflicts: Phát hiện trùng lịch phòng
systemRouter.get("/conflicts", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const conflicts = await detectOtaConflicts(workspaceId);
    return res.json({ ok: true, data: conflicts });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

