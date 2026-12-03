import { Router, Response } from "express";
import { AuthenticatedRequest, requireRole, requireAuth } from "../middlewares/auth.js";
import { createAdminClient } from "../lib/supabase/admin.js";
import type { Role } from "../lib/supabase/types.js";

export const accountsRouter = Router();

export interface StaffAccount {
  id: string;
  email: string | null;
  fullName: string;
  role: Role;
  locked: boolean;
  createdAt: string;
}

// Helper kiểm tra tài khoản thao tác có cùng workspace với admin không
async function checkSameWorkspace(targetUserId: string, workspaceId: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("id")
    .eq("id", targetUserId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  return Boolean(data);
}

// 1. Lấy danh sách nhân viên trong workspace (Chỉ Admin)
accountsRouter.get("/staff", requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const admin = createAdminClient();

    const { data: profiles, error: profileError } = await admin
      .from("profiles")
      .select("*")
      .eq("workspace_id", workspaceId);

    if (profileError) {
      return res.status(500).json({ error: profileError.message });
    }

    const accounts: StaffAccount[] = await Promise.all(
      profiles.map(async (profile): Promise<StaffAccount> => {
        const { data } = await admin.auth.admin.getUserById(profile.id);
        const u = data?.user;
        const bannedUntil = (u as unknown as { banned_until?: string | null } | undefined)?.banned_until;
        return {
          id: profile.id,
          email: u?.email ?? null,
          fullName: profile.full_name,
          role: profile.role,
          locked: Boolean(bannedUntil && new Date(bannedUntil) > new Date()),
          createdAt: u?.created_at ?? profile.created_at,
        };
      })
    );

    accounts.sort((a, b) => a.fullName.localeCompare(b.fullName));
    return res.json({ ok: true, data: accounts });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || "Lỗi server." });
  }
});

// 2. Tạo tài khoản nhân viên mới (Chỉ Admin)
accountsRouter.post("/staff", requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const { fullName, email, password, role } = req.body as {
      fullName: string;
      email: string;
      password: string;
      role: Role;
    };

    if (!fullName?.trim()) return res.status(400).json({ ok: false, error: "Vui lòng nhập họ tên." });
    if (!email?.trim()) return res.status(400).json({ ok: false, error: "Vui lòng nhập email." });
    if (!password || password.length < 6) return res.status(400).json({ ok: false, error: "Mật khẩu phải có ít nhất 6 ký tự." });

    const admin = createAdminClient();
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: email.trim(),
      password,
      email_confirm: true,
    });

    if (createError || !created.user) {
      const msg = createError?.message ?? "";
      if (msg.toLowerCase().includes("already")) {
        return res.status(400).json({ ok: false, error: "Email này đã được sử dụng." });
      }
      return res.status(400).json({ ok: false, error: msg || "Không tạo được tài khoản." });
    }

    const { error: profileError } = await admin.from("profiles").insert({
      id: created.user.id,
      full_name: fullName.trim(),
      role: role || "staff",
      workspace_id: workspaceId,
    });

    if (profileError) {
      await admin.auth.admin.deleteUser(created.user.id);
      return res.status(500).json({ ok: false, error: "Không lưu được hồ sơ: " + profileError.message });
    }

    return res.json({ ok: true, userId: created.user.id });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message || "Lỗi server." });
  }
});

// 3. Khóa / Mở khóa tài khoản nhân viên (Chỉ Admin)
accountsRouter.patch("/staff/:id/lock", requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const targetUserId = String(req.params.id);
    const { locked } = req.body as { locked: boolean };

    const isSame = await checkSameWorkspace(targetUserId, workspaceId);
    if (!isSame) return res.status(403).json({ ok: false, error: "FORBIDDEN" });

    const admin = createAdminClient();
    const { error } = await admin.auth.admin.updateUserById(targetUserId, {
      ban_duration: locked ? "876000h" : "none",
    });

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message || "Lỗi server." });
  }
});

// 4. Đổi mật khẩu nhân viên (Chỉ Admin)
accountsRouter.patch("/staff/:id/password", requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const targetUserId = String(req.params.id);
    const { newPassword } = req.body as { newPassword: string };

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ ok: false, error: "Mật khẩu phải có ít nhất 6 ký tự." });
    }

    const isSame = await checkSameWorkspace(targetUserId, workspaceId);
    if (!isSame) return res.status(403).json({ ok: false, error: "FORBIDDEN" });

    const admin = createAdminClient();
    const { error } = await admin.auth.admin.updateUserById(targetUserId, { password: newPassword });
    if (error) return res.status(400).json({ ok: false, error: error.message });

    return res.json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message || "Lỗi server." });
  }
});

