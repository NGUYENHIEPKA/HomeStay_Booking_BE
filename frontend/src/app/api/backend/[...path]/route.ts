import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  BACKEND_URL,
  REFRESH_TOKEN_COOKIE,
  applySessionCookiesToResponse,
  clearSessionCookiesOnResponse,
  isJwtExpired,
  refreshSessionSingleFlight,
  type SessionTokens,
} from "@/lib/session";

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const targetPath = path.join("/");
  const targetUrl = `${BACKEND_URL}/api/${targetPath}${req.nextUrl.search}`;

  let accessToken = req.cookies.get(ACCESS_TOKEN_COOKIE)?.value || "";
  const refreshToken = req.cookies.get(REFRESH_TOKEN_COOKIE)?.value || "";

  let refreshedSession: SessionTokens | null = null;
  let shouldClearCookies = false;

  if ((!accessToken || isJwtExpired(accessToken)) && refreshToken) {
    refreshedSession = await refreshSessionSingleFlight(refreshToken);
    if (refreshedSession) {
      accessToken = refreshedSession.accessToken;
    } else {
      shouldClearCookies = true;
      accessToken = "";
    }
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const bodyBuffer = hasBody ? await req.arrayBuffer() : undefined;
  const contentType = req.headers.get("content-type");

  const forward = async (token: string) => {
    const headers: Record<string, string> = {};
    if (contentType) headers["Content-Type"] = contentType;
    if (token) headers["Authorization"] = `Bearer ${token}`;

    return fetch(targetUrl, {
      method: req.method,
      headers,
      body: hasBody ? bodyBuffer : undefined,
      cache: "no-store",
    });
  };

  let backendRes = await forward(accessToken);

  if (backendRes.status === 401 && refreshToken && !refreshedSession && !shouldClearCookies) {
    refreshedSession = await refreshSessionSingleFlight(refreshToken);
    if (refreshedSession) {
      backendRes = await forward(refreshedSession.accessToken);
    } else {
      shouldClearCookies = true;
    }
  }

  const responseBody = await backendRes.arrayBuffer();
  const outHeaders = new Headers();
  for (const headerName of ["content-type", "content-disposition", "cache-control"]) {
    const val = backendRes.headers.get(headerName);
    if (val) outHeaders.set(headerName, val);
  }

  const res = new NextResponse(responseBody, {
    status: backendRes.status,
    headers: outHeaders,
  });

  if (refreshedSession) {
    applySessionCookiesToResponse(res, refreshedSession);
  } else if (shouldClearCookies || (backendRes.status === 401 && !refreshedSession)) {
    clearSessionCookiesOnResponse(res);
  }

  return res;
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
