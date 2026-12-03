import { Router, Request, Response } from "express";
import cron from "node-cron";
import { createAdminClient } from "../lib/supabase/admin";
import { syncAllUnits } from "../lib/ota-sync";
import { sendMorningBriefing } from "../lib/ops-morning";
import { loadDayPlan } from "../lib/ops-data";
import { sendPushToAll } from "../lib/push";
import { addDaysISO, todayISO } from "../lib/format";
import { nowHHMMVN } from "../lib/ops-plan";

export const cronRouter = Router();

// Middleware kiểm tra CRON_SECRET (cho phép cả Authorization Bearer và ?secret=)
function checkCronAuth(req: Request, res: Response, next: () => void) {
  const expectedSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.authorization;
  const querySecret = req.query.secret as string | undefined;

  if (
    !expectedSecret ||
    (authHeader !== `Bearer ${expectedSecret}` && querySecret !== expectedSecret)
  ) {
    return res.status(401).json({ error: "Không có quyền truy cập cron." });
  }
  next();
}

// GET /api/cron/dong-bo-ical
cronRouter.get("/dong-bo-ical", checkCronAuth, async (_req: Request, res: Response) => {
  try {
    const results = await syncAllUnits();
    return res.json({ ok: true, results });
  } catch (error: any) {
    return res.status(500).json({ ok: false, error: error.message });
  }
});

// GET /api/cron/nhac-nho-hang-ngay
cronRouter.get("/nhac-nho-hang-ngay", checkCronAuth, async (_req: Request, res: Response) => {
  try {
    const today = todayISO();
    const admin = createAdminClient();
    const { data: workspaces } = await admin.from("workspaces").select("id");
    const results: Record<string, unknown> = {};

    for (const ws of workspaces ?? []) {
      try {
        results[ws.id] = await sendMorningBriefing(admin, today, ws.id);
      } catch (err: any) {
        results[ws.id] = { error: err?.message || String(err) };
      }
    }
    return res.json({ ok: true, date: today, workspaces: Object.keys(results).length, results });
  } catch (error: any) {
    return res.status(500).json({ ok: false, error: error.message });
  }
});

type Mode = "sang" | "trua" | "chieu" | "toi";

const WINDOWS: Record<Mode, { from: string; to: string }> = {
  sang: { from: "06:30", to: "09:30" },
  trua: { from: "10:30", to: "12:30" },
  chieu: { from: "12:30", to: "14:30" },
  toi: { from: "16:30", to: "19:30" },
};

// GET /api/cron/nhac-viec
cronRouter.get("/nhac-viec", async (req: Request, res: Response) => {
  try {
    const mode = req.query.mode as Mode | undefined;
    if (!mode || !(mode in WINDOWS)) {
      return res.status(400).json({ error: "mode phải là sang, trua, chieu hoặc toi." });
    }

    const now = nowHHMMVN();
    const win = WINDOWS[mode];
    if (now < win.from || now > win.to) {
      return res.json({ ok: true, skipped: "ngoài khung giờ", now });
    }

    const supabase = createAdminClient();
    const today = todayISO();
    const { data: workspaces } = await supabase.from("workspaces").select("id");
    const results: Record<string, unknown> = {};

    for (const ws of workspaces ?? []) {
      try {
        results[ws.id] = await runForWorkspace(supabase, ws.id, mode, today);
      } catch (err: any) {
        results[ws.id] = { error: err?.message || String(err) };
      }
    }

    return res.json({ ok: true, mode, workspaces: Object.keys(results).length, results });
  } catch (error: any) {
    return res.status(500).json({ ok: false, error: error.message });
  }
});