// 5. Cập nhật hồ sơ (Họ tên, Vai trò) của nhân viên (Chỉ Admin)
accountsRouter.patch("/staff/:id/profile", requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const targetUserId = String(req.params.id);
    const { fullName, role } = req.body as { fullName: string; role: Role };

    if (!fullName?.trim()) return res.status(400).json({ ok: false, error: "Vui lòng nhập họ tên." });

    const isSame = await checkSameWorkspace(targetUserId, workspaceId);
    if (!isSame) return res.status(403).json({ ok: false, error: "FORBIDDEN" });

    const admin = createAdminClient();
    const { error } = await admin
      .from("profiles")
      .update({ full_name: fullName.trim(), role })
      .eq("id", targetUserId)
      .eq("workspace_id", workspaceId);

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message || "Lỗi server." });
  }
});

// 6. Lấy bí mật workspace (API key, Invite code) (Chỉ Admin)
accountsRouter.get("/workspace-secrets", requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const admin = createAdminClient();

    const { data, error } = await admin
      .from("workspaces")
      .select("name, invite_code, api_key, serve_breakfast, serve_dinner")
      .eq("id", workspaceId)
      .single();

    if (error) return res.status(500).json({ error: error.message });

    return res.json({
      ok: true,
      data: {
        name: data.name,
        inviteCode: data.invite_code,
        apiKey: data.api_key,
        serveBreakfast: data.serve_breakfast,
        serveDinner: data.serve_dinner,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || "Lỗi server." });
  }
});

// 7. Tạo lại Invite Code (Chỉ Admin)
accountsRouter.post("/workspace/regenerate-invite-code", requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const admin = createAdminClient();
    const code = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();

    const { error } = await admin
      .from("workspaces")
      .update({ invite_code: code })
      .eq("id", workspaceId);

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true, inviteCode: code });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message || "Lỗi server." });
  }
});

// 8. Tạo lại API Key (Chỉ Admin)
accountsRouter.post("/workspace/regenerate-api-key", requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const admin = createAdminClient();
    const key = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "");

    const { error } = await admin
      .from("workspaces")
      .update({ api_key: key })
      .eq("id", workspaceId);

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true, apiKey: key });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message || "Lỗi server." });
  }
});

// 9. Đổi tên Workspace (Chỉ Admin)
accountsRouter.patch("/workspace/name", requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const { name } = req.body as { name: string };
    if (!name?.trim()) return res.status(400).json({ ok: false, error: "Vui lòng nhập tên." });

    const admin = createAdminClient();
    const { error } = await admin
      .from("workspaces")
      .update({ name: name.trim() })
      .eq("id", workspaceId);

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message || "Lỗi server." });
  }
});

// 10. Cập nhật cài đặt bữa ăn (Chỉ Admin)
accountsRouter.patch("/workspace/meals", requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const { serveBreakfast, serveDinner } = req.body as { serveBreakfast: boolean; serveDinner: boolean };

    const admin = createAdminClient();
    const { error } = await admin
      .from("workspaces")
      .update({ serve_breakfast: serveBreakfast, serve_dinner: serveDinner })
      .eq("id", workspaceId);

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message || "Lỗi server." });
  }
});

// 11. Xóa tài khoản chính mình (Tất cả user đã xác thực)
accountsRouter.post("/delete-me", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const { confirmText } = req.body as { confirmText: string };

    if (confirmText?.trim().toUpperCase() !== "XOA") {
      return res.status(400).json({ ok: false, error: 'Gõ chính xác "XOA" để xác nhận.' });
    }

    const admin = createAdminClient();
    const workspaceId = user.profile!.workspace_id;

    let deleteWorkspace = false;
    if (user.profile!.role === "admin") {
      const { count } = await admin
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .eq("role", "admin")
        .neq("id", user.id);
      deleteWorkspace = (count ?? 0) === 0;
    }

    if (deleteWorkspace) {
      const { data: members } = await admin
        .from("profiles")
        .select("id")
        .eq("workspace_id", workspaceId);

      const { error: wsError } = await admin.from("workspaces").delete().eq("id", workspaceId);
      if (wsError) return res.status(500).json({ ok: false, error: wsError.message });

      for (const m of members ?? []) {
        await admin.auth.admin.deleteUser(m.id);
      }
    } else {
      const { error } = await admin.auth.admin.deleteUser(user.id);
      if (error) return res.status(500).json({ ok: false, error: error.message });
    }

    return res.json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message || "Lỗi server." });
  }
});
