"use client";

import { useState } from "react";
import { sendTestBriefing } from "@/features/push";

export function TestBriefingButton() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <button
        onClick={async () => {
          setBusy(true);
          setMsg(null);
          const r = await sendTestBriefing();
          setMsg(r.message);
          setBusy(false);
        }}
        disabled={busy}
        className="w-full rounded-xl border border-teal-300 bg-white py-2.5 text-sm font-medium text-teal-700 disabled:opacity-60"
      >
        {busy ? "Đang gửi..." : "🔔 Gửi thử bản tin tới điện thoại"}
      </button>
      {msg && <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">{msg}</p>}
    </div>
  );
}
