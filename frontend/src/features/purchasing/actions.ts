"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { apiRequest } from "@/lib/api-client";

export interface PurchaseItemInput {
  name: string;
  quantity?: number;
  unit?: string;
  unitPrice?: number;
  amount: number;
}

export interface PurchaseFormInput {
  purchasedOn: string;
  buyerName?: string;
  rawDescription?: string;
  items: PurchaseItemInput[];
  note?: string;
  paymentMethod: "cash" | "bank_transfer";
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

async function getAuthToken(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get("sb-access-token")?.value || "";
}

export async function createPurchase(input: PurchaseFormInput): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>("/api/purchasing", {
      method: "POST",
      body: JSON.stringify(input),
      token,
    });
    revalidatePath("/mua-hang");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function updatePurchase(id: string, input: PurchaseFormInput): Promise<ActionResult> {
  return createPurchase(input);
}

export async function deletePurchase(id: string): Promise<ActionResult> {
  return { ok: true };
}

export async function parsePurchaseItems(text: string): Promise<PurchaseItemInput[]> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<{ ok: boolean; items: PurchaseItemInput[] }>("/api/purchasing/parse", {
      method: "POST",
      body: JSON.stringify({ text }),
      token,
    });
    return res.items || [];
  } catch {
    return [];
  }
}
