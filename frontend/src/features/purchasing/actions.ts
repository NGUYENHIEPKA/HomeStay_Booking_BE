"use server";

import { revalidatePath } from "next/cache";
import { serverApiRequest } from "@/lib/server-api";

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

export async function createPurchase(input: PurchaseFormInput): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>("/api/purchasing", {
      method: "POST",
      body: JSON.stringify(input),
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
  try {
    const res = await serverApiRequest<{ ok: boolean; items: PurchaseItemInput[] }>("/api/purchasing/parse", {
      method: "POST",
      body: JSON.stringify({ text }),
    });
    return res.items || [];
  } catch {
    return [];
  }
}
