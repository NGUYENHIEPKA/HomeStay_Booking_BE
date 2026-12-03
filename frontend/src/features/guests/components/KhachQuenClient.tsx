"use client";

import { useState } from "react";
import { formatCurrency, formatDate } from "@/lib/format";
import type { GuestGroup } from "../services/guests";

export function KhachQuenClient({ guests, notes }: { guests: GuestGroup[]; notes: Record<string, string[]> }) {
  const [q, setQ] = useState("");
  const [onlyRepeat, setOnlyRepeat] = useState(false);
  const term = q.trim().toLowerCase();
  const list = guests.filter(
    (g) =>
      (!onlyRepeat || g.stays >= 2) &&
      (!term || g.name.toLowerCase().includes(term) || (g.phone ?? "").replace(/\D/g, "").includes(term.replace(/\D/g, "") || "\u0000"))
  );

  return (
    <div className="mx-auto max-w-2xl space-y-3 p-4">
      <h1 className="text-xl font-bold">Khách quen</h1>
      <p className="text-sm text-slate-600">
        Gom theo số điện thoại (hoặc tên nếu không có SĐT). {guests.length} khách, {guests.filter((g) => g.stays >= 2).length} khách đã ở từ 2 lần.
      </p>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Tìm theo tên hoặc số điện thoại"
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={onlyRepeat} onChange={(e) => setOnlyRepeat(e.target.checked)} />
        Chỉ hiện khách đã ở từ 2 lần
      </label>
      {list.slice(0, 200).map((g) => (
        <div key={g.key} className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="font-medium text-slate-900">
              {g.name}
              {g.stays >= 2 && <span className="ml-2 rounded-full bg-teal-100 px-2 py-0.5 text-xs text-teal-800">Khách quen ×{g.stays}</span>}
            </div>
            <div className="text-sm text-slate-500">{formatCurrency(g.total)}</div>
          </div>
          <div className="text-sm text-slate-500">
            {g.phone ? <a href={`tel:${g.phone}`} className="underline">{g.phone}</a> : "Chưa có SĐT"} · {g.stays} lần · gần nhất {formatDate(g.lastStay)}
          </div>
          {notes[g.key]?.map((n, i) => (
            <div key={i} className="mt-1 text-xs text-slate-500">📝 {n}</div>
          ))}
        </div>
      ))}
      {list.length === 0 && <div className="text-sm text-slate-500">Không có khách phù hợp.</div>}
    </div>
  );
}
