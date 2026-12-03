"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@/lib/supabase/types";
import {
  changeAccountPassword,
  createStaffAccount,
  setAccountLocked,
  updateAccountProfile,
  type StaffAccount,
} from "../actions/tai-khoan";

export function TaiKhoanClient({
  accounts,
  currentUserId,
}: {
  accounts: StaffAccount[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [showAdd, setShowAdd] = useState(false);

  return (
    <div className="space-y-4">
      <button
        onClick={() => setShowAdd((s) => !s)}
        className="w-full rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-medium text-white"
      >
        {showAdd ? "Đóng" : "+ Thêm nhân viên"}
      </button>

      {showAdd && <AddAccountForm onDone={() => { setShowAdd(false); router.refresh(); }} />}

      <div className="space-y-3">
        {accounts.map((acc) => (
          <AccountRow
            key={acc.id}
            account={acc}
            isSelf={acc.id === currentUserId}
            onChanged={() => router.refresh()}
          />
        ))}
      </div>
    </div>
  );
}

function AddAccountForm({ onDone }: { onDone: () => void }) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("staff");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const result = await createStaffAccount({ fullName, email, password, role });
    setSaving(false);
    if (!result.ok) {
      setError(result.error ?? "Không tạo được tài khoản.");
      return;
    }
    onDone();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
    >
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">Họ tên</label>
        <input
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">Email đăng nhập</label>
        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nhanvien1@homestay.vn"
          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">Mật khẩu ban đầu</label>
        <input
          required
          type="text"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Ít nhất 6 ký tự"
          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">Vai trò</label>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as Role)}
          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base"
        >
          <option value="staff">Nhân viên</option>
          <option value="admin">Quản trị viên</option>
        </select>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button
        type="submit"
        disabled={saving}
        className="w-full rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
      >
        {saving ? "Đang tạo..." : "Tạo tài khoản"}
      </button>
    </form>
  );
}

function AccountRow({
  account,
  isSelf,
  onChanged,
}: {
  account: StaffAccount;
  isSelf: boolean;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(account.fullName);
  const [role, setRole] = useState<Role>(account.role);
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleToggleLock() {
    setBusy(true);
    setError(null);
    const result = await setAccountLocked(account.id, !account.locked);
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Không thực hiện được.");
      return;
    }
    onChanged();
  }

  async function handleSaveProfile() {
    setBusy(true);
    setError(null);
    const result = await updateAccountProfile(account.id, { fullName, role });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Không lưu được.");
      return;
    }
    setEditing(false);
    onChanged();
  }

  async function handleChangePassword() {
    if (!newPassword) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    const result = await changeAccountPassword(account.id, newPassword);
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Không đổi được mật khẩu.");
      return;
    }
    setNewPassword("");
    setMessage("Đã đổi mật khẩu.");
  }

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div className="flex items-start justify-between gap-2">
        <div>
          {editing ? (
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mb-1 rounded-lg border border-slate-300 px-2 py-1 text-sm"
            />
          ) : (
            <p className="font-medium text-slate-900">
              {account.fullName} {isSelf && <span className="text-xs text-slate-400">(bạn)</span>}
            </p>
          )}
          <p className="text-xs text-slate-500">{account.email}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
              account.role === "admin" ? "bg-teal-100 text-teal-700" : "bg-slate-100 text-slate-600"
            }`}
          >
            {account.role === "admin" ? "Quản trị viên" : "Nhân viên"}
          </span>
          {account.locked && (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
              Đã khoá
            </span>
          )}
        </div>
      </div>

      {editing && (
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as Role)}
          className="mt-2 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
        >
          <option value="staff">Nhân viên</option>
          <option value="admin">Quản trị viên</option>
        </select>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {editing ? (
          <>
            <button
              onClick={handleSaveProfile}
              disabled={busy}
              className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white"
            >
              Lưu
            </button>
            <button
              onClick={() => setEditing(false)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600"
            >
              Huỷ
            </button>
          </>
        ) : (
          <button
            onClick={() => setEditing(true)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600"
          >
            Sửa tên/vai trò
          </button>
        )}

        {!isSelf && (
          <button
            onClick={handleToggleLock}
            disabled={busy}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              account.locked
                ? "bg-emerald-600 text-white"
                : "border border-red-200 text-red-600"
            }`}
          >
            {account.locked ? "Mở khoá" : "Khoá tài khoản"}
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
        <input
          type="text"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Mật khẩu mới"
          className="flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
        />
        <button
          onClick={handleChangePassword}
          disabled={busy || !newPassword}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600 disabled:opacity-50"
        >
          Đổi mật khẩu
        </button>
      </div>

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      {message && <p className="mt-2 text-xs text-emerald-600">{message}</p>}
    </div>
  );
}