async function runForWorkspace(
  supabase: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  mode: Mode,
  today: string
) {
  if (mode === "sang") {
    return await sendMorningBriefing(supabase, today, workspaceId);
  }

  const markKey = `reminder:${mode}`;
  const { data: already, error: markErr } = await supabase
    .from("ops_task_done")
    .select("task_key")
    .eq("workspace_id", workspaceId)
    .eq("task_key", markKey)
    .eq("task_date", today)
    .maybeSingle();

  if (markErr) throw markErr;
  if (already) return { skipped: "đã gửi hôm nay" };

  const { plan, doneKeys } = await loadDayPlan(supabase, today, workspaceId);
  const pending = plan.tasks.filter((t) => !(t.autoDone || doneKeys.has(t.key)));

  let sent = false;

  if (mode === "trua") {
    const soon = pending.filter((t) => t.category === "tra_phong" || t.category === "don_phong");
    if (soon.length > 0) {
      await sendPushToAll(workspaceId, {
        title: `🚪 Sắp trả phòng: ${soon.length} việc trước khi khách đến`,
        body: soon.map((t) => t.title).join(" · "),
        url: "/viec-hom-nay",
      });
      sent = true;
    }
  } else if (mode === "chieu") {
    const urgent = pending.filter((t) => t.urgent);
    if (urgent.length > 0) {
      await sendPushToAll(workspaceId, {
        title: `⚠️ ${urgent.length} chỗ chưa dọn xong mà khách sắp đến`,
        body: urgent.map((t) => t.title.replace(/^Dọn /, "")).join(", ") + " - khách nhận phòng lúc 14:00.",
        url: "/viec-hom-nay",
      });
      sent = true;
    }
  } else {
    const tomorrow = await loadDayPlan(supabase, addDaysISO(today, 1), workspaceId);
    const parts: string[] = [];
    if (pending.length > 0) {
      parts.push(`Hôm nay còn ${pending.length} việc chưa xong: ${pending.slice(0, 4).map((t) => t.title).join(", ")}${pending.length > 4 ? "..." : ""}.`);
    }
    if (tomorrow.plan.stats.arrivals > 0) {
      parts.push(
        `Mai đón ${tomorrow.plan.stats.arrivals} nhóm / ${tomorrow.plan.stats.arrivalGuests} khách` +
          (tomorrow.plan.stats.breakfastGuests > 0
            ? `; sáng mai ${tomorrow.plan.stats.breakfastGuests} khách ăn sáng.`
            : ".")
      );
    }
    if (parts.length > 0) {
      await sendPushToAll(workspaceId, { title: "🌙 Tổng kết cuối ngày", body: parts.join(" "), url: "/viec-hom-nay" });
      sent = true;
    }
  }

  await supabase.from("ops_task_done").upsert({
    workspace_id: workspaceId,
    task_key: markKey,
    task_date: today,
    done_by: null,
  });

  return { sent, pending: pending.length };
}

// Hàm kích hoạt các tiến trình chạy ngầm định kỳ bằng node-cron trực tiếp trong Node process
export function setupScheduledJobs() {
  if (process.env.ENABLE_INTERNAL_CRON === "false") {
    console.log("Internal cron is disabled.");
    return;
  }

  console.log("Initializing internal background cron jobs...");

  // 1. Nhắc việc sáng lúc 07:00 giờ Việt Nam (00:00 UTC) hằng ngày: 0 7 * * * (nếu server TZ=Asia/Ho_Chi_Minh)
  cron.schedule("0 7 * * *", async () => {
    console.log("[CRON] Running daily morning briefing...");
    try {
      const today = todayISO();
      const admin = createAdminClient();
      const { data: workspaces } = await admin.from("workspaces").select("id");
      for (const ws of workspaces ?? []) {
        await sendMorningBriefing(admin, today, ws.id).catch(console.error);
      }
    } catch (err) {
      console.error("[CRON] Morning briefing error:", err);
    }
  });

  // 2. Đồng bộ OTA iCal mỗi 3 giờ: 0 */3 * * *
  cron.schedule("0 */3 * * *", async () => {
    console.log("[CRON] Running OTA iCal sync...");
    try {
      await syncAllUnits();
    } catch (err) {
      console.error("[CRON] OTA iCal sync error:", err);
    }
  });

  console.log("Internal cron jobs scheduled successfully.");
}
