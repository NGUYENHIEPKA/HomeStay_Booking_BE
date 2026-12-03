"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { PurchaseItem } from "@/lib/supabase/types";
import { formatCurrency, todayISO } from "@/lib/format";
import { formatPurchaseLine, parsePurchaseText } from "../services/parse-purchase";
import { createPurchase, updatePurchase } from "../actions";

export interface PurchaseFormInitial {
  id?: string;
  purchasedOn?: string;
  category?: string;
  items?: PurchaseItem[];
  note?: string;
}

const inputClass =
  "w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100";

// Món cũ (nhập kiểu số lượng × đơn giá) đổi về 1 dòng "tên số tiền".
function itemsToText(items: PurchaseItem[] | undefined): string {
  if (!items?.length) return "";
  return items
    .map((it) => {
      const label =
        it.quantity === 1 && !it.unit
          ? it.name
          : `${it.name} ${String(it.quantity).replace(".", ",")}${it.unit ? ` ${it.unit}` : ""}`;
      return formatPurchaseLine(label, Math.round(it.quantity * it.unit_price));
    })
    .join("\n");
}

export function PurchaseFormModal({
  initial,
  onClose,
}: {
  initial: PurchaseFormInitial;
  onClose: () => void;
}) {
  const router = useRouter();
  const isEditing = Boolean(initial.id);

  const [purchasedOn, setPurchasedOn] = useState(initial.purchasedOn ?? todayISO());
  const [text, setText] = useState(() => itemsToText(initial.items));
  const [note, setNote] = useState(initial.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const lines = useMemo(() => parsePurchaseText(text), [text]);
  const badLines = lines.filter((l) => !l.ok);
  const total = lines.reduce((sum, l) => sum + (l.ok ? l.amount : 0), 0);

  async function handleSave() {
    setError(null);
    if (lines.length === 0) {
      setError("Gõ ít nhất 1 dòng, vd: gas 10k");
      return;
    }
    if (badLines.length > 0) {
      setError("Có dòng chưa đọc được (tô đỏ bên dưới). Sửa lại rồi lưu.");
      return;
    }
    setSaving(true);
    try {
      const input = {
        purchasedOn,
        category: initial.category ?? "",
        note,
        paymentMethod: "cash" as const,
        items: lines.flatMap((l) =>
          l.ok ? [{ name: l.name, quantity: 1, unit: "", unitPrice: l.amount, amount: l.amount }] : []
        ),
      };
      const result = isEditing ? await updatePurchase(initial.id!, input) : await createPurchase(input);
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
      <div className="flex h-full w-full flex-col overflow-y-auto bg-white md:h-auto md:max-h-[92vh] md:w-full md:max-w-lg md:rounded-2xl md:shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="font-semibold text-slate-900">
            {isEditing ? "Sửa phiếu mua hàng" : "Nhập mua hàng"}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600" aria-label="Đóng">
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 p-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Ngày mua</label>
            <input
              type="date"
              value={purchasedOn}
              onChange={(e) => setPurchasedOn(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Mỗi dòng một món: tên + số tiền
            </label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={8}
              autoFocus
              placeholder={"gas 10k\ngà 20k\nnước mắm 20k"}
              className={`${inputClass} font-mono leading-relaxed`}
            />
            <p className="mt-1 text-xs text-slate-500">
              Viết được: 10k, 10 nghìn, 10.000, 1tr, 1tr5. Số dưới 1000 hiểu là nghìn (gà 20 = 20.000đ).
            </p>
          </div>

          {lines.length > 0 && (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
              {lines.map((l, i) =>
                l.ok ? (
                  <li key={i} className="flex justify-between gap-2 px-3 py-1.5">
                    <span className="text-slate-700">{l.name}</span>
                    <span className="font-medium text-slate-800">{formatCurrency(l.amount)}</span>
                  </li>
                ) : (
                  <li key={i} className="flex justify-between gap-2 bg-red-50 px-3 py-1.5 text-red-700">
                    <span>{l.raw}</span>
                    <span className="shrink-0 text-xs">{l.error}</span>
                  </li>
                )
              )}
            </ul>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Ghi chú (không bắt buộc)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Vd: mua ở chợ Bắc Hà"
              className={inputClass}
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <div className="space-y-2 border-t border-slate-200 p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-600">Tổng ({lines.filter((l) => l.ok).length} món)</span>
            <span className="text-lg font-semibold text-red-600">{formatCurrency(total)}</span>
          </div>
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
