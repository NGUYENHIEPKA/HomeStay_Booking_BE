"use client";

import { useState } from "react";
import type { GuestSource, Unit } from "@/lib/supabase/types";
import { formatCurrency } from "@/lib/format";
import { IMPORT_COLUMNS, parseImportText, type ImportedRow } from "../services/csv-import";
import { importBookingsBatch, finishImport } from "../actions";

const BATCH_SIZE = 15;

type ImportStatus = "idle" | "importing" | "done";

export function NhapDuLieuClient({
  units,
  guestSources,
}: {
  units: Unit[];
  guestSources: GuestSource[];
}) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<ImportedRow[] | null>(null);
  const [status, setStatus] = useState<ImportStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [importErrors, setImportErrors] = useState<{ lineNumber: number; error: string }[]>([]);
  const [successCount, setSuccessCount] = useState(0);
  const [fatalError, setFatalError] = useState<string | null>(null);

  const validRows = rows?.filter((r) => r.errors.length === 0) ?? [];
  const invalidRows = rows?.filter((r) => r.errors.length > 0) ?? [];

  function handlePreview() {
    const parsed = parseImportText(text, units, guestSources);
    setRows(parsed);
    setStatus("idle");
    setProgress(0);
    setImportErrors([]);
    setSuccessCount(0);
  }

  async function handleImport() {
    if (validRows.length === 0) return;
    setStatus("importing");
    setProgress(0);
    setFatalError(null);
    const errors: { lineNumber: number; error: string }[] = [];
    let ok = 0;

    try {
      for (let i = 0; i < validRows.length; i += BATCH_SIZE) {
        const batch = validRows.slice(i, i + BATCH_SIZE);
        const results = await importBookingsBatch(
          batch.map((r) => ({
            guestName: r.guestName,
            phone: r.phone,
            checkIn: r.checkIn,
            checkOut: r.checkOut,
            deposit: r.deposit,
            agreedPrice: r.agreedPrice,
            adults: r.adults,
            children: r.children,
            unitIds: r.unitIds,
            sourceId: r.sourceId,
            note: r.note,
            status: r.status,
          }))
        );
        results.forEach((res, idx) => {
          if (res.ok) ok++;
          else errors.push({ lineNumber: batch[idx].lineNumber, error: res.error ?? "Lỗi." });
        });
        setProgress(i + batch.length);
      }

      await finishImport();
      setSuccessCount(ok);
      setImportErrors(errors);
      setStatus("done");
    } catch (err) {
      setFatalError(err instanceof Error ? err.message : "Có lỗi không xác định xảy ra.");
      setSuccessCount(ok);
      setImportErrors(errors);
      setStatus("done");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-24">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Nhập dữ liệu lịch sử</h1>
        <p className="text-sm text-slate-500">
          Dán hàng loạt booking cũ (trước khi dùng app) từ Google Sheets/Excel
        </p>
      </div>

      <div className="space-y-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <p className="text-sm font-medium text-slate-700">Cách làm:</p>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
          <li>
            Trong Google Sheets/Excel, tạo đúng {IMPORT_COLUMNS.length} cột theo thứ tự sau (có
            thể để dòng đầu là tiêu đề, app tự bỏ qua):
          </li>
          <li>Bôi đen chọn hết vùng dữ liệu (không cần chọn dòng tiêu đề), bấm Copy.</li>
          <li>Dán (Paste) vào ô bên dưới, rồi bấm &quot;Xem trước&quot;.</li>
        </ol>
        <div className="flex flex-wrap gap-1">
          {IMPORT_COLUMNS.map((c) => (
            <span key={c} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {c}
            </span>
          ))}
        </div>
        <p className="text-xs text-slate-400">
          Lưu ý: cột &quot;Chỗ ở&quot; phải đúng tên đã có trong Quản lý hệ thống (nếu 1 booking
          nhiều chỗ, cách nhau bằng dấu ;). Cột trống thì để trống ô đó (giữ nguyên tab), không
          xoá cả cột.
        </p>
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={8}
        placeholder="Dán dữ liệu đã copy từ Google Sheets/Excel vào đây..."
        className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
      />

      <button
        onClick={handlePreview}
        disabled={!text.trim()}
        className="w-full rounded-xl border border-teal-600 py-2.5 font-medium text-teal-700 hover:bg-teal-50 disabled:opacity-50"
      >
        Xem trước
      </button>

      {rows && (
        <div className="space-y-3">
          <div className="flex gap-3 text-sm">
            <span className="rounded-full bg-emerald-100 px-3 py-1 font-medium text-emerald-700">
              {validRows.length} dòng hợp lệ
            </span>
            {invalidRows.length > 0 && (
              <span className="rounded-full bg-red-100 px-3 py-1 font-medium text-red-700">
                {invalidRows.length} dòng lỗi
              </span>
            )}
          </div>

          <div className="max-h-80 space-y-1.5 overflow-y-auto">
            {rows.map((r) => (
              <div
                key={r.lineNumber}
                className={`rounded-xl border p-2.5 text-xs ${
                  r.errors.length > 0
                    ? "border-red-200 bg-red-50"
                    : "border-slate-200 bg-white"
                }`}
              >
                <p className="font-medium text-slate-700">
                  Dòng {r.lineNumber}: {r.guestName || "(chưa có tên)"} · {r.checkIn || "?"} →{" "}
                  {r.checkOut || "?"} · {r.unitNamesRaw || "?"} ·{" "}
                  {formatCurrency(r.agreedPrice)}
                </p>
                {r.errors.length > 0 && (
                  <ul className="mt-1 list-disc pl-4 text-red-600">
                    {r.errors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>

          {status === "idle" && validRows.length > 0 && (
            <button
              onClick={handleImport}
              className="w-full rounded-xl bg-teal-600 py-3 font-medium text-white hover:bg-teal-700"
            >
              Nhập {validRows.length} booking hợp lệ
            </button>
          )}

          {status === "importing" && (
            <div className="rounded-xl bg-slate-50 p-3 text-center text-sm text-slate-600">
              Đang nhập... {progress}/{validRows.length}
            </div>
          )}

          {status === "done" && (
            <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
              <p className="font-medium text-emerald-700">
                Đã nhập thành công {successCount}/{validRows.length} booking.
              </p>
              {importErrors.length > 0 && (
                <div className="mt-2 text-sm text-red-600">
                  <p className="font-medium">{importErrors.length} dòng nhập thất bại:</p>
                  <ul className="list-disc pl-4">
                    {importErrors.map((e, i) => (
                      <li key={i}>
                        Dòng {e.lineNumber}: {e.error}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {fatalError && (
                <p className="mt-2 text-sm text-red-600">
                  Đã dừng giữa chừng do lỗi: {fatalError}. Các dòng phía trên đã nhập xong, chỉ
                  cần dán lại các dòng còn lại (từ sau dòng vừa dừng) để nhập tiếp.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
