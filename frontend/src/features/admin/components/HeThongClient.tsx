"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { GuestSource, Unit } from "@/lib/supabase/types";
import { formatCurrency } from "@/lib/format";
import { MoneyInput } from "@/components/common/MoneyInput";
import {
  createGuestSource,
  createUnits,
  setGuestSourceActive,
  updateGuestSourceName,
  updateUnit,
  updateUnitIcalUrl,
  syncUnitIcalNow,
} from "../actions/he-thong";

export function HeThongClient({
  units,
  guestSources,
}: {
  units: Unit[];
  guestSources: GuestSource[];
}) {
  return (
    <div className="space-y-6">
      <UnitsSection units={units} />
      <GuestSourcesSection guestSources={guestSources} />
    </div>
  );
}

function UnitsSection({ units }: { units: Unit[] }) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState(0);
  const [icalUrl, setIcalUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [newUnits, setNewUnits] = useState("");

  async function addUnits() {
    setBusy(true);
    setError(null);
          const unitsArray = newUnits.split(/[,\n]/).map(u => u.trim()).filter(Boolean);
      const r = await createUnits(unitsArray);
    setBusy(false);
    if (!r.ok) {
      setError(r.error ?? "Không thêm được.");
      return;
    }
    setNewUnits("");
    router.refresh();
  }

  function startEdit(u: Unit) {
    setEditingId(u.id);
    setName(u.name);
    setPrice(u.base_price);
    setIcalUrl(u.ical_url ?? "");
    setError(null);
  }

  async function save(unitId: string) {
    setBusy(true);
    try {
      // Chạy tuần tự (không Promise.all): nếu tên/giá không hợp lệ, dừng
      // lại ngay, không lưu link iCal - tránh lưu được 1 nửa khi có lỗi mà
      // người dùng không biết phần nào đã lưu, phần nào chưa.
      const result = await updateUnit(unitId, { name, basePrice: price });
      if (!result.ok) {
        setError(result.error ?? "Không lưu được.");
        return;
      }
      const icalResult = await updateUnitIcalUrl(unitId, icalUrl);
      if (!icalResult.ok) {
        setError(icalResult.error ?? "Không lưu được link iCal.");
        return;
      }
      setEditingId(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Có lỗi không xác định xảy ra.");
    } finally {
      setBusy(false);
    }
  }

  async function syncNow(unitId: string) {
    setSyncingId(unitId);
    setSyncMessage(null);
    try {
      const res = await syncUnitIcalNow(unitId);
      if (!res.ok) {
        setSyncMessage(`Lỗi đồng bộ: ${res.error}`);
        return;
      }
      setSyncMessage(
        `Đã đồng bộ: thêm mới ${res.result?.imported ?? 0}, huỷ ${res.result?.cancelled ?? 0} (do khách huỷ bên ngoài)${
          res.result && (res.result.skipped ?? 0) > 0
            ? `, bỏ qua ${res.result.skipped} (trùng lịch với booking thật hoặc dữ liệu ngày không hợp lệ)`
            : ""
        }.`
      );
      router.refresh();
    } catch (err) {
      setSyncMessage(err instanceof Error ? `Lỗi đồng bộ: ${err.message}` : "Có lỗi không xác định xảy ra.");
    } finally {
      setSyncingId(null);
    }
  }

  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Chỗ ở ({units.length})
      </h2>
      <p className="mb-2 text-xs text-slate-400">
        Giá niêm yết chỉ để tham khảo (hiển thị cho nhân viên và trả lời bot tra
        phòng trống) - mỗi booking vẫn nhập tay Giá thoả thuận riêng như cũ.
      </p>
      {units.length === 0 && (
        <p className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Bắt đầu bằng việc thêm chỗ ở (phòng, bungalow, lều...) của bạn ở khung bên dưới.
        </p>
      )}
      <div className="mb-3 space-y-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <label className="block text-xs text-slate-500">
          Thêm chỗ ở mới (nhiều chỗ: ngăn cách bằng dấu phẩy hoặc xuống dòng)
        </label>
        <textarea
          value={newUnits}
          onChange={(e) => setNewUnits(e.target.value)}
          rows={2}
          placeholder="Phòng 101, Phòng 102, Bungalow 1"
          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
        />
        <button
          disabled={busy || !newUnits.trim()}
          onClick={addUnits}
          className="rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
        >
          + Thêm
        </button>
        {error && editingId === null && <p className="text-sm text-red-600">{error}</p>}
      </div>
      <div className="divide-y divide-slate-100 rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        {units.map((u) => (
          <div key={u.id} className="px-4 py-3">
            {editingId === u.id ? (
              <div className="space-y-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-500">Tên chỗ ở</label>
                  <input
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-500">
                    Giá niêm yết / đêm
                  </label>
                  <MoneyInput value={price} onChange={setPrice} />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-500">
                    Link iCal Airbnb/Booking.com (không bắt buộc)
                  </label>
                  <input
                    value={icalUrl}
                    onChange={(e) => setIcalUrl(e.target.value)}
                    placeholder="https://www.airbnb.com/calendar/ical/..."
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                  />
                  <p className="mt-1 text-xs text-slate-400">
                    Lấy từ trang quản lý lịch của Airbnb/Booking.com (mục xuất/export
                    calendar) - dán vào đây để app tự chặn ngày đã có khách đặt qua
                    kênh đó, tránh trùng lịch.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => save(u.id)}
                    disabled={busy}
                    className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white"
                  >
                    Lưu
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600"
                  >
                    Huỷ
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <p className="text-sm text-slate-800">{u.name}</p>
                  <p className="text-xs text-slate-400">
                    {u.base_price > 0 ? `${formatCurrency(u.base_price)}/đêm` : "Chưa đặt giá niêm yết"}
                    {u.ical_url ? " · 🔗 Đã liên kết Airbnb/Booking.com" : ""}
                  </p>
                </div>
                {u.ical_url && (
                  <button
                    onClick={() => syncNow(u.id)}
                    disabled={syncingId === u.id}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600 disabled:opacity-50"
                  >
                    {syncingId === u.id ? "Đang đồng bộ..." : "Đồng bộ ngay"}
                  </button>
                )}
                <button
                  onClick={() => startEdit(u)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600"
                >
                  Sửa
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      {syncMessage && <p className="mt-2 text-xs text-slate-500">{syncMessage}</p>}
    </section>
  );
}

function GuestSourcesSection({ guestSources }: { guestSources: GuestSource[] }) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd() {
    if (!newName.trim()) return;
    setBusy(true);
    const result = await createGuestSource({ name: newName });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Không thêm được.");
      return;
    }
    setNewName("");
    router.refresh();
  }

  async function handleSave(id: string) {
    setBusy(true);
    const result = await updateGuestSourceName(id, value);
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Không lưu được.");
      return;
    }
    setEditingId(null);
    router.refresh();
  }

  async function handleToggleActive(source: GuestSource) {
    setBusy(true);
    await setGuestSourceActive(source.id, !source.is_active);
    setBusy(false);
    router.refresh();
  }

  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Nguồn khách
      </h2>
      <div className="divide-y divide-slate-100 rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        {guestSources.map((s) => (
          <div key={s.id} className="flex items-center gap-2 px-4 py-3">
            {editingId === s.id ? (
              <>
                <input
                  autoFocus
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                />
                <button
                  onClick={() => handleSave(s.id)}
                  disabled={busy}
                  className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white"
                >
                  Lưu
                </button>
                <button
                  onClick={() => setEditingId(null)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600"
                >
                  Huỷ
                </button>
              </>
            ) : (
              <>
                <span className={`flex-1 text-sm ${s.is_active ? "text-slate-800" : "text-slate-400 line-through"}`}>
                  {s.name}
                </span>
                <button
                  onClick={() => {
                    setEditingId(s.id);
                    setValue(s.name);
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600"
                >
                  Sửa
                </button>
                <button
                  onClick={() => handleToggleActive(s)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600"
                >
                  {s.is_active ? "Ẩn" : "Hiện"}
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      <div className="mt-3 flex gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Thêm nguồn khách mới..."
          className="flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
        />
        <button
          onClick={handleAdd}
          disabled={busy || !newName.trim()}
          className="rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
        >
          Thêm
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </section>
  );
}
