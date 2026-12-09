"use server";

import { revalidatePath } from "next/cache";
import { serverApiRequest } from "@/lib/server-api";
import type { BookingImportRow } from "./services/csv-import";

export interface ImportResult {
  ok: boolean;
  inserted: number;
  errors: string[];
}

export async function importBookingsCsv(rows: BookingImportRow[]): Promise<ImportResult> {
  let inserted = 0;
  const errors: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    try {
      await serverApiRequest("/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          guestName: r.guestName,
          phone: r.phone || "",
          checkIn: r.checkIn,
          checkOut: r.checkOut,
          deposit: r.deposit,
          agreedPrice: r.agreedPrice,
          adults: r.adults,
          children: r.children,
          sourceId: r.sourceId || null,
          note: r.note || "",
          status: r.status,
          unitIds: r.unitIds,
        }),
      });
      inserted++;
    } catch (err: any) {
      errors.push(`Dòng ${i + 2}: ${err.message}`);
    }
  }

  revalidatePath("/dat-phong");
  return { ok: errors.length === 0, inserted, errors };
}

export async function importBookingsBatch(
  rows: BookingImportRow[]
): Promise<{ ok: boolean; error?: string }[]> {
  const results: { ok: boolean; error?: string }[] = [];
  for (const r of rows) {
    try {
      await serverApiRequest("/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          guestName: r.guestName,
          phone: r.phone || "",
          checkIn: r.checkIn,
          checkOut: r.checkOut,
          deposit: r.deposit,
          agreedPrice: r.agreedPrice,
          adults: r.adults,
          children: r.children,
          sourceId: r.sourceId || null,
          note: r.note || "",
          status: r.status,
          unitIds: r.unitIds,
        }),
      });
      results.push({ ok: true });
    } catch (err: any) {
      results.push({ ok: false, error: err.message });
    }
  }

  revalidatePath("/dat-phong");
  return results;
}

export async function finishImport(): Promise<{ ok: boolean }> {
  return { ok: true };
}
