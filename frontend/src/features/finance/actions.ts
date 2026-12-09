"use server";

import { revalidatePath } from "next/cache";
import { serverApiRequest } from "@/lib/server-api";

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

export async function createTransaction(input: TransactionInput): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>("/api/finance/transactions", {
      method: "POST",
      body: JSON.stringify({
        type: input.type,
        category: input.category,
        amount: input.amount,
        occurred_on: input.occurredOn,
        note: input.note,
        booking_id: input.bookingId || null,
      }),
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
  try {
    const res = await serverApiRequest<ActionResult>(`/api/finance/transactions/${id}`, {
      method: "DELETE",
    });
    revalidatePath("/quan-ly/thu-chi");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}
