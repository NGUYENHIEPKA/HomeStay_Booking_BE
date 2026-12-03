import { Router, Response } from "express";
import { AuthenticatedRequest, requireAuth } from "../middlewares/auth.js";
import { parsePurchaseText } from "../lib/parse-purchase.js";

export const purchasingRouter = Router();
purchasingRouter.use(requireAuth);

// GET /api/purchasing: Lấy danh sách phiếu mua hàng
purchasingRouter.get("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const { data, error } = await req.supabase!
      .from("purchases")
      .select("*, profiles!purchases_created_by_fkey(full_name)")
      .eq("workspace_id", workspaceId)
      .order("purchased_on", { ascending: false });

    if (error) return res.status(500).json({ ok: false, error: error.message });
    return res.json({ ok: true, data });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/purchasing: Tạo phiếu mua hàng mới
purchasingRouter.post("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceId = req.user!.profile!.workspace_id;
    const userId = req.user!.id;
    const { purchasedOn, buyerName, rawDescription, items, note, paymentMethod } = req.body;

    const { data, error } = await (req.supabase!
      .from("purchases") as any)
      .insert({
        workspace_id: workspaceId,
        created_by: userId,
        purchased_on: purchasedOn,
        buyer_name: buyerName?.trim() || null,
        raw_description: rawDescription?.trim() || null,
        items: items || [],
        note: note?.trim() || null,
        payment_method: paymentMethod || "cash",
      })
      .select()
      .single();

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true, data });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/purchasing/parse: Phân tích cú pháp mua hàng tự động bằng Regex
purchasingRouter.post("/parse", (req: AuthenticatedRequest, res: Response) => {
  try {
    const { text } = req.body;
    const items = parsePurchaseText(text || "");
    return res.json({ ok: true, items });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

