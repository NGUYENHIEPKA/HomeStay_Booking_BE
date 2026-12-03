"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Transaction } from "@/lib/supabase/types";
import { formatCurrency, formatDate, shiftYearMonth } from "@/lib/format";
import { deleteTransaction } from "../actions";
import { TransactionFormModal, type TransactionFormInitial } from "./TransactionFormModal";

const MONTH_LABELS = [
  "Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5", "Tháng 6",
  "Tháng 7", "Tháng 8", "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12",
];

export function ThuChiClient({
  year,
  month,
  transactions,
  bookingRevenueTotal,
  bookingRevenueCount,
  purchaseTotal,
  purchaseCount,
}: {
  year: number;
  month: number;
  transactions: Transaction[];
  bookingRevenueTotal: number;
  bookingRevenueCount: number;
  purchaseTotal: number;
  purchaseCount: number;
}) {
  const router = useRouter();
  const [formInitial, setFormInitial] = useState<TransactionFormInitial | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { incomeTotal, expenseTotal } = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of transactions) {
      if (t.type === "income") income += t.amount;
      else expense += t.amount;
    }
    return { incomeTotal: income, expenseTotal: expense };
  }, [transactions]);

  const totalIn = bookingRevenueTotal + incomeTotal;
  const profit = totalIn - expenseTotal - purchaseTotal;

  function goToMonth(delta: number) {
    const next = shiftYearMonth(year, month, delta);
    router.push(`/quan-ly/thu-chi?year=${next.year}&month=${next.month}`);
  }

  async function handleDelete(id: string) {
    if (!confirm("Xoá khoản này?")) return;
    setDeletingId(id);
    try {
      await deleteTransaction(id);
      router.refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Có lỗi xảy ra khi xoá.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 pb-24">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Quản lý thu chi</h1>
        <p className="text-sm text-slate-500">
          Doanh thu tiền phòng tự tính từ booking, chỉ cần nhập khoản thu thêm/chi phí
        </p>
      </div>

      <div className="flex items-center justify-between rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
        <button
          onClick={() => goToMonth(-1)}
          className="rounded-lg px-3 py-1.5 text-slate-500 hover:bg-slate-50"
          aria-label="Tháng trước"
        >
          ‹
        </button>
        <span className="font-medium text-slate-800">
          {MONTH_LABELS[month - 1]}/{year}
        </span>
        <button
          onClick={() => goToMonth(1)}
          className="rounded-lg px-3 py-1.5 text-slate-500 hover:bg-slate-50"
          aria-label="Tháng sau"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <SummaryCard
          label={`Doanh thu phòng (${bookingRevenueCount} booking)`}
          value={bookingRevenueTotal}
          tone="slate"
        />
        <SummaryCard label="Thu khác" value={incomeTotal} tone="emerald" />
        <SummaryCard label="Chi phí khác" value={expenseTotal} tone="red" negative />
        <Link href={`/mua-hang?year=${year}&month=${month}`}>
          <SummaryCard
            label={`Mua hàng (${purchaseCount} phiếu) ›`}
            value={purchaseTotal}
            tone="red"
            negative
          />
        </Link>
      </div>

      <SummaryCard label="Lợi nhuận" value={profit} tone={profit >= 0 ? "emerald" : "red"} bold />

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-medium text-slate-800">Khoản thu/chi đã nhập</h2>
          <button
            onClick={() => setFormInitial({})}
            className="rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-700"
          >
            + Thêm
          </button>
        </div>

        {transactions.length === 0 ? (
          <p className="rounded-2xl bg-white p-4 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-200">
            Chưa có khoản thu/chi nào trong tháng này.
          </p>
        ) : (
          <div className="space-y-2">
            {transactions.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200"
              >
                <button
                  onClick={() =>
                    setFormInitial({
                      id: t.id,
                      type: t.type,
                      category: t.category,
                      amount: t.amount,
                      occurredOn: t.occurred_on,
                      note: t.note ?? "",
                    })
                  }
                  className="flex-1 text-left"
                >
                  <p className="font-medium text-slate-800">{t.category}</p>
                  <p className="text-xs text-slate-500">
                    {formatDate(t.occurred_on)}
                    {t.note ? ` · ${t.note}` : ""}
                  </p>
                </button>
                <span
                  className={`font-medium ${t.type === "income" ? "text-emerald-600" : "text-red-600"}`}
                >
                  {t.type === "income" ? "+" : "-"}
                  {formatCurrency(t.amount)}
                </span>
                <button
                  onClick={() => handleDelete(t.id)}
                  disabled={deletingId === t.id}
                  className="text-slate-300 hover:text-red-500 disabled:opacity-50"
                  aria-label="Xoá"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {formInitial && (
        <TransactionFormModal initial={formInitial} onClose={() => setFormInitial(null)} />
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone,
  bold,
  negative,
}: {
  label: string;
  value: number;
  tone: "slate" | "emerald" | "red";
  bold?: boolean;
  negative?: boolean;
}) {
  const toneClass =
    tone === "emerald" ? "text-emerald-600" : tone === "red" ? "text-red-600" : "text-slate-700";
  return (
    <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-1 text-lg ${bold ? "font-semibold" : "font-medium"} ${toneClass}`}>
        {negative && value > 0 ? "-" : ""}
        {formatCurrency(value)}
      </p>
    </div>
  );
}
