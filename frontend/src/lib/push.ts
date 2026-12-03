import webpush from "web-push";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { createAdminClient } from "@/lib/supabase/admin";

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
}

function isConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

// VAPID_SUBJECT phải là địa chỉ web (https://...) hoặc "mailto:email". Gõ nhầm
// như "mailto+abc@gmail.com" hay chỉ ghi email trần làm web-push báo lỗi và
// KHÔNG gửi được thông báo nào, nên tự sửa các lỗi gõ hay gặp thay vì để hỏng.
export function normalizeVapidSubject(raw: string | undefined): string {
  const fallback = "mailto:admin@example.com";
  const value = (raw ?? "").trim();
  if (!value) return fallback;
  if (/^https:\/\//i.test(value)) return value;
  const email = value.replace(/^mailto[+:;\s]*/i, "");
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? `mailto:${email}` : fallback;
}

let vapidReady = false;
function ensureVapid() {
  if (vapidReady || !isConfigured()) return;
  webpush.setVapidDetails(
    normalizeVapidSubject(process.env.VAPID_SUBJECT),
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!
  );
  vapidReady = true;
}

// Cho màn hình "Gửi thử thông báo" biết chính xác biến môi trường nào còn
// thiếu, thay vì chỉ báo chung chung "không gửi được".
export function pushConfigStatus(): { publicKeySet: boolean; privateKeySet: boolean } {
  return {
    publicKeySet: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY),
    privateKeySet: Boolean(process.env.VAPID_PRIVATE_KEY),
  };
}

// ---- Thông báo native (app Android) qua Firebase Cloud Messaging ----------
// Thiết bị app Android lưu trong push_subscriptions với endpoint "fcm:<token>".
export const FCM_PREFIX = "fcm:";

// Chấp nhận khóa dán dưới dạng JSON thuần, JSON bọc ngoặc kép (có \\n escape),
// hoặc base64; bỏ qua khoảng trắng/BOM thừa ở đầu cuối.
function parseServiceAccount(raw: string): Record<string, unknown> {
  const text = raw.replace(/^\uFEFF/, "").trim();
  const attempts: Array<() => unknown> = [
    () => JSON.parse(text),
    () => JSON.parse(JSON.parse(text)),
    () => JSON.parse(Buffer.from(text, "base64").toString("utf8")),
    () => JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)),
  ];
  for (const attempt of attempts) {
    try {
      const v = attempt();
      if (v && typeof v === "object") return v as Record<string, unknown>;
    } catch {}
  }
  throw new Error("FIREBASE_SERVICE_ACCOUNT không đọc được: cần dán nguyên nội dung file JSON khóa Firebase.");
}

async function fcmMessaging() {
  if (getApps().length === 0) {
    let account: Record<string, unknown> | null = null;
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
    if (raw) {
      try {
        account = parseServiceAccount(raw);
      } catch {}
    }
    if (!account) {
      // Khóa do admin tải lên ở trang Quản lý → Khóa Firebase.
      const { data } = await createAdminClient()
        .from("app_secrets")
        .select("value")
        .eq("key", "firebase_service_account")
        .maybeSingle();
      if (data?.value) account = parseServiceAccount(data.value);
    }
    if (!account) return null;
    initializeApp({ credential: cert(account) });
  }
  return getMessaging();
}

async function sendFcm(token: string, payload: PushPayload): Promise<PushSendDetail> {
  const endpoint = FCM_PREFIX + token;
  try {
    const messaging = await fcmMessaging();
    if (!messaging) return { endpoint, ok: false, error: "Chưa có khóa Firebase (tải lên ở Quản lý → Khóa Firebase)." };
    await messaging.send({
      token,
      notification: { title: payload.title, body: payload.body },
      data: { url: payload.url || "/" },
      android: {
        priority: "high",
        notification: { channelId: "ops", defaultVibrateTimings: true, visibility: "public", priority: "max" },
      },
    });
    return { endpoint, ok: true };
  } catch (err) {
    const code = (err as { code?: string })?.code;
    const message = err instanceof Error ? err.message : String(err);
    const stale = code === "messaging/registration-token-not-registered" || code === "messaging/invalid-registration-token";
    return { endpoint, ok: false, statusCode: stale ? 410 : undefined, error: message };
  }
}

export interface PushSendDetail {
  endpoint: string;
  ok: boolean;
  statusCode?: number;
  error?: string;
}

type PushSubscriptionKeys = { endpoint: string; p256dh: string; auth_key: string };

// Gửi tới 1 danh sách thiết bị cụ thể, trả về kết quả CHI TIẾT từng thiết bị
// (dùng cho nút "Gửi thử" để tự chẩn đoán). sendPushToAll ở dưới dùng lại
// hàm này nhưng bỏ qua chi tiết, vì không được phép làm chậm/hỏng thao tác
// chính khi gửi thất bại.
export async function sendPushToSubscriptions(
  subs: PushSubscriptionKeys[],
  payload: PushPayload
): Promise<PushSendDetail[]> {
  ensureVapid();
  const admin = createAdminClient();
  const staleEndpoints: string[] = [];

  const details = await Promise.all(
    subs.map(async (sub): Promise<PushSendDetail> => {
      if (sub.endpoint.startsWith(FCM_PREFIX)) {
        const r = await sendFcm(sub.endpoint.slice(FCM_PREFIX.length), payload);
        if (r.statusCode === 410) staleEndpoints.push(sub.endpoint);
        return r;
      }
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth_key } },
          JSON.stringify(payload),
          { urgency: "high", TTL: 60 * 60 }
        );
        return { endpoint: sub.endpoint, ok: true };
      } catch (err) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        const message = err instanceof Error ? err.message : String(err);
        if (statusCode === 404 || statusCode === 410) staleEndpoints.push(sub.endpoint);
        return { endpoint: sub.endpoint, ok: false, statusCode, error: message };
      }
    })
  );

  if (staleEndpoints.length > 0) {
    await admin.from("push_subscriptions").delete().in("endpoint", staleEndpoints);
  }

  return details;
}

// Gửi thông báo đẩy tới TẤT CẢ thiết bị đã đăng ký trong 1 workspace (admin +
// nhân viên của homestay đó). Không throw lỗi ra ngoài - việc gửi thông báo thất bại (thiếu
// cấu hình VAPID, thiết bị đã gỡ đăng ký...) không được làm hỏng thao tác
// chính (tạo/sửa/xoá booking) đang gọi hàm này.
export async function sendPushToAll(workspaceId: string, payload: PushPayload): Promise<void> {
  if (!isConfigured()) return;

  const admin = createAdminClient();
  const { data: subs } = await admin
    .from("push_subscriptions")
    .select("*")
    .eq("workspace_id", workspaceId);
  if (!subs || subs.length === 0) return;

  await sendPushToSubscriptions(subs, payload);
}

// Gửi thông báo đẩy chỉ tới các tài khoản được chọn (vd nhân viên được giao
// một việc lặp lại). Cũng không throw ra ngoài, giống sendPushToAll.
export async function sendPushToUsers(userIds: string[], payload: PushPayload): Promise<void> {
  if (!isConfigured() || userIds.length === 0) return;

  const admin = createAdminClient();
  const { data: subs } = await admin.from("push_subscriptions").select("*").in("user_id", userIds);
  if (!subs || subs.length === 0) return;

  await sendPushToSubscriptions(subs, payload);
}
