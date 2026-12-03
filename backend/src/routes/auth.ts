import { Router, Request, Response } from "express";
import { createAuthClient, createAdminClient } from "../lib/supabase/admin.js";
import { AuthenticatedRequest, requireAuth } from "../middlewares/auth.js";

export const authRouter = Router();

// POST /api/auth/login: Đăng nhập bằng Email & Password
authRouter.post("/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ ok: false, error: "Vui lòng nhập đầy đủ email và mật khẩu." });
    }

    const authClient = createAuthClient();
    const { data, error } = await authClient.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      if (error.message.toLowerCase().includes("invalid login")) {
        return res.status(401).json({ ok: false, error: "Sai tài khoản hoặc mật khẩu." });
      }
      return res.status(401).json({ ok: false, error: error.message });
    }

    // Lấy thông tin profile
    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("id, full_name, role, workspace_id")
      .eq("id", data.user.id)
      .single();

    return res.json({
      ok: true,
      session: {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at,
        user: {
          id: data.user.id,
          email: data.user.email,
          profile,
        },
      },
    });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message || "Lỗi đăng nhập." });
  }
});

// POST /api/auth/register: Đăng ký cơ sở Homestay / tài khoản Quản lý mới
authRouter.post("/register", async (req: Request, res: Response) => {
  try {
    const { email, password, fullName, homestayName } = req.body;
    if (!email || !password || !fullName || !homestayName) {
      return res.status(400).json({ ok: false, error: "Vui lòng nhập đầy đủ thông tin đăng ký." });
    }

    const admin = createAdminClient();

    // 1. Tạo Workspace mới
    console.log("[register] SUPABASE_URL:", process.env.SUPABASE_URL);
    console.log("[register] Attempting to create workspace...");
    const { data: ws, error: wsError } = await admin
      .from("workspaces")
      .insert({ name: homestayName.trim() })
      .select()
      .single();

    if (wsError) {
      console.error("[register] wsError:", wsError);
      return res.status(500).json({ ok: false, error: "Không tạo được homestay: " + wsError.message });
    }

    // 2. Tạo User Auth
    const { data: created, error: authError } = await admin.auth.admin.createUser({
      email: email.trim(),
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName.trim() },
    });

    if (authError || !created.user) {
      await admin.from("workspaces").delete().eq("id", ws.id);
      return res.status(400).json({ ok: false, error: authError?.message || "Không tạo được tài khoản." });
    }

    // 3. Tạo Profile Admin cho workspace
    const { error: pError } = await admin.from("profiles").insert({
      id: created.user.id,
      full_name: fullName.trim(),
      role: "admin",
      workspace_id: ws.id,
    });

    if (pError) {
      await admin.auth.admin.deleteUser(created.user.id);
      await admin.from("workspaces").delete().eq("id", ws.id);
      return res.status(500).json({ ok: false, error: "Không lưu được hồ sơ: " + pError.message });
    }

    return res.json({ ok: true, message: "Đăng ký thành công! Vui lòng đăng nhập." });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message || "Lỗi đăng ký." });
  }
});

// GET /api/auth/me: Lấy thông tin user hiện tại qua Bearer token
authRouter.get("/me", requireAuth, (req: AuthenticatedRequest, res: Response) => {
  return res.json({
    ok: true,
    user: req.user,
  });
});
