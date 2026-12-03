"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { TransactionType } from "@/lib/supabase/types";
import { MoneyInput } from "@/components/common/MoneyInput";
import { todayISO } from "@/lib/format";
import {
  createTransaction,
  updateTransaction,
  type TransactionInput,
} from "../actions";

export interface TransactionFormInitial {
  id?: string;
  type?: TransactionType;
  category?: string;
  amount?: number;
  occurredOn?: string;
  note?: string;
}

const EXPENSE_CHIPS = ["Điện nước", "Sửa chữa", "Vật tư/đồ dùng", "Lương nhân viên", "Khác"];
const INCOME_CHIPS = ["Dịch vụ thêm", "Bán đồ ăn/uống", "Cho thuê xe", "Khác"];

export function TransactionFormModal({
  initial,
  onClose,
}: {
  initial: TransactionFormInitial;
  onClose: () => void;
}) {
  const router = useRouter();
  const isEditing = Boolean(initial.id);

  const [type, setType] = useState<TransactionType>(initial.type ?? "expense");
  const [category, setCategory] = useState(initial.category ?? "");
  const [amount, setAmount] = useState(initial.amount ?? 0);
  const [occurredOn, setOccurredOn] = useState(initial.occurredOn ?? todayISO());
  const [note, setNote] = useState(initial.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const chips = type === "income" ? INCOME_CHIPS : EXPENSE_CHIPS;

  async function handleSave() {
    setError(null);
    setSaving(true);

    try {
      const input: TransactionInput = { type, category, amount, occurredOn, note };
      const result = isEditing
        ? await updateTransaction(initial.id!, input)
        : await createTransaction(input);

      if (!result.ok) {
        setError(result.error ?? "Có lỗi xảy ra.");
        return;
      }
      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Có lỗi không xác định xảy ra.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-white md:flex md:items-center md:justify-center md:bg-black/40">
      <div className="flex h-full w-full flex-col overflow-y-auto bg-white md:h-auto md:max-h-[92vh] md:w-full md:max-w-md md:rounded-2xl md:shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="font-semibold text-slate-900">
            {isEditing ? "Sửa khoản thu/chi" : "Thêm khoản thu/chi"}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600" aria-label="Đóng">
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 p-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setType("income")}
              className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium ${
                type === "income"
                  ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 text-slate-500"
              }`}
            >
              Khoản thu
            </button>
            <button
              type="button"
              onClick={() => setType("expense")}
              className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium ${
                type === "expense"
                  ? "border-red-500 bg-red-50 text-red-700"
                  : "border-slate-200 text-slate-500"
              }`}
            >
              Khoản chi
            </button>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Danh mục</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Vd: Điện nước, sửa chữa..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {chips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setCategory(chip)}
                  className="rounded-full border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Số tiền</label>
            <MoneyInput value={amount} onChange={setAmount} />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Ngày</label>
            <input
              type="date"
              value={occurredOn}
              onChange={(e) => setOccurredOn(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Ghi chú (không bắt buộc)</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <div className="border-t border-slate-200 p-4">
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full rounded-xl bg-teal-600 py-3 font-medium text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {saving ? "Đang lưu..." : "Lưu"}
          </button>
        </div>
      </div>
    </div>
  );
}
