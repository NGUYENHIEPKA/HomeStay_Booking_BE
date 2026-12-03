import { Router, Response } from "express";
import { AuthenticatedRequest, requireAuth } from "../middlewares/auth.js";
import { loadDayPlan } from "../lib/ops-data.js";
import { todayISO } from "../lib/format.js";

export const operationsRouter = Router();
operationsRouter.use(requireAuth);

// GET /api/operations/plan: Lấy kế hoạch vận hành theo ngày
operationsRouter.get("/plan", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const date = (req.query.date as string) || todayISO();
    const result = await loadDayPlan(req.supabase!, date, workspaceId);
    return res.json({
      ok: true,
      plan: {
        ...result,
        doneKeys: Array.from(result.doneKeys),
        staffNames: Object.fromEntries(result.staffNames),
      },
    });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// GET /api/operations/routines: Lấy danh sách việc định kỳ
operationsRouter.get("/routines", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const { data, error } = await req.supabase!
      .from("ops_routines")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("due_time", { nullsFirst: false });

    if (error) return res.status(500).json({ ok: false, error: error.message });
    return res.json({ ok: true, data });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/operations/routines: Tạo việc định kỳ mới
operationsRouter.post("/routines", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const { title, detail, dueTime, assignedTo, weekdays } = req.body;

    if (!title?.trim()) return res.status(400).json({ ok: false, error: "Vui lòng nhập tiêu đề." });

    const { data, error } = await req.supabase!
      .from("ops_routines")
      .insert({
        workspace_id: workspaceId,
        title: title.trim(),
        detail: detail?.trim() || null,
        due_time: dueTime || null,
        assigned_to: assignedTo || null,
        weekdays: weekdays || [0, 1, 2, 3, 4, 5, 6],
      })
      .select()
      .single();

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true, data });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// PATCH /api/operations/routines/:id/toggle: Bật / Tắt việc định kỳ
operationsRouter.patch("/routines/:id/toggle", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const id = String(req.params.id);
    const { isActive } = req.body;

    const { error } = await req.supabase!
      .from("ops_routines")
      .update({ is_active: isActive })
      .eq("id", id)
      .eq("workspace_id", workspaceId);

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/operations/task-done: Tick/bỏ tick việc đã xong
operationsRouter.post("/task-done", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const userId = req.user!.id;
    const { taskKey, taskDate, done } = req.body;

    if (!taskKey || !taskDate) return res.status(400).json({ ok: false, error: "Thiếu taskKey hoặc taskDate." });

    if (done) {
      const { error } = await (req.supabase!.from("ops_task_done") as any)
        .upsert({ workspace_id: workspaceId, task_key: taskKey, task_date: taskDate, done_by: userId, done_at: new Date().toISOString() });
      if (error) return res.status(400).json({ ok: false, error: error.message });

      // Tick "Dọn <chỗ ở>" → đánh dấu phòng đã sạch
      if (taskKey.startsWith("clean:")) {
        const unitId = taskKey.slice("clean:".length);
        await req.supabase!.from("units").update({ needs_cleaning: false, cleaning_updated_at: new Date().toISOString() }).eq("id", unitId);
      }
    } else {
      const { error } = await (req.supabase!.from("ops_task_done") as any)
        .delete().eq("task_key", taskKey).eq("task_date", taskDate).eq("workspace_id", workspaceId);
      if (error) return res.status(400).json({ ok: false, error: error.message });
    }

    return res.json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// DELETE /api/operations/routines/:id: Xóa việc định kỳ
operationsRouter.delete("/routines/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const id = String(req.params.id);

    const { error } = await req.supabase!
      .from("ops_routines")
      .delete()
      .eq("id", id)
      .eq("workspace_id", workspaceId);

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});
