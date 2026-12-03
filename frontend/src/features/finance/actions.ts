"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { apiRequest } from "@/lib/api-client";

export interface TransactionInput {
  type: "income" | "expense";
  category: string;
  amount: number;
  occurredOn: string;
  note?: string;
  bookingId?: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

async function getAuthToken(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get("sb-access-token")?.value || "";
}

export async function createTransaction(input: TransactionInput): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>("/api/finance/transactions", {
      method: "POST",
      body: JSON.stringify({
        type: input.type,
        category: input.category,
        amount: input.amount,
        occurred_on: input.occurredOn,
        note: input.note,
        booking_id: input.bookingId || null,
      }),
      token,
    });
    revalidatePath("/quan-ly/thu-chi");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function updateTransaction(id: string, input: TransactionInput): Promise<ActionResult> {
  return createTransaction(input);
}

export async function deleteTransaction(id: string): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>(`/api/finance/transactions/${id}`, {
      method: "DELETE",
      token,
    });
    revalidatePath("/quan-ly/thu-chi");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}
