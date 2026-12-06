import { cookies } from "next/headers";
import {
  ACCESS_TOKEN_COOKIE,
  BACKEND_URL,
  REFRESH_TOKEN_COOKIE,
  applySessionCookies,
  clearSessionCookies,
  isJwtExpired,
  refreshSessionSingleFlight,
} from "./session";

async function tryPersistSession(session: Parameters<typeof applySessionCookies>[1]) {
  try {
    const cookieStore = await cookies();
    applySessionCookies(cookieStore, session);
  } catch {
    // Server Component không thể ghi cookie; Middleware đã xử lý khi điều hướng trang.
  }
}

async function tryClearSession() {
  try {
    const cookieStore = await cookies();
    clearSessionCookies(cookieStore);
  } catch {
    // Server Component không thể xóa cookie trực tiếp.
  }
}

/**
 * Helper dùng trong Server Actions & Server Components:
 * tự đọc HttpOnly cookies, tự refresh nếu accessToken hết hạn hoặc gặp 401, và retry 1 lần.
 */
export async function serverApiRequest<T = unknown>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const cookieStore = await cookies();
  let accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value || "";
  let refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value || "";
  let refreshedInCall = false;

  if ((!accessToken || isJwtExpired(accessToken)) && refreshToken) {
    const refreshed = await refreshSessionSingleFlight(refreshToken);
    if (refreshed) {
      accessToken = refreshed.accessToken;
      refreshToken = refreshed.refreshToken || refreshToken;
      refreshedInCall = true;
      await tryPersistSession(refreshed);
    }
  }

  const doFetch = async (token: string) => {
    const requestHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      ...((options.headers as Record<string, string>) || {}),
    };
    if (token) {
      requestHeaders["Authorization"] = `Bearer ${token}`;
    }

    return fetch(`${BACKEND_URL}${endpoint}`, {
      ...options,
      headers: requestHeaders,
      cache: "no-store",
    });
  };

  let res = await doFetch(accessToken);

  if (res.status === 401 && refreshToken && !refreshedInCall) {
    const refreshed = await refreshSessionSingleFlight(refreshToken);
    if (refreshed) {
      await tryPersistSession(refreshed);
      res = await doFetch(refreshed.accessToken);
    } else {
      await tryClearSession();
    }
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || `Request failed with status ${res.status}`);
  }

  return data as T;
}
