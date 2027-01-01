import { useState } from "react";
import { CalendarDays, Clock3, NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useSleepData } from "@/hooks/sleep-data-context";
import { average, entryDateLabel, formatDuration, recoveryLabel, sleepDuration, type SleepEntry } from "@/lib/sleep";
import { PageHeader } from "@/pages/shared/PageHeader";
import { EmptySleepState } from "@/pages/shared/EmptySleepState";
import { SleepEntryDialog } from "@/pages/shared/SleepEntryDialog";

export default function SleepLogPage() {
  const { entries, deleteEntry } = useSleepData();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SleepEntry | null>(null);
  const mean = average(entries.map(sleepDuration));

  function openNew() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(entry: SleepEntry) {
    setEditing(entry);
    setDialogOpen(true);
  }

  function handleDelete(entry: SleepEntry) {
    if (!window.confirm(`确定删除 ${entry.date} 的睡眠记录吗？此操作只影响当前浏览器。`)) return;
    deleteEntry(entry.id);
    toast.success("记录已删除");
  }

  return (
    <div>
      <PageHeader
        eyebrow="Sleep diary"
        title="睡眠日记"
        description="按起床日保存每次记录。可以补录、修改和删除；估计时间与设备测量应明确区分。"
        action={<button type="button" className="btn-primary" onClick={openNew}><Plus className="size-4" /> 新增记录</button>}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="card p-5"><NotebookPen className="mb-3 size-5 text-[#6C8075]" /><p className="text-xs text-[#78847C]">累计记录</p><p className="mt-1 text-2xl font-semibold">{entries.length}<span className="ml-1 text-sm font-normal text-[#78847C]">晚</span></p></div>
        <div className="card p-5"><Clock3 className="mb-3 size-5 text-[#6C8075]" /><p className="text-xs text-[#78847C]">全部记录平均</p><p className="mt-1 text-2xl font-semibold">{formatDuration(mean)}</p></div>
        <div className="card p-5"><CalendarDays className="mb-3 size-5 text-[#6C8075]" /><p className="text-xs text-[#78847C]">最近记录</p><p className="mt-1 text-2xl font-semibold">{entries[0] ? `${Number(entries[0].date.slice(5, 7))}/${Number(entries[0].date.slice(8, 10))}` : "—"}</p></div>
      </div>

      {entries.length === 0 ? <EmptySleepState onRecord={openNew} /> : (
        <section className="card overflow-hidden">
          <div className="border-b border-[#E2E6DF] px-6 py-5"><h2 className="section-title">全部记录</h2><p className="mt-1 text-xs text-[#7B867F]">每个起床日保留一条记录，再次保存同日内容会更新原记录。</p></div>
          <div className="hidden grid-cols-[1.3fr_1fr_1fr_1fr_1.2fr_0.6fr] gap-4 border-b border-[#E7EAE4] bg-[#F3F5EF] px-6 py-3 text-xs font-semibold text-[#77837B] md:grid">
            <span>起床日</span><span>入睡 / 起床</span><span>时长</span><span>恢复感</span><span>备注</span><span className="text-right">操作</span>
          </div>
          <div className="divide-y divide-[#E8EBE5]">
            {entries.map((entry) => (
              <article key={entry.id} className="grid gap-4 px-5 py-5 md:grid-cols-[1.3fr_1fr_1fr_1fr_1.2fr_0.6fr] md:items-center md:px-6">
                <div><h3 className="text-sm font-semibold text-[#2C413A]">{entryDateLabel(entry)}</h3><p className="mt-1 text-[11px] text-[#879087]">{entry.estimated ? "估计时间" : "非估计记录"}</p></div>
                <p className="text-sm text-[#607067]"><span className="mr-2 text-xs text-[#8A938B] md:hidden">入睡 / 起床</span>{entry.sleepTime} / {entry.wakeTime}</p>
                <p className="text-sm font-semibold text-[#315C57]">{formatDuration(sleepDuration(entry))}</p>
                <p className="text-sm text-[#607067]">{entry.recovery}/5 · {recoveryLabel(entry.recovery)}</p>
                <p className="truncate text-xs text-[#7A857D]" title={entry.note}>{entry.note || "—"}</p>
                <div className="flex justify-end gap-1">
                  <button type="button" className="icon-button" onClick={() => openEdit(entry)} aria-label={`修改 ${entry.date} 记录`}><Pencil className="size-4" /></button>
                  <button type="button" className="icon-button hover:text-[#9A5039]" onClick={() => handleDelete(entry)} aria-label={`删除 ${entry.date} 记录`}><Trash2 className="size-4" /></button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      <SleepEntryDialog open={dialogOpen} onClose={() => setDialogOpen(false)} entry={editing} />
    </div>
  );
}
