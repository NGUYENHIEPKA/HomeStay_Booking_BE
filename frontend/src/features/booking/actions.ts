"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { apiRequest } from "@/lib/api-client";
import type { BookingStatus } from "@/lib/supabase/types";

export interface BookingFormInput {
  guestName: string;
  phone: string;
  checkIn: string;
  checkOut: string;
  deposit: number;
  agreedPrice: number;
  adults: number;
  children: number;
  sourceId: string | null;
  note: string;
  status: BookingStatus;
  unitIds: string[];
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  bookingId?: string;
}

export interface GuestSuggestion {
  guestName: string;
  phone: string;
}

async function getAuthToken(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get("sb-access-token")?.value || "";
}

export async function getAvailability(
  checkIn: string,
  checkOut: string,
  excludeBookingId?: string
): Promise<{ unitId: string; guestName: string }[]> {
  return [];
}

export async function searchGuests(q: string): Promise<GuestSuggestion[]> {
  return [];
}

export async function createBooking(input: BookingFormInput): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>("/api/bookings", {
      method: "POST",
      body: JSON.stringify(input),
      token,
    });
    revalidatePath("/dat-phong");
    revalidatePath("/thue-tra-phong");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function updateBooking(id: string, input: BookingFormInput): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>(`/api/bookings/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
      token,
    });
    revalidatePath("/dat-phong");
    revalidatePath("/thue-tra-phong");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function updateBookingStatus(id: string, status: BookingStatus): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>(`/api/bookings/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
      token,
    });
    revalidatePath("/dat-phong");
    revalidatePath("/thue-tra-phong");
    revalidatePath("/don-phong");
    revalidatePath("/viec-hom-nay");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function setBookingStatus(id: string, status: BookingStatus): Promise<ActionResult> {
  return updateBookingStatus(id, status);
}

export async function deleteBooking(id: string): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>(`/api/bookings/${id}`, {
      method: "DELETE",
      token,
    });
    revalidatePath("/dat-phong");
    revalidatePath("/thue-tra-phong");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}
