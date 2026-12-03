"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { GuestSource, Unit, BookingStatus } from "@/lib/supabase/types";
import { BOOKING_STATUS_LABEL } from "@/lib/supabase/types";
import { addDaysISO, diffDaysISO, formatCurrency } from "@/lib/format";
import { MoneyInput } from "@/components/common/MoneyInput";
import {
  createBooking,
  updateBooking,
  deleteBooking,
  getAvailability,
  searchGuests,
  type BookingFormInput,
  type GuestSuggestion,
} from "../actions";

export interface BookingFormInitial {
  id?: string;
  guestName?: string;
  phone?: string;
  checkIn?: string;
  checkOut?: string;
  deposit?: number;
  agreedPrice?: number;
  adults?: number;
  children?: number;
  sourceId?: string | null;
  note?: string;
  status?: BookingStatus;
  unitIds?: string[];
}

const STATUS_OPTIONS: BookingStatus[] = [
  "unconfirmed",
  "checked_in",
  "checked_out",
  "cancelled",
];

export function BookingFormModal({
  units,
  guestSources,
  initial,
  onClose,
}: {
  units: Unit[];
  guestSources: GuestSource[];
  initial: BookingFormInitial;
  onClose: () => void;
}) {
  const router = useRouter();
  const isEditing = Boolean(initial.id);

  const [guestName, setGuestName] = useState(initial.guestName ?? "");
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [checkIn, setCheckIn] = useState(initial.checkIn ?? "");
  const [checkOut, setCheckOut] = useState(initial.checkOut ?? "");
  const [deposit, setDeposit] = useState(initial.deposit ?? 0);
  const [agreedPrice, setAgreedPrice] = useState(initial.agreedPrice ?? 0);
  const [adults, setAdults] = useState(initial.adults ?? 2);
  const [children, setChildren] = useState(initial.children ?? 0);
  const [sourceId, setSourceId] = useState<string | null>(initial.sourceId ?? null);
  const [note, setNote] = useState(initial.note ?? "");
  const [status, setStatus] = useState<BookingStatus>(initial.status ?? "unconfirmed");
  const [unitIds, setUnitIds] = useState<string[]>(initial.unitIds ?? []);

  const [occupied, setOccupied] = useState<Record<string, string>>({});
  const [guestQuery, setGuestQuery] = useState("");
  const [guestSuggestions, setGuestSuggestions] = useState<GuestSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const suggestTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const totalGuests = (Number(adults) || 0) + (Number(children) || 0);
  const checkOutInvalid = Boolean(checkIn && checkOut && checkOut <= checkIn);

  useEffect(() => {
    let active = true;
    const hasValidRange = Boolean(checkIn && checkOut && checkOut > checkIn);
    const request = hasValidRange
      ? getAvailability(checkIn, checkOut, initial.id)
      : Promise.resolve([]);

    request.then((rows) => {
      if (!active) return;
      const map: Record<string, string> = {};
      for (const row of rows) map[row.unitId] = row.guestName;
      setOccupied(map);
    });

    return () => {
      active = false;
    };
  }, [checkIn, checkOut, initial.id]);

  function handleGuestNameChange(value: string) {
    setGuestName(value);
    setGuestQuery(value);
    if (suggestTimer.current) clearTimeout(suggestTimer.current);
    if (value.trim().length < 2) {
      setGuestSuggestions([]);
      return;
    }
    suggestTimer.current = setTimeout(async () => {
      const results = await searchGuests(value);
      setGuestSuggestions(results);
    }, 300);
  }

  function pickSuggestion(s: GuestSuggestion) {
    setGuestName(s.guestName);
    setPhone(s.phone ?? "");
    setShowSuggestions(false);
  }

  function handleCheckInChange(value: string) {
    setCheckIn(value);
    if (value) {
      setCheckOut(addDaysISO(value, 1));
    }
  }

  function toggleUnit(unitId: string) {
    if (occupied[unitId] && !unitIds.includes(unitId)) return;
    setUnitIds((prev) =>
      prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId]
    );
  }

  const selectedUnits = useMemo(
    () => units.filter((u) => unitIds.includes(u.id)),
    [units, unitIds]
  );
  const availableUnits = useMemo(
    () => units.filter((u) => !unitIds.includes(u.id)),
    [units, unitIds]
  );

  const nights = checkIn && checkOut && checkOut > checkIn ? diffDaysISO(checkIn, checkOut) : 0;
  const suggestedTotal = selectedUnits.reduce((sum, u) => sum + u.base_price, 0) * nights;

  async function handleSave() {
    setError(null);

    if (!checkIn || !checkOut) {
      setError("Vui lòng chọn ngày nhận và trả phòng.");
      return;
    }
    if (checkOut <= checkIn) {
      setError("Ngày trả phòng phải sau ngày nhận phòng.");
      return;
    }

    const input: BookingFormInput = {
      guestName,
      phone,
      checkIn,
      checkOut,
      deposit: Number(deposit) || 0,
      agreedPrice: Number(agreedPrice) || 0,
      adults: Number(adults) || 0,
      children: Number(children) || 0,
      sourceId,
      note,
      status,
      unitIds,
    };

    setSaving(true);
    const result = isEditing
      ? await updateBooking(initial.id!, input)
      : await createBooking(input);
    setSaving(false);

    if (!result.ok) {
      setError(result.error ?? "Có lỗi xảy ra, vui lòng thử lại.");
      return;
    }

    router.refresh();
    onClose();
  }

  async function handleDelete() {
    if (!initial.id) return;
    if (!confirm(`Xoá booking của "${guestName}"? Hành động này không thể hoàn tác.`)) return;
    setDeleting(true);
    const result = await deleteBooking(initial.id);
    setDeleting(false);
    if (!result.ok) {
      setError(result.error ?? "Không xoá được booking.");
      return;
    }
    router.refresh();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-white md:flex md:items-center md:justify-center md:bg-black/40">
      <div className="flex h-full w-full flex-col overflow-y-auto bg-white md:h-auto md:max-h-[92vh] md:w-full md:max-w-lg md:rounded-2xl md:shadow-xl">
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-4 py-3">
          <h2 className="text-base font-semibold text-slate-900">
            {isEditing ? "Sửa booking" : "Thêm booking"}
          </h2>
          <button onClick={onClose} className="rounded-full p-1 text-slate-400 hover:bg-slate-100">
            ✕
          </button>
        </div>

        <div className="space-y-4 px-4 py-4">
          <div className="relative">
            <label className="mb-1 block text-sm font-medium text-slate-700">Họ tên khách</label>
            <div className="flex gap-2">
              <input
                value={guestName}
                onChange={(e) => handleGuestNameChange(e.target.value)}
                onFocus={() => setShowSuggestions(true)}
                placeholder="Nguyễn Văn A"
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-base focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
              />
              <button
                type="button"
                onClick={() => setShowSuggestions((s) => !s)}
                className="rounded-xl border border-slate-300 px-3 text-lg"
                title="Tìm khách cũ"
              >
                🔍
              </button>
            </div>
            {showSuggestions && guestQuery.length >= 2 && guestSuggestions.length > 0 && (
              <div className="absolute z-10 mt-1 w-full rounded-xl border border-slate-200 bg-white shadow-lg">
                {guestSuggestions.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => pickSuggestion(s)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-50"
                  >
                    <span>{s.guestName}</span>
                    <span className="text-slate-400">{s.phone}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Số điện thoại</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09xxxxxxxx"
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Ngày nhận phòng</label>
              <input
                type="date"
                value={checkIn}
                onChange={(e) => handleCheckInChange(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Ngày trả phòng</label>
              <input
                type="date"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2.5 text-base focus:outline-none focus:ring-2 ${
                  checkOutInvalid
                    ? "border-red-300 focus:border-red-500 focus:ring-red-100"
                    : "border-slate-300 focus:border-teal-500 focus:ring-teal-100"
                }`}
              />
              {checkOutInvalid && (
                <p className="mt-1 text-xs text-red-600">
                  Ngày trả phòng phải sau ngày nhận phòng.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Tiền trả trước</label>
              <MoneyInput value={deposit} onChange={setDeposit} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Giá thoả thuận</label>
              <MoneyInput value={agreedPrice} onChange={setAgreedPrice} />
              {suggestedTotal > 0 && (
                <p className="mt-1 text-xs text-slate-400">
                  Giá niêm yết tham khảo ({nights} đêm): {formatCurrency(suggestedTotal)}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Số người lớn</label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={adults}
                onChange={(e) => setAdults(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Số trẻ em</label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={children}
                onChange={(e) => setChildren(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>
          <p className="text-sm text-slate-500">Tổng số người: {totalGuests}</p>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Nguồn khách</label>
            <select
              value={sourceId ?? ""}
              onChange={(e) => setSourceId(e.target.value || null)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            >
              <option value="">-- Chọn nguồn khách --</option>
              {guestSources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Ghi chú</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Ví dụ: tặng lẩu, BBQ..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Trạng thái</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as BookingStatus)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {BOOKING_STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Chọn chỗ ở</label>

            {selectedUnits.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {selectedUnits.map((u) => (
                  <span
                    key={u.id}
                    className="flex items-center gap-1 rounded-full bg-teal-600 px-3 py-1.5 text-sm text-white"
                  >
                    {u.name}
                    <button type="button" onClick={() => toggleUnit(u.id)} className="ml-1">
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {availableUnits.map((u) => {
                const isOccupied = Boolean(occupied[u.id]);
                return (
                  <button
                    key={u.id}
                    type="button"
                    disabled={isOccupied}
                    onClick={() => toggleUnit(u.id)}
                    title={isOccupied ? `Đã có khách: ${occupied[u.id]}` : undefined}
                    className={`rounded-full border px-3 py-1.5 text-sm ${
                      isOccupied
                        ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                        : "border-slate-300 text-slate-700 hover:border-teal-500 hover:text-teal-700"
                    }`}
                  >
                    {u.name}
                    {isOccupied ? ` (đã có khách)` : ""}
                  </button>
                );
              })}
            </div>
          </div>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        </div>

        <div className="sticky bottom-0 flex gap-2 border-t border-slate-100 bg-white px-4 py-3">
          {isEditing && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
            >
              {deleting ? "Đang xoá..." : "Xoá"}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Huỷ
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {saving ? "Đang lưu..." : "Lưu"}
          </button>
        </div>
      </div>
    </div>
  );
}
