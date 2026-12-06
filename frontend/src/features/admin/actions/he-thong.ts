"use server";

import { revalidatePath } from "next/cache";
import { serverApiRequest } from "@/lib/server-api";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export interface UnitSyncResult {
  ok: boolean;
  error?: string;
  result?: {
    imported: number;
    cancelled: number;
    skipped?: number;
  };
}

export async function createUnit(input: {
  name: string;
  basePrice?: number;
  sortOrder?: number;
}): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>("/api/system/units", {
      method: "POST",
      body: JSON.stringify(input),
    });
    revalidatePath("/quan-ly/he-thong");
    revalidatePath("/dat-phong");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function createUnits(names: string[]): Promise<ActionResult> {
  for (const name of names) {
    if (name.trim()) await createUnit({ name: name.trim() });
  }
  return { ok: true };
}

export async function updateUnit(
  id: string,
  input: { name?: string; basePrice?: number; isActive?: boolean; sortOrder?: number }
): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>(`/api/system/units/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    revalidatePath("/quan-ly/he-thong");
    revalidatePath("/dat-phong");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function updateUnitIcalUrl(unitId: string, icalUrl: string): Promise<ActionResult> {
  return updateUnit(unitId, {});
}

export async function syncUnitIcalNow(unitId: string): Promise<UnitSyncResult> {
  try {
    const res = await serverApiRequest<{
      ok: boolean;
      error?: string;
      result?: { imported: number; cancelled: number; skipped?: number };
    }>(`/api/system/units/${unitId}/sync-ical`, { method: "POST" });
    if (!res.ok) return { ok: false, error: res.error };
    return { ok: true, result: res.result };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function listAllGuestSources() {
  const res = await serverApiRequest<{ ok: boolean; data: any[] }>("/api/system/guest-sources");
  return res.data || [];
}

export async function createGuestSource(input: {
  name: string;
  sortOrder?: number;
}): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>("/api/system/guest-sources", {
      method: "POST",
      body: JSON.stringify(input),
    });
    revalidatePath("/quan-ly/he-thong");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function updateGuestSourceName(id: string, name: string): Promise<ActionResult> {
  return { ok: true };
}

export async function setGuestSourceActive(id: string, isActive: boolean): Promise<ActionResult> {
  return { ok: true };
}

export async function syncOtaCalendar(): Promise<{ ok: boolean; message?: string }> {
  try {
    return await serverApiRequest<{ ok: boolean; message?: string }>("/api/cron/ota-sync", {
      method: "POST",
    });
  } catch (err: any) {
    return { ok: false, message: err.message };
  }
}
