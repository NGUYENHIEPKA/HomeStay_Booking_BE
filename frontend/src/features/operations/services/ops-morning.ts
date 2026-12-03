import type { SupabaseClient } from "@supabase/supabase-js";
import { loadDayPlan } from "@/lib/ops-data";
import { sendPushToAll, sendPushToUsers } from "@/lib/push";
import { polishBriefing } from "@/lib/ai-briefing";
import { formatDateShort } from "@/lib/format";
import { detectOtaConflicts } from "@/lib/conflicts";

// Bản tin sáng: gửi tổng quan việc hôm nay tới mọi thiết bị, cảnh báo cho chủ
// nhà, và nhắc riêng từng nhân viên việc được giao. Dùng chung cho cron Vercel
// 7:00 và chế độ "sang" của GitHub Actions. Mỗi ngày chỉ gửi 1 lần (dấu
// reminder:sang trong ops_task_done) nên 2 nguồn gọi trùng cũng không bị lặp.
export async function sendMorningBriefing(
  supabase: SupabaseClient,
  today: string,
  workspaceId: string
) {
  const { data: already } = await supabase
    .from("ops_task_done")
    .select("task_key")
    .eq("workspace_id", workspaceId)
    .eq("task_key", "reminder:sang")
    .eq("task_date", today)
    .maybeSingle();
  if (already) return { skipped: "đã gửi hôm nay" as const };

  // Đánh dấu trước khi gửi để 2 lần gọi gần nhau không cùng gửi.
  await supabase.from("ops_task_done").upsert({
    workspace_id: workspaceId,
    task_key: "reminder:sang",
    task_date: today,
    done_by: null,
  });

  const { plan, doneKeys } = await loadDayPlan(supabase, today, workspaceId);
  const pendingTasks = plan.tasks.filter((t) => !(t.autoDone || doneKeys.has(t.key)));

  const polished = await polishBriefing({
    briefing: plan.briefing,
    tasks: pendingTasks.map((t) => (t.dueTime ? `${t.dueTime} ${t.title}` : t.title)),
    warnings: plan.warnings,
  });

  await sendPushToAll(workspaceId, {
    title: `📋 Việc hôm nay (${formatDateShort(today)}): ${pendingTasks.length} việc`,
    body: polished ?? plan.briefing,
    url: "/viec-hom-nay?hoi=1",
  });

  if (plan.warnings.length > 0) {
    await sendPushToAll(workspaceId, {
      title: `⚠️ ${plan.warnings.length} điều cần chủ nhà xem lại`,
      body: plan.warnings[0],
      url: "/viec-hom-nay",
    });
  }

  // Nguy cơ trùng lịch với đơn Airbnb/Booking.com: báo riêng, không làm hỏng bản tin nếu lỗi.
  try {
    const { conflicts } = await detectOtaConflicts(workspaceId);
    if (conflicts.length > 0) {
      const c = conflicts[0];
      await sendPushToAll(workspaceId, {
        title: `🚨 ${conflicts.length} đơn bị trùng lịch cần xử lý`,
        body: `${c.unitName} ${formatDateShort(c.start)}-${formatDateShort(c.end)}: vướng booking ${c.overlapping[0]?.guest ?? ""}.`,
        url: "/quan-ly/trung-lich",
      });
    }
  } catch {
    // bỏ qua
  }

  const byAssignee = new Map<string, string[]>();
  for (const t of pendingTasks) {
    if (!t.assignedTo) continue;
    const list = byAssignee.get(t.assignedTo) ?? [];
    list.push(t.dueTime ? `${t.dueTime} ${t.title}` : t.title);
    byAssignee.set(t.assignedTo, list);
  }
  for (const [userId, titles] of byAssignee) {
    await sendPushToUsers([userId], {
      title: `✅ Bạn có ${titles.length} việc hôm nay`,
      body: titles.join(" · "),
      url: "/viec-hom-nay",
    });
  }

  return {
    sent: true as const,
    tasks: plan.tasks.length,
    pending: pendingTasks.length,
    warnings: plan.warnings.length,
    aiPolished: polished !== null,
  };
}
