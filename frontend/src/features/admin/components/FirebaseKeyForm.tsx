"use client";

import { useState } from "react";
import { saveFirebaseKey } from "../actions/khoa-firebase";

export function FirebaseKeyForm() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  return (
    <form
      className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setResult(await saveFirebaseKey(new FormData(e.currentTarget)));
        setBusy(false);
      }}
    >
      <input type="file" name="file" accept=".json,application/json" className="block w-full text-sm" required />
      <button
        disabled={busy}
        className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {busy ? "Đang lưu..." : "Lưu khóa"}
      </button>
      {result && (
        <p className={result.ok ? "text-sm text-teal-700" : "text-sm text-red-600"}>{result.message}</p>
      )}
    </form>
  );
}
