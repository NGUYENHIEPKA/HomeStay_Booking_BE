import { Router, Response } from "express";
import { AuthenticatedRequest, requireAuth } from "../middlewares/auth";
import { listTransactions } from "../lib/data";

export const financeRouter = Router();

financeRouter.use(requireAuth);

// GET /api/finance/transactions
financeRouter.get("/transactions", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const supabase = req.supabase!;
    const from = req.query.from as string;
    const to = req.query.to as string;
    const transactions = await listTransactions(supabase, from, to);

    const { data: categories } = await supabase
      .from("transaction_categories")
      .select("*")
      .order("name");

    return res.json({ transactions, categories: categories ?? [] });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Lỗi tải giao dịch." });
  }
});

// POST /api/finance/transactions
financeRouter.post("/transactions", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { type, amount, category_id, description, occurred_at } = req.body;
    const { data, error } = await (req.supabase!
      .from("transactions") as any)
      .insert({
        type,
        amount,
        category_id: category_id || null,
        description: description?.trim() || null,
        occurred_at: occurred_at || new Date().toISOString(),
      })
      .select()
      .single();

    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true, data });
  } catch (error: any) {
    return res.status(400).json({ ok: false, error: error.message });
  }
});

// DELETE /api/finance/transactions/:id
financeRouter.delete("/transactions/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { error } = await req.supabase!.from("transactions").delete().eq("id", id);
    if (error) return res.status(400).json({ ok: false, error: error.message });
    return res.json({ ok: true });
  } catch (error: any) {
    return res.status(400).json({ ok: false, error: error.message });
  }
});
