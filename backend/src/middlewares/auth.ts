import { Request, Response, NextFunction } from "express";
import { getUserFromToken, CurrentUser } from "../lib/auth.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Role } from "../lib/supabase/types.js";

export interface AuthenticatedRequest extends Request {
  user?: CurrentUser | null;
  supabase?: SupabaseClient<Database>;
}

export async function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    let token: string | undefined;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7);
    }

    const { user, supabase } = await getUserFromToken(token);
    req.user = user;
    req.supabase = supabase;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user || !req.user.profile) {
    return res.status(401).json({ error: "Chưa đăng nhập.", code: "UNAUTHORIZED" });
  }
  next();
}

/**
 * Middleware kiểm tra phân quyền linh hoạt theo danh sách Role (Role-based Access Control - RBAC)
 */
export function requireRole(...allowedRoles: Role[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user || !req.user.profile) {
      return res.status(401).json({ error: "Chưa đăng nhập.", code: "UNAUTHORIZED" });
    }
    const userRole = req.user.profile.role;
    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({ error: "FORBIDDEN: Bạn không có quyền truy cập chức năng này.", code: "FORBIDDEN" });
    }
    next();
  };
}

// Giữ lại alias requireAdmin cho tương thích ngược
export const requireAdmin = requireRole("admin");
