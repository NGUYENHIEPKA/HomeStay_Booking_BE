"use client";

import { formatNumberVN, parseNumberVN } from "@/lib/format";

export function MoneyInput({
  value,
  onChange,
  placeholder = "0",
}: {
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <input
        type="text"
        inputMode="numeric"
        value={formatNumberVN(value)}
        onChange={(e) => onChange(parseNumberVN(e.target.value))}
        placeholder={placeholder}
        className="w-full rounded-xl border border-slate-300 px-3 py-2.5 pr-9 text-base focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
      />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-slate-400">
        đ
      </span>
    </div>
  );
}
