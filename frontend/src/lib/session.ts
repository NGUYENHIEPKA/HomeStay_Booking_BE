import type { NextResponse } from "next/server";

export const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";

export const ACCESS_TOKEN_COOKIE = "sb-access-token";
export const REFRESH_TOKEN_COOKIE = "sb-refresh-token";

// Giữ cookie tồn tại 30 ngày; thời hạn thực của access token được kiểm tra qua JWT `exp`.
const SESSION_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt?: number;
  user?: {
    id: string;
    email?: string | null;
    profile?: unknown;
  };
}

interface CookieStoreLike {
  set(name: string, value: string, options?: Record<string, unknown>): void;
  delete(name: string): void;
}

export function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_COOKIE_MAX_AGE,
  };
}

export function applySessionCookies(cookies: CookieStoreLike, session: SessionTokens) {
  const opts = cookieOptions();
  cookies.set(ACCESS_TOKEN_COOKIE, session.accessToken, opts);
  if (session.refreshToken) {
    cookies.set(REFRESH_TOKEN_COOKIE, session.refreshToken, opts);
  }
}

export function clearSessionCookies(cookies: CookieStoreLike) {
  cookies.delete(ACCESS_TOKEN_COOKIE);
  cookies.delete(REFRESH_TOKEN_COOKIE);
}

export function applySessionCookiesToResponse(res: NextResponse, session: SessionTokens) {
  applySessionCookies(res.cookies, session);
}

export function clearSessionCookiesOnResponse(res: NextResponse) {
  clearSessionCookies(res.cookies);
}

export function decodeJwtExp(token: string): number | null {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

/**
 * Trả về true nếu JWT không decode được, đã hết hạn, hoặc sắp hết hạn trong `bufferSeconds`.
 */
export function isJwtExpired(token: string, bufferSeconds = 60): boolean {
  const exp = decodeJwtExp(token);
  if (!exp) return true;
  return exp * 1000 <= Date.now() + bufferSeconds * 1000;
}

// Deduplicate các request refresh cùng lúc dùng chung 1 refreshToken (tránh xung đột Refresh Token Rotation).
const inFlightRefreshes = new Map<string, Promise<SessionTokens | null>>();
const recentRefreshes = new Map<string, { session: SessionTokens | null; expiresAtMs: number }>();
const RECENT_CACHE_TTL_MS = 5000;

function cleanupRecentCache() {
  const now = Date.now();
  for (const [key, entry] of recentRefreshes.entries()) {
    if (entry.expiresAtMs <= now) {
      recentRefreshes.delete(key);
    }
  }
  if (recentRefreshes.size > 100) {
    recentRefreshes.clear();
  }
}

export async function refreshSessionSingleFlight(refreshToken: string): Promise<SessionTokens | null> {
  if (!refreshToken) return null;

  cleanupRecentCache();
  const cached = recentRefreshes.get(refreshToken);
  if (cached && cached.expiresAtMs > Date.now()) {
    return cached.session;
  }

  const existing = inFlightRefreshes.get(refreshToken);
  if (existing) {
    return existing;
  }

  const promise = (async (): Promise<SessionTokens | null> => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      });

      if (!res.ok) {
        recentRefreshes.set(refreshToken, {
          session: null,
          expiresAtMs: Date.now() + RECENT_CACHE_TTL_MS,
        });
        return null;
      }

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        session?: SessionTokens;
      } | null;

      const session = data?.ok && data.session?.accessToken ? data.session : null;
      recentRefreshes.set(refreshToken, {
        session,
        expiresAtMs: Date.now() + RECENT_CACHE_TTL_MS,
      });
      return session;
    } catch {
      return null;
    } finally {
      inFlightRefreshes.delete(refreshToken);
    }
  })();

  inFlightRefreshes.set(refreshToken, promise);
  return promise;
}
