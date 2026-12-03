"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setTaskDone } from "../actions";

export interface OpsTaskView {
  key: string;
  title: string;
  detail: string | null;
  dueTime: string | null;
  category: string;
  urgent: boolean;
  done: boolean;
  assignee: string | null;
  mine: boolean;
}

const CATEGORY_ICON: Record<string, string> = {
  don_phong: "🧹",
  don_khach: "🛎️",
  tra_phong: "🚪",
  an_uong: "🍖",
  lieu: "⛺",
  viec_lap: "🔁",
};

export function OpsTaskList({
  date,
  isToday,
  nowHHMM,
  tasks,
}: {
  date: string;
  isToday: boolean;
  nowHHMM: string;
  tasks: OpsTaskView[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const doneCount = tasks.filter((t) => t.done).length;

  function toggle(task: OpsTaskView) {
    setBusyKey(task.key);
    setError(null);
    startTransition(async () => {
      const res = await setTaskDone(task.key, date, !task.done);
      if (!res.ok) setError(res.error ?? "Không lưu được.");
      setBusyKey(null);
      router.refresh();
    });
  }

  if (tasks.length === 0) {
    return (
      <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-400 ring-1 ring-slate-200">
        Không có việc nào trong ngày này. 🎉
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">
        Đã xong {doneCount}/{tasks.length} việc
      </p>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {tasks.map((t) => {
        const late = isToday && !t.done && t.dueTime !== null && t.dueTime < nowHHMM;
        return (
          <label
            key={t.key}
            className={`flex cursor-pointer items-start gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ${
              t.done ? "opacity-60 ring-slate-200" : t.urgent ? "ring-amber-300" : late ? "ring-red-300" : "ring-slate-200"
            }`}
          >
            <input
              type="checkbox"
              checked={t.done}
              disabled={pending && busyKey === t.key}
              onChange={() => toggle(t)}
              className="mt-1 h-5 w-5 accent-teal-600"
            />
            <div className="min-w-0 flex-1">
              <p className={`font-medium text-slate-900 ${t.done ? "line-through" : ""}`}>
                {CATEGORY_ICON[t.category] ?? "•"} {t.title}
              </p>
              {t.detail && <p className="mt-0.5 text-xs text-slate-500">{t.detail}</p>}
              <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
                {t.dueTime && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">⏰ {t.dueTime}</span>
                )}
                {t.urgent && !t.done && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">Gấp</span>
                )}
                {late && <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-700">Trễ giờ</span>}
                {t.assignee && (
                  <span className={`rounded-full px-2 py-0.5 ${t.mine ? "bg-teal-100 text-teal-800" : "bg-slate-100 text-slate-600"}`}>
                    👤 {t.mine ? "Việc của bạn" : t.assignee}
                  </span>
                )}
              </div>
            </div>
          </label>
        );
      })}
    </div>
  );
}
