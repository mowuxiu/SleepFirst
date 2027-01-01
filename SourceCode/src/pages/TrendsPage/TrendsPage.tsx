import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, CalendarRange, Info, Minus, Plus } from "lucide-react";
import { useSleepData } from "@/hooks/sleep-data-context";
import {
  average,
  entriesForDates,
  formatDuration,
  isWeekend,
  recentDates,
  sleepDuration,
  sleepOnsetForRegularity,
  standardDeviation,
  targetDuration,
  wakeForRegularity,
  type SleepEntry,
} from "@/lib/sleep";
import { PageHeader } from "@/pages/shared/PageHeader";
import { SleepChart } from "@/pages/shared/SleepChart";
import { EmptySleepState } from "@/pages/shared/EmptySleepState";
import { SleepEntryDialog } from "@/pages/shared/SleepEntryDialog";

export default function TrendsPage() {
  const { entries, settings } = useSleepData();
  const [range, setRange] = useState(7);
  const [dialogOpen, setDialogOpen] = useState(false);
  const dates = useMemo(() => recentDates(range), [range]);
  const rangeEntries = entriesForDates(entries, dates);
  const recorded = rangeEntries.filter((entry): entry is SleepEntry => Boolean(entry));
  const durations = recorded.map(sleepDuration);
  const mean = average(durations);
  const regularity = standardDeviation(recorded.map(sleepOnsetForRegularity));
  const recovery = average(recorded.map((entry) => entry.recovery));
  const target = targetDuration(settings);

  const weekdayEntries = recorded.filter((entry) => !isWeekend(entry.date));
  const weekendEntries = recorded.filter((entry) => isWeekend(entry.date));
  const weekdayMean = average(weekdayEntries.map(sleepDuration));
  const weekendMean = average(weekendEntries.map(sleepDuration));
  const weekdayWake = average(weekdayEntries.map(wakeForRegularity));
  const weekendWake = average(weekendEntries.map(wakeForRegularity));
  const wakeDifference = weekdayWake !== null && weekendWake !== null ? weekendWake - weekdayWake : null;

  const insights: Array<{ title: string; detail: string; tone: "warm" | "calm" }> = [];
  if (recorded.length < Math.min(5, range)) insights.push({ title: `当前只有 ${recorded.length} 天记录`, detail: "先继续记录，不把短期波动解释为稳定趋势。", tone: "warm" });
  if (mean !== null && mean < 420) insights.push({ title: `已记录日平均 ${formatDuration(mean)}`, detail: "低于 7 小时参考。先检查是否给睡眠留出了足够时间，而不是只看入睡速度。", tone: "warm" });
  if (wakeDifference !== null && wakeDifference > 60) insights.push({ title: `周末起床平均晚 ${formatDuration(wakeDifference)}`, detail: "可尝试逐步缩小工作日与周末的作息差，目标先从约 1 小时开始。", tone: "warm" });
  if (regularity !== null && regularity > 60) insights.push({ title: `就寝时间波动约 ${formatDuration(regularity)}`, detail: "先固定一个更容易执行的起床时间，再观察就寝时间是否随之稳定。", tone: "warm" });
  if (!insights.length && recorded.length) insights.push({ title: "这一阶段的记录较平稳", detail: "保持当前可执行的作息与睡前流程，继续用记录确认，而不追求每天完全相同。", tone: "calm" });

  return (
    <div>
      <PageHeader
        eyebrow="Weekly review"
        title="趋势复盘"
        description="同时观察时长、规律与恢复感。所有指标只基于所选日期内已填写的记录，缺失日期不会被补成零。"
        action={<div className="flex rounded-xl border border-[#D3DAD1] bg-[#FCFCF8] p-1" aria-label="趋势日期范围">{[7, 14, 30].map((days) => <button key={days} type="button" onClick={() => setRange(days)} className={`rounded-lg px-4 py-2 text-xs font-semibold ${range === days ? "bg-[#315C57] text-white" : "text-[#6D7B72] hover:bg-[#EDF1E9]"}`} aria-pressed={range === days}>近 {days} 天</button>)}</div>}
      />

      {entries.length === 0 ? <EmptySleepState onRecord={() => setDialogOpen(true)} /> : (
        <>
          <section className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="card p-5"><p className="text-xs text-[#7A867E]">已记录日平均时长</p><p className="mt-2 text-2xl font-semibold tracking-tight">{formatDuration(mean)}</p><p className="mt-2 text-[11px] text-[#879087]">目标 {formatDuration(target)}</p></div>
            <div className="card p-5"><p className="text-xs text-[#7A867E]">就寝时间标准差</p><p className="mt-2 text-2xl font-semibold tracking-tight">{regularity === null ? "—" : formatDuration(regularity)}</p><p className="mt-2 text-[11px] text-[#879087]">越小表示就寝时刻越集中</p></div>
            <div className="card p-5"><p className="text-xs text-[#7A867E]">平均恢复感</p><p className="mt-2 text-2xl font-semibold tracking-tight">{recovery === null ? "—" : `${recovery.toFixed(1)} / 5`}</p><p className="mt-2 text-[11px] text-[#879087]">主观感受与时长同样重要</p></div>
            <div className="card p-5"><p className="text-xs text-[#7A867E]">记录覆盖</p><p className="mt-2 text-2xl font-semibold tracking-tight">{recorded.length} / {range}<span className="ml-1 text-sm font-normal text-[#7B867E]">天</span></p><div className="mt-3 h-1.5 rounded-full bg-[#E5E9E1]"><div className="h-full rounded-full bg-[#6F8F80]" style={{ width: `${recorded.length / range * 100}%` }} /></div></div>
          </section>

          <section className="card mb-5 p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="section-title">睡眠时长走势</h2><p className="mt-1 text-xs text-[#7B867F]">悬停或触摸数据点可查看恢复感与估计标记。</p></div><CalendarRange className="size-5 text-[#74867B]" /></div>
            <SleepChart dates={dates} entries={rangeEntries} targetMinutes={target} height={340} />
          </section>

          <section className="grid gap-5 xl:grid-cols-[1fr_1.15fr]">
            <div className="card p-6 sm:p-7">
              <h2 className="section-title">工作日与周末</h2>
              <p className="mt-1 text-xs text-[#7B867F]">分组内仍只计算已记录日，样本少时不作强结论。</p>
              <div className="mt-7 space-y-6">
                {[{ label: "工作日", value: weekdayMean, count: weekdayEntries.length, color: "#315C57" }, { label: "周末", value: weekendMean, count: weekendEntries.length, color: "#C2794D" }].map((item) => (
                  <div key={item.label}>
                    <div className="mb-2 flex items-center justify-between text-sm"><span className="font-medium">{item.label}<span className="ml-2 text-xs font-normal text-[#879087]">{item.count} 天</span></span><strong>{formatDuration(item.value)}</strong></div>
                    <div className="h-2.5 rounded-full bg-[#E9ECE5]"><div className="h-full rounded-full" style={{ width: `${Math.min(100, (item.value ?? 0) / 12 / 60 * 100)}%`, backgroundColor: item.color }} /></div>
                  </div>
                ))}
              </div>
              <div className="mt-7 flex items-start gap-3 rounded-2xl bg-[#F0F2EB] p-4">
                {wakeDifference === null ? <Minus className="mt-0.5 size-5 text-[#75847A]" /> : wakeDifference > 30 ? <ArrowUpRight className="mt-0.5 size-5 text-[#B06F4B]" /> : <ArrowDownRight className="mt-0.5 size-5 text-[#52766A]" />}
                <div><p className="text-sm font-semibold">周末与工作日起床时间差</p><p className="mt-1 text-xs leading-5 text-[#748178]">{wakeDifference === null ? "两组都至少有 1 天记录后显示。" : `${wakeDifference >= 0 ? "周末平均晚" : "周末平均早"} ${formatDuration(Math.abs(wakeDifference))}。NHLBI 建议尽量将差别控制在约 1 小时内。`}</p></div>
              </div>
            </div>

            <div className="card p-6 sm:p-7">
              <div className="flex items-center gap-2"><h2 className="section-title">本阶段值得关注</h2><Info className="size-4 text-[#819087]" /></div>
              <div className="mt-5 space-y-3">
                {insights.slice(0, 3).map((insight) => <div key={insight.title} className={`rounded-2xl border-l-4 px-4 py-4 ${insight.tone === "warm" ? "border-[#C2794D] bg-[#F5EFE6]" : "border-[#628070] bg-[#EDF2E9]"}`}><h3 className="text-sm font-semibold text-[#394A42]">{insight.title}</h3><p className="mt-1.5 text-xs leading-6 text-[#6D776F]">{insight.detail}</p></div>)}
                {!recorded.length && <p className="text-sm text-[#7B867F]">所选范围内没有记录，请切换范围或补录。</p>}
              </div>
              <button type="button" className="btn-secondary mt-5" onClick={() => setDialogOpen(true)}><Plus className="size-4" /> 补录一晚</button>
            </div>
          </section>
        </>
      )}
      <SleepEntryDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </div>
  );
}
