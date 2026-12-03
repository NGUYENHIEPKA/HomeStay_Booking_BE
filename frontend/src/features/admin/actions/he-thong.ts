"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { apiRequest } from "@/lib/api-client";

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

async function getAuthToken(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get("sb-access-token")?.value || "";
}

export async function createUnit(input: {
  name: string;
  basePrice?: number;
  sortOrder?: number;
}): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>("/api/system/units", {
      method: "POST",
      body: JSON.stringify(input),
      token,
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
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>(`/api/system/units/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
      token,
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
    const res = await apiRequest<{
      ok: boolean;
      error?: string;
      result?: { imported: number; cancelled: number; skipped?: number };
    }>(`/api/system/units/${unitId}/sync-ical`, { token: await getAuthToken(), method: "POST" });
    if (!res.ok) return { ok: false, error: res.error };
    return { ok: true, result: res.result };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function listAllGuestSources() {
  const token = await getAuthToken();
  const res = await apiRequest<{ ok: boolean; data: any[] }>("/api/system/guest-sources", { token });
  return res.data || [];
}

export async function createGuestSource(input: {
  name: string;
  sortOrder?: number;
}): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>("/api/system/guest-sources", {
      method: "POST",
      body: JSON.stringify(input),
      token,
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
  const token = await getAuthToken();
  try {
    return await apiRequest<{ ok: boolean; message?: string }>("/api/cron/ota-sync", {
      method: "POST",
      token,
    });
  } catch (err: any) {
    return { ok: false, message: err.message };
  }
}
