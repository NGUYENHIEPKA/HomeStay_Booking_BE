"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  deleteMyAccount,
  regenerateApiKey,
  regenerateInviteCode,
  renameWorkspace,
  updateMealSettings,
} from "../actions/tai-khoan";
// Không dùng createClient nữa

export function WorkspacePanel({
  name,
  inviteCode,
  apiKey,
  serveBreakfast,
  serveDinner,
}: {
  name: string;
  inviteCode: string;
  apiKey: string;
  serveBreakfast: boolean;
  serveDinner: boolean;
}) {
  const router = useRouter();
  const [wsName, setWsName] = useState(name);
  const [breakfast, setBreakfast] = useState(serveBreakfast);
  const [dinner, setDinner] = useState(serveDinner);
  const [showKey, setShowKey] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [showDelete, setShowDelete] = useState(false);

  async function run(fn: () => Promise<{ ok: boolean; error?: string }>, okMsg: string) {
    setBusy(true);
    setMsg(null);
    const r = await fn();
    setBusy(false);
    setMsg(r.ok ? okMsg : (r.error ?? "Có lỗi xảy ra."));
    if (r.ok) router.refresh();
  }

  async function handleDelete() {
    setBusy(true);
    const r = await deleteMyAccount(confirm);
    if (!r.ok) {
      setBusy(false);
      setMsg(r.error ?? "Có lỗi xảy ra.");
      return;
    }
    try {
      localStorage.removeItem("auth_token");
      localStorage.removeItem("user_profile");
    } catch {}
    await fetch("/api/logout", { method: "POST" }).catch(() => {});
    router.push("/dang-ky");
    router.refresh();
  }

  const btn = "rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-60";

  return (
    <div className="space-y-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div>
        <p className="mb-1 text-sm font-medium text-slate-700">Tên homestay / khách sạn</p>
        <div className="flex gap-2">
          <input
            value={wsName}
            onChange={(e) => setWsName(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button disabled={busy} className={btn} onClick={() => run(() => renameWorkspace(wsName), "Đã đổi tên.")}>
            Lưu
          </button>
        </div>
      </div>

      <div>
        <p className="mb-1 text-sm font-medium text-slate-700">Phục vụ ăn uống (để trợ lý nhắc chuẩn bị)</p>
        <div className="flex flex-wrap gap-4 text-sm text-slate-700">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={breakfast} onChange={(e) => setBreakfast(e.target.checked)} /> Bữa sáng
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={dinner} onChange={(e) => setDinner(e.target.checked)} /> Bữa tối
          </label>
          <button
            disabled={busy}
            className={btn}
            onClick={() =>
              run(() => updateMealSettings({ serveBreakfast: breakfast, serveDinner: dinner }), "Đã lưu.")
            }
          >
            Lưu
          </button>
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-slate-700">Mã mời nhân viên</p>
        <p className="text-xs text-slate-500">
          Nhân viên tải app → Đăng ký → &quot;Tôi là nhân viên&quot; → nhập mã này.
        </p>
        <div className="mt-2 flex items-center gap-2">
          <code className="rounded-lg bg-slate-100 px-3 py-1.5 text-base font-semibold tracking-widest">
            {inviteCode}
          </code>
          <button
            disabled={busy}
            className={btn}
            onClick={() => navigator.clipboard?.writeText(inviteCode).then(() => setMsg("Đã sao chép mã mời."))}
          >
            Sao chép
          </button>
          <button disabled={busy} className={btn} onClick={() => run(regenerateInviteCode, "Đã tạo mã mời mới.")}>
            Đổi mã
          </button>
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-slate-700">Khoá API (nối bot Zalo/Telegram)</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <code className="max-w-full break-all rounded-lg bg-slate-100 px-3 py-1.5 text-xs">
            {showKey ? apiKey : "•".repeat(20)}
          </code>
          <button className={btn} onClick={() => setShowKey((s) => !s)}>
            {showKey ? "Ẩn" : "Hiện"}
          </button>
          <button
            disabled={busy}
            className={btn}
            onClick={() => {
              if (window.confirm("Đổi khoá sẽ làm bot đang dùng khoá cũ ngừng hoạt động. Tiếp tục?")) {
                void run(regenerateApiKey, "Đã tạo khoá API mới.");
              }
            }}
          >
            Đổi khoá
          </button>
        </div>
      </div>

      {msg && <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{msg}</p>}

      <div className="border-t border-slate-100 pt-3">
        <button className="text-sm font-medium text-red-600" onClick={() => setShowDelete((s) => !s)}>
          Xoá tài khoản của tôi
        </button>
        {showDelete && (
          <div className="mt-2 space-y-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">
            <p>
              Nếu bạn là quản trị viên duy nhất, <b>toàn bộ homestay và dữ liệu sẽ bị xoá vĩnh viễn</b>.
              Nếu không, chỉ tài khoản của bạn bị xoá.
            </p>
            <input
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder='Gõ "XOA" để xác nhận'
              className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-sm"
            />
            <button
              disabled={busy}
              onClick={handleDelete}
              className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              Xoá vĩnh viễn
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
