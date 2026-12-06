/**
 * API Client tập trung cho Frontend kết nối tới Express Backend.
 * - Trên trình duyệt: đi qua Next.js Proxy (/api/backend/...) để dùng HttpOnly cookie và tự refresh token.
 * - Trên Server (SSR): gọi trực tiếp Express Backend với Bearer token truyền vào.
 */
const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";

export interface FetchOptions extends RequestInit {
  token?: string;
}

function resolveClientUrl(endpoint: string): string {
  if (endpoint.startsWith("/api/")) {
    return `/api/backend/${endpoint.slice("/api/".length)}`;
  }
  return `/api/backend${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;
}

export async function apiRequest<T = any>(endpoint: string, options: FetchOptions = {}): Promise<T> {
  const { token, headers = {}, ...rest } = options;
  const isBrowser = typeof window !== "undefined";

  const requestHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...(headers as Record<string, string>),
  };

  if (token) {
    requestHeaders["Authorization"] = `Bearer ${token}`;
  }

  const targetUrl = isBrowser ? resolveClientUrl(endpoint) : `${BACKEND_URL}${endpoint}`;

  const res = await fetch(targetUrl, {
    headers: requestHeaders,
    ...rest,
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(data?.error || `Request failed with status ${res.status}`);
  }

  return data;
}

export const api = {
  // Auth API (login gọi trực tiếp Next Route Handler để set HttpOnly cookies)
  login: async (credentials: { email: string; password: string }) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error || `Request failed with status ${res.status}`);
    }
    return data as { ok: boolean; user?: any };
  },
  register: (info: { email: string; password: string; fullName: string; homestayName: string }) =>
    apiRequest<{ ok: boolean; message: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(info),
    }),
  getMe: (token?: string) => apiRequest<{ ok: boolean; user: any }>("/api/auth/me", { token }),

  // Booking API
  getBookings: (params: { start?: string; days?: number } = {}, token?: string) => {
    const qs = new URLSearchParams();
    if (params.start) qs.set("start", params.start);
    if (params.days) qs.set("days", String(params.days));
    return apiRequest(`/api/bookings?${qs.toString()}`, { token });
  },
  getBooking: (id: string, token?: string) => apiRequest(`/api/bookings/${id}`, { token }),
  createBooking: (data: any, token?: string) =>
    apiRequest("/api/bookings", { method: "POST", body: JSON.stringify(data), token }),
  updateBooking: (id: string, data: any, token?: string) =>
    apiRequest(`/api/bookings/${id}`, { method: "PUT", body: JSON.stringify(data), token }),
  deleteBooking: (id: string, token?: string) =>
    apiRequest(`/api/bookings/${id}`, { method: "DELETE", token }),

  // Cleaning API
  getCleaningTasks: (token?: string) => apiRequest("/api/cleaning", { token }),
  markCleaned: (unitId: string, token?: string) =>
    apiRequest(`/api/cleaning/${unitId}/cleaned`, { method: "POST", token }),

  // Finance API
  getTransactions: (params?: { from?: string; to?: string }, token?: string) => {
    const qs = new URLSearchParams();
    if (params?.from) qs.set("from", params.from);
    if (params?.to) qs.set("to", params.to);
    return apiRequest(`/api/finance/transactions?${qs.toString()}`, { token });
  },
  createTransaction: (data: any, token?: string) =>
    apiRequest("/api/finance/transactions", { method: "POST", body: JSON.stringify(data), token }),
  deleteTransaction: (id: string, token?: string) =>
    apiRequest(`/api/finance/transactions/${id}`, { method: "DELETE", token }),

  // Purchasing API
  getPurchases: (token?: string) => apiRequest("/api/purchasing", { token }),
  createPurchase: (data: any, token?: string) =>
    apiRequest("/api/purchasing", { method: "POST", body: JSON.stringify(data), token }),
  parsePurchase: (text: string, token?: string) =>
    apiRequest("/api/purchasing/parse", { method: "POST", body: JSON.stringify({ text }), token }),

  // Operations API
  getOpsPlan: (date?: string, token?: string) => {
    const qs = date ? `?date=${encodeURIComponent(date)}` : "";
    return apiRequest(`/api/operations/plan${qs}`, { token });
  },
  getRoutines: (token?: string) => apiRequest("/api/operations/routines", { token }),
  createRoutine: (data: any, token?: string) =>
    apiRequest("/api/operations/routines", { method: "POST", body: JSON.stringify(data), token }),
  toggleRoutine: (id: string, isActive: boolean, token?: string) =>
    apiRequest(`/api/operations/routines/${id}/toggle`, {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
      token,
    }),
  deleteRoutine: (id: string, token?: string) =>
    apiRequest(`/api/operations/routines/${id}`, { method: "DELETE", token }),

  // System API
  getUnits: (token?: string) => apiRequest("/api/system/units", { token }),
  createUnit: (data: any, token?: string) =>
    apiRequest("/api/system/units", { method: "POST", body: JSON.stringify(data), token }),
  updateUnit: (id: string, data: any, token?: string) =>
    apiRequest(`/api/system/units/${id}`, { method: "PATCH", body: JSON.stringify(data), token }),
  getGuestSources: (token?: string) => apiRequest("/api/system/guest-sources", { token }),
  createGuestSource: (data: any, token?: string) =>
    apiRequest("/api/system/guest-sources", { method: "POST", body: JSON.stringify(data), token }),
  getConflicts: (token?: string) => apiRequest("/api/system/conflicts", { token }),

  // Assistant AI API
  getAssistantGreeting: (token?: string) => apiRequest("/api/assistant", { token }),
  chatWithAssistant: (messages: { role: string; content: string }[], token?: string) =>
    apiRequest("/api/assistant", { method: "POST", body: JSON.stringify({ messages }), token }),
};
