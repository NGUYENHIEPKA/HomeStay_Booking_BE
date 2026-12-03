"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Purchase } from "@/lib/supabase/types";
import { formatCurrency, formatDate, shiftYearMonth } from "@/lib/format";
import { deletePurchase } from "../actions";
import { PurchaseFormModal, type PurchaseFormInitial } from "./PurchaseFormModal";

const WEEKDAYS = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

function weekdayOf(dateISO: string): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

function formatQty(q: number): string {
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 }).format(q);
}

type DayGroup = { date: string; total: number; purchases: Purchase[] };

export function MuaHangClient({
  year,
  month,
  yearView,
  range,
  today,
  purchases,
  editableIds,
  setupMissing,
}: {
  year: number;
  month: number;
  yearView: boolean;
  range: { from: string; to: string } | null;
  today: string;
  purchases: Purchase[];
  editableIds: string[];
  setupMissing: boolean;
}) {
  const router = useRouter();
  const editable = useMemo(() => new Set(editableIds), [editableIds]);
  const [formInitial, setFormInitial] = useState<PurchaseFormInitial | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { days, monthTotal } = useMemo(() => {
    const map = new Map<string, DayGroup>();
    let sum = 0;
    for (const p of purchases) {
      let g = map.get(p.purchased_on);
      if (!g) {
        g = { date: p.purchased_on, total: 0, purchases: [] };
        map.set(p.purchased_on, g);
      }
      g.total += p.total;
      g.purchases.push(p);
      sum += p.total;
    }
    const list = [...map.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
    return { days: list, monthTotal: sum };
  }, [purchases]);

  const maxDayTotal = Math.max(1, ...days.map((d) => d.total));

  // Chế độ cả năm: 12 tháng, mỗi tháng tổng tiền + số ngày có mua.
  const months = useMemo(() => {
    const list = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      total: 0,
      dayCount: 0,
    }));
    for (const d of days) {
      const m = Number(d.date.slice(5, 7));
      list[m - 1].total += d.total;
      list[m - 1].dayCount += 1;
    }
    return list;
  }, [days]);
  const monthsWithPurchases = months.filter((m) => m.total > 0).length;
  const maxMonthTotal = Math.max(1, ...months.map((m) => m.total));
  const [openDays, setOpenDays] = useState<Set<string>>(() => new Set(days.length > 0 ? [days[0].date] : []));

  function toggleDay(date: string) {
    setOpenDays((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  }

  const [fromInput, setFromInput] = useState(range?.from ?? "");
  const [toInput, setToInput] = useState(range?.to ?? "");

  function goToMonth(delta: number) {
    const next = shiftYearMonth(year, month, delta);
    router.push(`/mua-hang?year=${next.year}&month=${next.month}`);
  }

  function goToYear(y: number) {
    router.push(`/mua-hang?view=year&year=${y}`);
  }

  function pickMonth(value: string) {
    const [y, m] = value.split("-").map(Number);
    if (y && m) router.push(`/mua-hang?year=${y}&month=${m}`);
  }

  function searchRange(from: string, to: string) {
    if (!from && !to) return;
    const f = from || to;
    const t = to || from;
    router.push(`/mua-hang?from=${f}&to=${t}`);
  }

  function daysAgo(n: number): string {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString().slice(0, 10);
  }

  const monthValue = `${year}-${String(month).padStart(2, "0")}`;

  async function handleDelete(p: Purchase) {
    if (!confirm(`Xoá phiếu ${p.items.length} món, ${formatCurrency(p.total)}?`)) return;
    setDeletingId(p.id);
    try {
      const result = await deletePurchase(p.id);
      if (!result.ok) alert(result.error ?? "Không xoá được.");
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 pb-24">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Mua hàng</h1>
          <p className="text-sm text-slate-500">
            Gõ mỗi dòng một món (gas 10k), cuối tháng xem tổng theo ngày
          </p>
        </div>
        {!setupMissing && (
          <button
            onClick={() => setFormInitial({ purchasedOn: today })}
            className="shrink-0 rounded-lg bg-teal-600 px-3 py-2 text-sm font-medium text-white hover:bg-teal-700"
          >
            + Nhập mua hàng
          </button>
        )}
      </div>

      {setupMissing && (
        <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-800 ring-1 ring-amber-200">
          Chưa tạo bảng mua hàng trong Supabase. Chủ nhà cần chạy file
          <code className="mx-1 rounded bg-amber-100 px-1">supabase/migrations/0011_purchases.sql</code>
          trong Supabase Dashboard › SQL Editor.
        </p>
      )}

      <div className="space-y-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
        {range ? (
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-slate-800">
              {range.from === range.to
                ? `Ngày ${formatDate(range.from)}`
                : `Từ ${formatDate(range.from)} đến ${formatDate(range.to)}`}
            </span>
            <button
              onClick={() => router.push("/mua-hang")}
              className="shrink-0 rounded-lg px-2 py-1 text-sm text-teal-700 hover:bg-slate-50"
            >
              ✕ Xem theo tháng
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-sm">
              <button
                onClick={() => router.push(`/mua-hang?year=${year}&month=${month}`)}
                className={`rounded-lg py-1.5 ${!yearView ? "bg-white font-medium text-slate-800 shadow-sm" : "text-slate-500"}`}
              >
                Theo tháng
              </button>
              <button
                onClick={() => goToYear(year)}
                className={`rounded-lg py-1.5 ${yearView ? "bg-white font-medium text-slate-800 shadow-sm" : "text-slate-500"}`}
              >
                Cả năm
              </button>
            </div>
            {yearView ? (
              <div className="flex items-center justify-between">
                <button
                  onClick={() => goToYear(year - 1)}
                  className="rounded-lg px-3 py-1.5 text-slate-500 hover:bg-slate-50"
                  aria-label="Năm trước"
                >
                  ‹
                </button>
                <span className="font-medium text-slate-800">Năm {year}</span>
                <button
                  onClick={() => goToYear(year + 1)}
                  className="rounded-lg px-3 py-1.5 text-slate-500 hover:bg-slate-50"
                  aria-label="Năm sau"
                >
                  ›
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <button
                  onClick={() => goToMonth(-1)}
                  className="rounded-lg px-3 py-1.5 text-slate-500 hover:bg-slate-50"
                  aria-label="Tháng trước"
                >
                  ‹
                </button>
                <label className="flex items-center gap-1 font-medium text-slate-800">
                  Tháng
                  <input
                    type="month"
                    value={monthValue}
                    onChange={(e) => pickMonth(e.target.value)}
                    aria-label="Chọn tháng"
                    className="rounded-lg border border-slate-200 px-2 py-1 text-base"
                  />
                </label>
                <button
                  onClick={() => goToMonth(1)}
                  className="rounded-lg px-3 py-1.5 text-slate-500 hover:bg-slate-50"
                  aria-label="Tháng sau"
                >
                  ›
                </button>
              </div>
            )}
          </>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            searchRange(fromInput, toInput);
          }}
          className="space-y-2 border-t border-slate-100 pt-3"
        >
          <p className="text-sm font-medium text-slate-700">Tìm theo ngày</p>
          <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
            <label className="text-xs text-slate-500">
              Từ ngày
              <input
                type="date"
                value={fromInput}
                onChange={(e) => setFromInput(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-2 text-base text-slate-800"
              />
            </label>
            <label className="text-xs text-slate-500">
              Đến ngày
              <input
                type="date"
                value={toInput}
                onChange={(e) => setToInput(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-2 text-base text-slate-800"
              />
            </label>
            <button
              type="submit"
              disabled={!fromInput && !toInput}
              className="rounded-lg bg-teal-600 px-3 py-2.5 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              Tìm
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: "Hôm nay", from: today, to: today },
              { label: "Hôm qua", from: daysAgo(1), to: daysAgo(1) },
              { label: "7 ngày qua", from: daysAgo(6), to: today },
              { label: "30 ngày qua", from: daysAgo(29), to: today },
            ].map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => searchRange(q.from, q.to)}
                className={`rounded-full border px-2.5 py-1 text-xs ${
                  range?.from === q.from && range?.to === q.to
                    ? "border-teal-500 bg-teal-50 text-teal-700"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
        </form>
      </div>

      {yearView ? (
        <div className="grid grid-cols-3 gap-3">
          <Stat label={`Tổng chi năm ${year}`} value={formatCurrency(monthTotal)} strong />
          <Stat label="Số tháng có mua" value={String(monthsWithPurchases)} />
          <Stat
            label="Trung bình/tháng"
            value={formatCurrency(monthsWithPurchases ? Math.round(monthTotal / monthsWithPurchases) : 0)}
          />
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Tổng chi mua hàng" value={formatCurrency(monthTotal)} strong />
          <Stat label="Số ngày có mua" value={String(days.length)} />
          <Stat
            label="Trung bình/ngày"
            value={formatCurrency(days.length ? Math.round(monthTotal / days.length) : 0)}
          />
        </div>
      )}

      {yearView ? (
        <div className="space-y-2">
          <h2 className="font-medium text-slate-800">Tổng theo tháng</h2>
          <div className="divide-y divide-slate-100 rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
            {months.map((m) => (
              <button
                key={m.month}
                onClick={() => router.push(`/mua-hang?year=${year}&month=${m.month}`)}
                className="block w-full p-3 text-left hover:bg-slate-50"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-slate-800">Tháng {m.month}</p>
                    <p className="text-xs text-slate-500">
                      {m.dayCount ? `${m.dayCount} ngày có mua` : "Chưa có phiếu"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={m.total ? "font-semibold text-red-600" : "text-slate-400"}>
                      {formatCurrency(m.total)}
                    </span>
                    <span className="text-slate-400">›</span>
                  </div>
                </div>
                {m.total > 0 && (
                  <div className="mt-2 h-1.5 rounded-full bg-slate-100">
                    <div
                      className="h-1.5 rounded-full bg-red-400"
                      style={{ width: `${(m.total / maxMonthTotal) * 100}%` }}
                    />
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      ) : days.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-200">
          {range
            ? "Không có phiếu mua hàng nào trong khoảng ngày này."
            : "Chưa có phiếu mua hàng nào trong tháng này."}
        </p>
      ) : (
        <div className="space-y-2">
          <h2 className="font-medium text-slate-800">Tổng theo ngày</h2>
          {days.map((day) => {
            const open = openDays.has(day.date);
            return (
              <div key={day.date} className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
                <button
                  onClick={() => toggleDay(day.date)}
                  className="w-full p-3 text-left"
                  aria-expanded={open}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-slate-800">
                        {weekdayOf(day.date)}, {formatDate(day.date)}
                        {day.date === today && (
                          <span className="ml-2 rounded-full bg-teal-50 px-2 py-0.5 text-xs text-teal-700">
                            Hôm nay
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">{day.purchases.length} phiếu</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-red-600">{formatCurrency(day.total)}</span>
                      <span className="text-slate-400">{open ? "▴" : "▾"}</span>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-slate-100">
                    <div
                      className="h-1.5 rounded-full bg-red-400"
                      style={{ width: `${(day.total / maxDayTotal) * 100}%` }}
                    />
                  </div>
                </button>

                {open && (
                  <div className="space-y-2 border-t border-slate-100 p-3">
                    {day.purchases.map((p) => (
                      <div key={p.id} className="rounded-xl border border-slate-200 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            {p.category !== "Mua hàng" && (
                              <p className="font-medium text-slate-800">{p.category}</p>
                            )}
                            <p className="text-xs text-slate-500">
                              {p.buyer_name ? `Người nhập: ${p.buyer_name}` : "Không rõ người nhập"}
                            </p>
                          </div>
                          <span className="font-medium text-slate-800">{formatCurrency(p.total)}</span>
                        </div>
                        <ul className="mt-2 space-y-0.5 text-sm text-slate-600">
                          {p.items.map((it, i) => (
                            <li key={i} className="flex justify-between gap-2">
                              <span>
                                {it.name}
                                {(it.quantity !== 1 || it.unit) && (
                                  <span className="text-slate-400">
                                    {" "}
                                    {formatQty(it.quantity)}
                                    {it.unit ? ` ${it.unit}` : ""} × {formatCurrency(it.unit_price)}
                                  </span>
                                )}
                              </span>
                              <span>{formatCurrency(Math.round(it.quantity * it.unit_price))}</span>
                            </li>
                          ))}
                        </ul>
                        {p.note && <p className="mt-2 text-xs text-slate-500">Ghi chú: {p.note}</p>}
                        {editable.has(p.id) && (
                          <div className="mt-2 flex justify-end gap-3 text-sm">
                            <button
                              onClick={() =>
                                setFormInitial({
                                  id: p.id,
                                  purchasedOn: p.purchased_on,
                                  category: p.category,
                                  items: p.items,
                                  note: p.note ?? "",
                                })
                              }
                              className="text-teal-700 hover:underline"
                            >
                              Sửa
                            </button>
                            <button
                              onClick={() => handleDelete(p)}
                              disabled={deletingId === p.id}
                              className="text-red-600 hover:underline disabled:opacity-50"
                            >
                              Xoá
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {formInitial && <PurchaseFormModal initial={formInitial} onClose={() => setFormInitial(null)} />}
    </div>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-1 ${strong ? "text-lg font-semibold text-red-600" : "font-medium text-slate-800"}`}>
        {value}
      </p>
    </div>
  );
}
