"use client";

import { useState } from "react";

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
  const [error, setError] = useState<string | null>(null);

  async function handleDownload(e: React.FormEvent) {
    e.preventDefault();
    setDownloading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (kind !== "khach") {
        if (from) qs.set("from", from);
        if (to) qs.set("to", to);
      }

      const query = qs.toString();
      const downloadUrl = `/api/backend/export/${kind}${query ? `?${query}` : ""}`;
      const res = await fetch(downloadUrl);

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || `Xuất file thất bại (${res.status})`);
      }

      const blob = await res.blob();
      const disposition = res.headers.get("content-disposition") || "";
      const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
      const filename = match?.[1] ? decodeURIComponent(match[1]) : `${kind}.csv`;

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Không thể tải file.");
    } finally {
      setDownloading(false);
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
      {error && <div className="text-sm text-red-600">{error}</div>}
      <button
        disabled={downloading}
        className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {downloading ? "Đang chuẩn bị file..." : "Tải file"}
      </button>
    </form>
  );
}
