"use client";

import { useState } from "react";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";

export function ExportForm({
  kind,
  title,
  desc,
  defaultFrom,
  defaultTo,
}: {
  kind: string;
  title: string;
  desc: string;
  defaultFrom: string;
  defaultTo: string;
}) {
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [downloading, setDownloading] = useState(false);

  async function handleDownload(e: React.FormEvent) {
    e.preventDefault();
    setDownloading(true);
    try {
      const token = localStorage.getItem("auth_token") || "";

      const qs = new URLSearchParams();
      if (kind !== "khach") {
        if (from) qs.set("from", from);
        if (to) qs.set("to", to);
      }
      if (token) qs.set("token", token);

      const downloadUrl = `${BACKEND_URL}/api/export/${kind}?${qs.toString()}`;
      window.location.href = downloadUrl;
    } finally {
      setTimeout(() => setDownloading(false), 2000);
    }
  }

  return (
    <form onSubmit={handleDownload} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div>
        <div className="font-medium text-slate-900">{title}</div>
        <div className="text-sm text-slate-500">{desc}</div>
      </div>
      {kind !== "khach" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-1">
            Từ{" "}
            <input
              type="date"
              name="from"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded border border-slate-300 px-2 py-1"
            />
          </label>
          <label className="flex items-center gap-1">
            đến{" "}
            <input
              type="date"
              name="to"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded border border-slate-300 px-2 py-1"
            />
          </label>
        </div>
      )}
      <button
        disabled={downloading}
        className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {downloading ? "Đang chuẩn bị file..." : "Tải file"}
      </button>
    </form>
  );
}
