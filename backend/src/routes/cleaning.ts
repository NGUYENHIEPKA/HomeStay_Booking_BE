import { Router, Response } from "express";
import { AuthenticatedRequest, requireAuth } from "../middlewares/auth";
import { listUnitsNeedingCleaning } from "../lib/data";

export const cleaningRouter = Router();

cleaningRouter.use(requireAuth);

// GET /api/cleaning: Lấy danh sách phòng cần dọn
cleaningRouter.get("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const units = await listUnitsNeedingCleaning(req.supabase!);
    return res.json({ units });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Lỗi tải danh sách dọn phòng." });
  }
});

// POST /api/cleaning/:id/cleaned: Đánh dấu đã dọn xong
cleaningRouter.post("/:id/cleaned", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const unitId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { error } = await req.supabase!
      .from("units")
      .update({ needs_cleaning: false, cleaning_updated_at: new Date().toISOString() })
      .eq("id", unitId);

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true });
  } catch (error: any) {
    return res.status(400).json({ ok: false, error: error.message });
  }
});
