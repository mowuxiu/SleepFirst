import { useMemo, useState } from "react";
import { CalendarCheck2, Check, Clock3, ExternalLink, Save, Target } from "lucide-react";
import { toast } from "sonner";
import { useSleepData } from "@/hooks/sleep-data-context";
import { formatDuration, formatShortDate, HABITS, recentDates, targetDuration, toLocalISODate, type SleepSettings } from "@/lib/sleep";
import { PageHeader } from "@/pages/shared/PageHeader";

export default function PlanPage() {
  const { settings, updateSettings, checkins, toggleHabit } = useSleepData();
  const [draft, setDraft] = useState<SleepSettings>({ ...settings });
  const today = toLocalISODate();
  const dates = useMemo(() => recentDates(7), []);
  const completedToday = checkins[today] ?? [];
  const selected = HABITS.filter((habit) => draft.selectedHabits.includes(habit.id));

  function toggleSelection(id: string) {
    setDraft((current) => {
      const exists = current.selectedHabits.includes(id);
      if (!exists && current.selectedHabits.length >= 3) {
        toast.error("本周最多选择三项", { description: "少量行动更容易执行，可先取消一项再替换。" });
        return current;
      }
      return { ...current, selectedHabits: exists ? current.selectedHabits.filter((item) => item !== id) : [...current.selectedHabits, id] };
    });
  }

  function savePlan() {
    if (!draft.selectedHabits.length) {
      toast.error("至少保留一项本周行动");
      return;
    }
    updateSettings(draft);
    toast.success("习惯计划已保存", { description: "首页目标和打卡清单已同步更新。" });
  }

  return (
    <div>
      <PageHeader
        eyebrow="Habit plan"
        title="把目标变小，把行动留下"
        description="每周只选一个重点，最多三项行动。目标可以随真实生活调整；忙碌日完成最低行动也算继续。"
        action={<button type="button" className="btn-primary" onClick={savePlan}><Save className="size-4" /> 保存计划</button>}
      />

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.25fr]">
        <div className="space-y-5">
          <section className="card p-6 sm:p-7">
            <div className="flex items-center gap-2"><Target className="size-5 text-[#5E796D]" /><h2 className="section-title">作息目标</h2></div>
            <p className="mt-2 text-xs leading-5 text-[#7B867F]">目标是给睡眠预留时间，不要求每天精确执行。</p>
            <div className="mt-6 grid grid-cols-2 gap-4">
              <label className="field-label">目标上床时间<input className="field-input" type="time" value={draft.targetBedTime} onChange={(event) => setDraft({ ...draft, targetBedTime: event.target.value })} /></label>
              <label className="field-label">目标起床时间<input className="field-input" type="time" value={draft.targetWakeTime} onChange={(event) => setDraft({ ...draft, targetWakeTime: event.target.value })} /></label>
            </div>
            <div className="mt-5 flex items-center justify-between rounded-2xl bg-[#EDF1E9] px-4 py-3"><span className="flex items-center gap-2 text-sm text-[#62736A]"><Clock3 className="size-4" /> 每晚预留</span><strong className="text-[#315C57]">{formatDuration(targetDuration(draft))}</strong></div>
            <label className="field-label mt-5">本周唯一重点
              <select className="field-input" value={draft.focus} onChange={(event) => setDraft({ ...draft, focus: event.target.value })}>
                <option value="fixed-wake">先固定起床时间</option>
                <option value="enough-time">给睡眠留出足够时间</option>
                <option value="wind-down">建立睡前收尾流程</option>
                <option value="weekend-rhythm">缩小周末作息差</option>
              </select>
            </label>
          </section>

          <section className="card p-6 sm:p-7">
            <h2 className="section-title">忙碌日最低行动</h2>
            <p className="mt-2 text-xs leading-5 text-[#7B867F]">把“做不到原计划”改写成一个仍可完成的版本。</p>
            <textarea className="field-input mt-5 min-h-28 resize-none" maxLength={100} value={draft.busyDayAction} onChange={(event) => setDraft({ ...draft, busyDayAction: event.target.value })} />
            <p className="mt-2 text-right text-[11px] text-[#8B948C]">{draft.busyDayAction.length}/100</p>
          </section>
        </div>

        <section className="card p-6 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="section-title">选择本周行动</h2><p className="mt-1 text-xs text-[#7B867F]">已选 {draft.selectedHabits.length}/3 项，保存后同步到首页。</p></div><CalendarCheck2 className="size-5 text-[#6F8277]" /></div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {HABITS.map((habit) => {
              const checked = draft.selectedHabits.includes(habit.id);
              return <button key={habit.id} type="button" onClick={() => toggleSelection(habit.id)} className={`flex min-h-24 items-start gap-3 rounded-2xl border p-4 text-left ${checked ? "border-[#93AA98] bg-[#EAF0E5]" : "border-[#E0E5DD] bg-[#FAFAF6] hover:bg-[#F2F4EE]"}`} aria-pressed={checked}>
                <span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border ${checked ? "border-[#315C57] bg-[#315C57] text-white" : "border-[#BCC6BC] text-transparent"}`}><Check className="size-3" /></span>
                <span><span className="block text-sm font-semibold text-[#35483F]">{habit.title}</span><span className="mt-1 block text-xs leading-5 text-[#7A857D]">{habit.description}</span><span className="mt-2 inline-block rounded-full bg-white/70 px-2 py-0.5 text-[10px] text-[#7C877F]">{habit.category}</span></span>
              </button>;
            })}
          </div>
          <p className="mt-5 text-xs leading-5 text-[#7A857D]">建议依据 CDC 与 NIH/NHLBI 的睡眠健康资料整理。咖啡因影响可持续数小时，睡前饮酒不被推荐为助眠方式。<a href="https://www.nhlbi.nih.gov/health/sleep-deprivation/healthy-sleep-habits" target="_blank" rel="noreferrer" className="ml-1 inline-flex items-center gap-1 font-semibold text-[#315C57] hover:underline">查看来源 <ExternalLink className="size-3" /></a></p>
        </section>
      </div>

      <section className="card mt-5 p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="section-title">今天打卡</h2><p className="mt-1 text-xs text-[#7B867F]">再次点击可撤销误点；不计算连续打卡，也不显示失败标记。</p></div><span className="rounded-full bg-[#EDF1E9] px-3 py-1.5 text-xs font-semibold text-[#527064]">今天已完成 {completedToday.length} 项</span></div>
        {selected.length ? <div className="mt-5 grid gap-3 md:grid-cols-3">{selected.map((habit) => {
          const checked = completedToday.includes(habit.id);
          return <button key={habit.id} type="button" onClick={() => toggleHabit(habit.id, today)} className={`flex items-center gap-3 rounded-2xl border px-4 py-4 text-left ${checked ? "border-[#8FA791] bg-[#E5EEE0]" : "border-[#DFE4DC] bg-[#FAFAF6]"}`} aria-pressed={checked}><span className={`flex size-7 items-center justify-center rounded-full border ${checked ? "border-[#315C57] bg-[#315C57] text-white" : "border-[#BAC5BA] text-transparent"}`}><Check className="size-4" /></span><span className="text-sm font-medium text-[#3B4E45]">{habit.title}</span></button>;
        })}</div> : <p className="mt-5 text-sm text-[#7B867F]">请先在上方选择并保存至少一项行动。</p>}
        <div className="mt-7 border-t border-[#E4E8E0] pt-5">
          <p className="text-xs font-semibold text-[#6C7B72]">近 7 天完成次数</p>
          <div className="mt-4 grid grid-cols-7 gap-2">{dates.map((date) => {
            const count = (checkins[date] ?? []).length;
            return <div key={date} className="text-center"><div className={`mx-auto flex h-14 items-center justify-center rounded-xl border text-sm font-semibold ${date === today ? "border-[#799583] bg-[#E9F0E4] text-[#315C57]" : "border-[#E3E7DF] bg-[#F6F7F2] text-[#65766C]"}`}>{count}</div><p className="mt-2 text-[10px] text-[#879087]">{formatShortDate(date)}</p></div>;
          })}</div>
        </div>
      </section>
    </div>
  );
}
