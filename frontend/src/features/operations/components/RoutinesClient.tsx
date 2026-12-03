"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { OpsRoutine } from "@/lib/supabase/types";
import {
  createRoutine,
  deleteRoutine,
  setRoutineActive,
} from "../routine-actions";

const DAY_LABELS = [
  { v: 1, l: "T2" },
  { v: 2, l: "T3" },
  { v: 3, l: "T4" },
  { v: 4, l: "T5" },
  { v: 5, l: "T6" },
  { v: 6, l: "T7" },
  { v: 0, l: "CN" },
];

export function RoutinesClient({
  routines,
  staff,
  setupNeeded,
}: {
  routines: OpsRoutine[];
  staff: { id: string; name: string }[];
  setupNeeded: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [weekdays, setWeekdays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);

  const staffName = new Map(staff.map((s) => [s.id, s.name]));

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error ?? "Có lỗi xảy ra.");
      else router.refresh();
    });
  }

  function add() {
    run(async () => {
      const res = await createRoutine({ title, detail, dueTime, assignedTo, weekdays });
      if (res.ok) {
        setTitle("");
        setDetail("");
        setDueTime("");
        setAssignedTo("");
      }
      return res;
    });
  }

  function toggleDay(v: number) {
    setWeekdays((cur) => (cur.includes(v) ? cur.filter((d) => d !== v) : [...cur, v]));
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Việc lặp lại hằng tuần</h1>
        <p className="text-sm text-slate-500">
          Những việc cố định (mở quán, kiểm tra nước nóng...) tự xuất hiện trong &quot;Việc hôm nay&quot; và nhắc nhân viên được giao.
        </p>
      </div>

      {setupNeeded && (
        <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
          Cần chạy file <code>supabase/migrations/0008_ops_assistant.sql</code> trong Supabase (một lần) trước khi thêm việc.
        </p>
      )}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <h2 className="font-medium text-slate-800">Thêm việc mới</h2>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Tên việc, ví dụ: Mở quán cà phê"
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          placeholder="Ghi chú (không bắt buộc)"
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
        <div className="flex gap-2">
          <input
            type="time"
            value={dueTime}
            onChange={(e) => setDueTime(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Giao cho: tất cả</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {DAY_LABELS.map((d) => (
            <button
              key={d.v}
              type="button"
              onClick={() => toggleDay(d.v)}
              className={`rounded-lg px-3 py-1.5 text-sm ${
                weekdays.includes(d.v) ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-600"
              }`}
            >
              {d.l}
            </button>
          ))}
        </div>
        <button
          onClick={add}
          disabled={pending}
          className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-medium text-white disabled:opacity-60"
        >
          Thêm việc
        </button>
      </section>

      <div className="space-y-3">
        {routines.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-400 ring-1 ring-slate-200">
            Chưa có việc lặp lại nào.
          </p>
        )}
        {routines.map((r) => (
          <div
            key={r.id}
            className={`rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 ${r.is_active ? "" : "opacity-50"}`}
          >
            <p className="font-medium text-slate-900">{r.title}</p>
            <p className="text-xs text-slate-500">
              {r.due_time ?? "Không giờ"} ·{" "}
              {r.weekdays.length === 7
                ? "Mỗi ngày"
                : DAY_LABELS.filter((d) => r.weekdays.includes(d.v)).map((d) => d.l).join(" ")}{" "}
              · {r.assigned_to ? (staffName.get(r.assigned_to) ?? "Đã giao") : "Tất cả"}
            </p>
            {r.detail && <p className="mt-1 text-xs text-slate-500">{r.detail}</p>}
            <div className="mt-2 flex gap-2 text-sm">
              <button
                onClick={() => run(() => setRoutineActive(r.id, !r.is_active))}
                disabled={pending}
                className="rounded-lg border border-slate-300 px-3 py-1"
              >
                {r.is_active ? "Tạm tắt" : "Bật lại"}
              </button>
              <button
                onClick={() => {
                  if (window.confirm(`Xoá việc "${r.title}"?`)) run(() => deleteRoutine(r.id));
                }}
                disabled={pending}
                className="rounded-lg border border-red-300 px-3 py-1 text-red-700"
              >
                Xoá
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
