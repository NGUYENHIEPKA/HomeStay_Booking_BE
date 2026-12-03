"use server";

import { cookies } from "next/headers";
import { apiRequest } from "@/lib/api-client";

async function getAuthToken(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get("sb-access-token")?.value || "";
}

export interface PushSubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export async function subscribePush(input: PushSubscriptionInput): Promise<{ ok: boolean }> {
  const token = await getAuthToken();
  try {
    return await apiRequest("/api/push/subscribe", {
      method: "POST",
      body: JSON.stringify(input),
      token,
    });
  } catch {
    return { ok: false };
  }
}

export interface TestPushResult {
  ok: boolean;
  message: string;
}

export async function sendTestPush(): Promise<TestPushResult> {
  const token = await getAuthToken();
  try {
    return await apiRequest("/api/push/test", { method: "POST", token });
  } catch (err: any) {
    return { ok: false, message: err.message };
  }
}

export async function sendTestBriefing(): Promise<TestPushResult> {
  const token = await getAuthToken();
  try {
    return await apiRequest("/api/push/test-briefing", { method: "POST", token });
  } catch (err: any) {
    return { ok: false, message: err.message };
  }
}

export async function unsubscribePush(endpoint: string): Promise<{ ok: boolean }> {
  const token = await getAuthToken();
  try {
    return await apiRequest("/api/push/unsubscribe", {
      method: "DELETE",
      body: JSON.stringify({ endpoint }),
      token,
    });
  } catch {
    return { ok: false };
  }
}
