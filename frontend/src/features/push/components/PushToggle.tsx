"use client";

import { useEffect, useState } from "react";
import { subscribePush, unsubscribePush, sendTestPush } from "../actions";

// App Android (vỏ Capacitor) nhận thông báo native qua Firebase; trình duyệt
// thường dùng Web Push như cũ.
interface NativePush {
  checkPermissions(): Promise<{ receive: string }>;
  requestPermissions(): Promise<{ receive: string }>;
  register(): Promise<void>;
  createChannel(c: Record<string, unknown>): Promise<void>;
  addListener(ev: string, cb: (e: any) => void): Promise<unknown>; // eslint-disable-line @typescript-eslint/no-explicit-any
}
function getNative(): NativePush | null {
  const cap = (typeof window !== "undefined" ? (window as any).Capacitor : null); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.PushNotifications ?? cap.registerPlugin?.("PushNotifications") ?? null;
}
const TOKEN_KEY = "fcmToken";

async function registerNative(native: NativePush): Promise<boolean> {
  return new Promise((resolve) => {
    native.addListener("registration", async (t) => {
      const token = t?.value as string;
      const r = await subscribePush({ endpoint: "fcm:" + token, keys: { p256dh: "-", auth: "-" } });
      try { localStorage.setItem(TOKEN_KEY, token); } catch {}
      resolve(r.ok);
    });
    native.addListener("registrationError", () => resolve(false));
    native.register().catch(() => resolve(false));
  });
}


type Status = "unsupported" | "loading" | "off" | "on" | "denied";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

export function PushToggle() {
  const [status, setStatus] = useState<Status>("loading");
  const [testing, setTesting] = useState(false);
  const [showIosHint, setShowIosHint] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      const native = getNative();
      if (native) {
        try {
          await native.createChannel({
            id: "ops",
            name: "Việc hôm nay",
            description: "Nhắc việc và booking",
            importance: 5,
            visibility: 1,
            vibration: true,
            lights: true,
          });
          await native.addListener("pushNotificationActionPerformed", (e) => {
            const url = e?.notification?.data?.url;
            if (url) window.location.href = url;
          });
          const perm = await native.checkPermissions();
          if (perm.receive === "granted") {
            await registerNative(native); // làm mới token mỗi lần mở app
            if (!cancelled) setStatus("on");
          } else if (!cancelled) setStatus(perm.receive === "denied" ? "denied" : "off");
        } catch {
          if (!cancelled) setStatus("unsupported");
        }
        return;
      }
      if (
        typeof window === "undefined" ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      ) {
        if (!cancelled) setStatus("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        if (!cancelled) setStatus("denied");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      if (!cancelled) setStatus(existing ? "on" : "off");
    }

    check();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleEnable() {
    setStatus("loading");
    const native = getNative();
    if (native) {
      const perm = await native.requestPermissions();
      if (perm.receive !== "granted") return setStatus(perm.receive === "denied" ? "denied" : "off");
      const ok = await registerNative(native);
      if (!ok) alert("Không đăng ký được thông báo. Thử lại giúp mình nhé.");
      return setStatus(ok ? "on" : "off");
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "denied" : "off");
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(
          process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!
        ) as BufferSource,
      });
      const json = subscription.toJSON();
      const result = await subscribePush({
        endpoint: json.endpoint!,
        keys: { p256dh: json.keys!.p256dh, auth: json.keys!.auth },
      });
      if (!result.ok) alert("Không lưu được đăng ký nhận thông báo. Thử lại giúp mình nhé.");
      setStatus(result.ok ? "on" : "off");
    } catch (err) {
      alert(
        "Không bật được thông báo: " + (err instanceof Error ? err.message : "lỗi không xác định.")
      );
      setStatus("off");
    }
  }

  async function handleDisable() {
    setStatus("loading");
    if (getNative()) {
      try {
        const token = localStorage.getItem(TOKEN_KEY);
        if (token) await unsubscribePush("fcm:" + token);
        localStorage.removeItem(TOKEN_KEY);
      } catch {}
      return setStatus("off");
    }
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await unsubscribePush(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setStatus("off");
    } catch {
      setStatus("on");
    }
  }

  if (status === "unsupported") {
    // iPhone/iPad chỉ nhận thông báo khi app được mở từ biểu tượng trên màn
    // hình chính (iOS 16.4+), không nhận khi mở trong tab Safari.
    const isIOS =
      typeof navigator !== "undefined" &&
      (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    const standalone =
      typeof window !== "undefined" &&
      (window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true);
    if (!isIOS || standalone) return null;
    return (
      <div className="relative">
        <button
          onClick={() => setShowIosHint((v) => !v)}
          className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-sm text-amber-700"
          title="Cách bật thông báo trên iPhone"
        >
          🔔?
        </button>
        {showIosHint && (
          <div className="absolute right-0 top-10 z-50 w-64 rounded-xl bg-white p-3 text-xs text-slate-700 shadow-lg ring-1 ring-slate-200">
            Để nhận thông báo trên iPhone: bấm nút <b>Chia sẻ</b> của Safari → <b>Thêm vào MH chính</b>, rồi mở app
            từ biểu tượng &quot;My booking&quot; và bấm chuông 🔔. Cần iOS 16.4 trở lên.
          </div>
        )}
      </div>
    );
  }

  if (status === "denied") {
    return (
      <span
        className="text-xs text-slate-400"
        title="Thông báo đã bị chặn trong cài đặt trình duyệt. Vào Cài đặt trang web để bật lại."
      >
        🔕
      </span>
    );
  }

  if (status === "on") {
    return (
      <div className="flex items-center gap-1">
        <button
          onClick={async () => {
            setTesting(true);
            const result = await sendTestPush();
            setTesting(false);
            alert(result.message);
          }}
          disabled={testing}
          className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-50 disabled:opacity-50"
          title="Gửi thử 1 thông báo tới thiết bị này ngay bây giờ"
        >
          {testing ? "Đang gửi..." : "Gửi thử"}
        </button>
        <button
          onClick={handleDisable}
          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
          title="Tắt thông báo trên thiết bị này"
        >
          🔔
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={handleEnable}
      disabled={status === "loading"}
      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-500 hover:bg-slate-50 disabled:opacity-50"
      title="Bật thông báo booking mới, nhận/trả phòng trên thiết bị này"
    >
      🔕
    </button>
  );
}
