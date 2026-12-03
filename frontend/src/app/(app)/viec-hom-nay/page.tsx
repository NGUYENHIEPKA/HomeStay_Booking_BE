import { cookies } from "next/headers";
import { OpsTaskList, AssistantBubble, type OpsTaskView } from "@/features/operations";
import { apiRequest } from "@/lib/api-client";
import { todayISO, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ViecHomNayPage(props: {
  searchParams?: Promise<{ date?: string }>;
}) {
  const searchParams = props.searchParams ? await props.searchParams : undefined;
  const cookieStore = await cookies();
  const token = cookieStore.get("sb-access-token")?.value;
  const date = searchParams?.date || todayISO();
  const isToday = date === todayISO();
  const nowHHMM = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(11, 16);

  let tasks: OpsTaskView[] = [];

  try {
    const res = await apiRequest<{ ok: boolean; plan: any }>(`/api/operations/plan?date=${date}`, { token });
    const rawTasks = res.plan?.plan?.tasks ?? res.plan?.tasks ?? [];
    const doneKeysRaw: string[] = res.plan?.doneKeys ?? res.plan?.plan?.doneKeys ?? [];
    const doneSet = new Set(doneKeysRaw);
    tasks = rawTasks.map((t: any) => ({
      key: t.key,
      title: t.title,
      detail: t.detail ?? null,
      dueTime: t.dueTime ?? null,
      category: t.category,
      urgent: Boolean(t.urgent),
      done: Boolean(t.autoDone) || doneSet.has(t.key),
      assignee: t.assignedTo ?? null,
      mine: false,
    }));
  } catch (err) {
    console.error("Lỗi tải kế hoạch vận hành từ Backend:", err);
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Công việc ngày {formatDate(date)}</h1>
          <p className="text-sm text-slate-500">Kế hoạch vận hành ca trực</p>
        </div>
      </div>

      <OpsTaskList
        date={date}
        isToday={isToday}
        nowHHMM={nowHHMM}
        tasks={tasks}
      />

      <AssistantBubble />
    </div>
  );
}
