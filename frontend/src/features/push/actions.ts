"use server";

import { serverApiRequest } from "@/lib/server-api";

export interface PushSubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export async function subscribePush(input: PushSubscriptionInput): Promise<{ ok: boolean }> {
  try {
    return await serverApiRequest("/api/push/subscribe", {
      method: "POST",
      body: JSON.stringify(input),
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
  try {
    return await serverApiRequest("/api/push/test", { method: "POST" });
  } catch (err: any) {
    return { ok: false, message: err.message };
  }
}

export async function sendTestBriefing(): Promise<TestPushResult> {
  try {
    return await serverApiRequest("/api/push/test-briefing", { method: "POST" });
  } catch (err: any) {
    return { ok: false, message: err.message };
  }
}

export async function unsubscribePush(endpoint: string): Promise<{ ok: boolean }> {
  try {
    return await serverApiRequest("/api/push/unsubscribe", {
      method: "DELETE",
      body: JSON.stringify({ endpoint }),
    });
  } catch {
    return { ok: false };
  }
}
