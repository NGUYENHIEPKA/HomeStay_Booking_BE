import { Router, Response } from "express";
import { AuthenticatedRequest, requireAuth, requireRole } from "../middlewares/auth.js";
import { createAdminClient } from "../lib/supabase/admin.js";
import { pushConfigStatus, sendPushToSubscriptions } from "../lib/push.js";
import { loadDayPlan } from "../lib/ops-data.js";
import { polishBriefing } from "../lib/ai-briefing.js";
import { todayISO } from "../lib/format.js";

export const pushRouter = Router();
pushRouter.use(requireAuth);

// POST /api/push/subscribe: Đăng ký nhận push notification
pushRouter.post("/subscribe", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const workspaceId = req.user!.profile!.workspace_id;
    const { endpoint, keys } = req.body;

    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return res.status(400).json({ ok: false, error: "Thiếu thông tin subscription." });
    }

    const admin = createAdminClient();
    await admin.from("push_subscriptions").delete().eq("endpoint", endpoint);
    const { error } = await admin.from("push_subscriptions").insert({
      user_id: userId,
      workspace_id: workspaceId,
      endpoint,
      p256dh: keys.p256dh,
      auth_key: keys.auth,
    });

    return res.json({ ok: !error, error: error?.message });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// DELETE /api/push/unsubscribe: Hủy đăng ký
pushRouter.delete("/unsubscribe", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { endpoint } = req.body;
    const admin = createAdminClient();
    const { error } = await admin.from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", userId);
    return res.json({ ok: !error });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/push/test: Gửi thử push tới thiết bị của user
pushRouter.post("/test", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const config = pushConfigStatus();
    if (!config.publicKeySet || !config.privateKeySet) {
      const missing = [!config.publicKeySet && "NEXT_PUBLIC_VAPID_PUBLIC_KEY", !config.privateKeySet && "VAPID_PRIVATE_KEY"].filter(Boolean).join(", ");
      return res.json({ ok: false, message: `Thiếu biến môi trường: ${missing}.` });
    }

    const admin = createAdminClient();
    const { data: subs } = await admin.from("push_subscriptions").select("endpoint, p256dh, auth_key").eq("user_id", userId);
    if (!subs || subs.length === 0) return res.json({ ok: false, message: "Chưa có thiết bị nào đăng ký nhận thông báo." });

    const details = await sendPushToSubscriptions(subs, { title: "Thử thông báo", body: "Hệ thống đang hoạt động tốt!" });
    const ok = details.filter((d) => d.ok).length;
    return res.json({ ok: ok > 0, message: `Đã gửi ${ok}/${subs.length} thiết bị.` });
  } catch (err: any) {
    return res.status(500).json({ ok: false, message: err.message });
  }
});

// POST /api/push/test-briefing: Gửi thử bản tin sáng
pushRouter.post("/test-briefing", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const workspaceId = req.user!.profile!.workspace_id;
    const config = pushConfigStatus();
    if (!config.publicKeySet || !config.privateKeySet) return res.json({ ok: false, message: "Thiếu khoá VAPID." });

    const admin = createAdminClient();
    const { data: subs } = await admin.from("push_subscriptions").select("endpoint, p256dh, auth_key").eq("user_id", userId);
    if (!subs || subs.length === 0) return res.json({ ok: false, message: "Chưa có thiết bị nào đăng ký." });

    const { plan, doneKeys } = await loadDayPlan(req.supabase!, todayISO(), workspaceId);
    const pending = plan.tasks.filter((t) => !(t.autoDone || doneKeys.has(t.key)));
    const polished = await polishBriefing({ briefing: plan.briefing, tasks: pending.map((t) => t.title), warnings: plan.warnings });

    const details = await sendPushToSubscriptions(subs, { title: `📋 Việc hôm nay: ${pending.length} việc`, body: polished ?? plan.briefing, url: "/viec-hom-nay?hoi=1" });
    const ok = details.filter((d) => d.ok).length;
    return res.json({ ok: ok > 0, message: `Đã gửi ${ok}/${subs.length} thiết bị.` });
  } catch (err: any) {
    return res.status(500).json({ ok: false, message: err.message });
  }
});

// POST /api/push/firebase-key: Lưu khóa Firebase (admin only)
pushRouter.post("/firebase-key", requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { keyJson } = req.body;
    if (!keyJson) return res.status(400).json({ ok: false, message: "Thiếu keyJson." });

    let json: Record<string, unknown>;
    try {
      json = typeof keyJson === "string" ? JSON.parse(keyJson) : keyJson;
    } catch {
      return res.status(400).json({ ok: false, message: "File không phải JSON hợp lệ." });
    }

    if (json.type !== "service_account" || !json.private_key || !json.client_email) {
      return res.status(400).json({ ok: false, message: "Đây không phải file khóa Firebase hợp lệ." });
    }

    const admin = createAdminClient();
    const { error } = await (admin.from("app_secrets") as any).upsert({
      key: "firebase_service_account",
      value: JSON.stringify(json),
      updated_at: new Date().toISOString(),
    });

    if (error) return res.status(500).json({ ok: false, message: "Không lưu được: " + error.message });
    return res.json({ ok: true, message: `Đã lưu khóa của ${String(json.client_email)}.` });
  } catch (err: any) {
    return res.status(500).json({ ok: false, message: err.message });
  }
});
