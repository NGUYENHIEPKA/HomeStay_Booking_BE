import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  applySessionCookiesToResponse,
  clearSessionCookiesOnResponse,
  isJwtExpired,
  refreshSessionSingleFlight,
  type SessionTokens,
} from "@/lib/session";

const PUBLIC_PATHS = [
  "/dang-nhap",
  "/dang-ky",
  "/quen-mat-khau",
  "/dat-lai-mat-khau",
  "/xoa-tai-khoan",
  "/manifest.webmanifest",
  "/icons",
  "/sw.js",
  "/chinh-sach-quyen-rieng-tu",
];

function isPublicPath(pathname: string) {
  return (
    PUBLIC_PATHS.some((p) => pathname.startsWith(p)) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/") ||
    pathname === "/favicon.ico"
  );
}

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  let token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  let refreshedSession: SessionTokens | null = null;
  let refreshFailed = false;

  // Nếu thiếu accessToken hoặc accessToken đã/sắp hết hạn, thử làm mới bằng refreshToken
  if ((!token || isJwtExpired(token)) && refreshToken) {
    refreshedSession = await refreshSessionSingleFlight(refreshToken);
    if (refreshedSession) {
      token = refreshedSession.accessToken;
      request.cookies.set(ACCESS_TOKEN_COOKIE, refreshedSession.accessToken);
      if (refreshedSession.refreshToken) {
        request.cookies.set(REFRESH_TOKEN_COOKIE, refreshedSession.refreshToken);
      }
    } else {
      token = undefined;
      refreshFailed = true;
    }
  } else if (token && isJwtExpired(token, 0)) {
    // Hết hạn mà không có refreshToken
    token = undefined;
    refreshFailed = true;
  }

  // Nếu chưa đăng nhập và truy cập các trang nội bộ -> chuyển hướng về /dang-nhap
  if (!token && !isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/dang-nhap";
    url.searchParams.set("next", pathname);
    const res = NextResponse.redirect(url);
    if (refreshFailed || request.cookies.has(ACCESS_TOKEN_COOKIE) || request.cookies.has(REFRESH_TOKEN_COOKIE)) {
      clearSessionCookiesOnResponse(res);
    }
    return res;
  }

  // Nếu đã có token hợp lệ mà vào trang /dang-nhap hay /dang-ky -> đưa vào trang chủ
  if (token && (pathname === "/dang-nhap" || pathname === "/dang-ky")) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    const res = NextResponse.redirect(url);
    if (refreshedSession) {
      applySessionCookiesToResponse(res, refreshedSession);
    }
    return res;
  }

  const res = NextResponse.next({ request });
  if (refreshedSession) {
    applySessionCookiesToResponse(res, refreshedSession);
  } else if (refreshFailed) {
    clearSessionCookiesOnResponse(res);
  }
  return res;
}
