import { useMemo, useState } from "react";
import { ArrowRight, BedDouble, CalendarDays, Check, Clock3, MoonStar, Plus, Sparkles, Target } from "lucide-react";
import { Link } from "react-router-dom";
import { useSleepData } from "@/hooks/sleep-data-context";
import {
  average,
  entriesForDates,
  entryDateLabel,
  formatDuration,
  HABITS,
  recentDates,
  recoveryLabel,
  sleepDuration,
  sleepOnsetForRegularity,
  standardDeviation,
  targetDuration,
  toLocalISODate,
  type SleepEntry,
} from "@/lib/sleep";
import { PageHeader } from "@/pages/shared/PageHeader";
import { SleepChart } from "@/pages/shared/SleepChart";
import { SleepEntryDialog } from "@/pages/shared/SleepEntryDialog";
import { EmptySleepState } from "@/pages/shared/EmptySleepState";

export default function HomePage() {
  const { entries, settings, checkins, toggleHabit } = useSleepData();
  const [dialogOpen, setDialogOpen] = useState(false);
  const dates = useMemo(() => recentDates(7), []);
  const recent = entriesForDates(entries, dates);
  const recorded = recent.filter((entry): entry is SleepEntry => Boolean(entry));
  const latest = entries[0] ?? null;
  const latestDuration = latest ? sleepDuration(latest) : null;
  const recentAverage = average(recorded.map(sleepDuration));
  const regularity = standardDeviation(recorded.map(sleepOnsetForRegularity));
  const target = targetDuration(settings);
  const gap = latestDuration === null ? null : latestDuration - target;
  const today = toLocalISODate();
  const completedToday = checkins[today] ?? [];
  const selectedHabits = HABITS.filter((habit) => settings.selectedHabits.includes(habit.id)).slice(0, 3);

  return (
    <div>
      <PageHeader
        eyebrow="Sleep overview"
        title={latest ? "昨夜已记录，今晚继续小步调整。" : "从记录昨夜开始，照顾每一晚。"}
        description="眠时关注睡眠时长与作息规律，把记录转化为少量、可执行的习惯行动。这里没有连续打卡惩罚，也不做医疗诊断。"
        action={<button className="btn-primary" type="button" onClick={() => setDialogOpen(true)}><Plus className="size-4" /> 记录昨夜</button>}
      />

      {latest ? (
        <section className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
          <div className="relative overflow-hidden rounded-[26px] bg-[#294C47] px-7 py-8 text-[#F6F7F0] sm:px-9 sm:py-9">
            <div className="absolute -right-10 -top-12 size-44 rounded-full border border-white/10" aria-hidden="true" />
            <div className="relative">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-xs font-medium tracking-[0.12em] text-[#CAD7CF] uppercase"><MoonStar className="size-4" /> 最近一次睡眠</p>
                <span className="rounded-full border border-white/15 px-3 py-1 text-xs text-[#D8E1DA]">{entryDateLabel(latest)}</span>
              </div>
              <div className="mt-9 flex flex-wrap items-end justify-between gap-6">
                <div>
                  <div className="flex items-baseline gap-3">
                    <strong className="text-5xl font-semibold tracking-[-0.055em] sm:text-6xl">{Math.floor(latestDuration! / 60)}<span className="ml-1 text-xl font-normal">小时</span></strong>
                    <span className="text-2xl font-light text-[#D5DED7]">{latestDuration! % 60}<span className="ml-1 text-base">分</span></span>
                  </div>
                  <p className="mt-3 text-sm text-[#CAD7CF]">{latest.sleepTime} 入睡 · {latest.wakeTime} 起床 · 恢复感“{recoveryLabel(latest.recovery)}”</p>
                </div>
                <div className="rounded-2xl bg-white/8 px-4 py-3">
                  <p className="text-xs text-[#BFCFC5]">与个人目标相比</p>
                  <p className="mt-1 text-lg font-semibold">{gap === 0 ? "正好达到" : `${gap! > 0 ? "多" : "少"} ${formatDuration(Math.abs(gap!))}`}</p>
                </div>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/12 pt-5 text-xs text-[#C8D5CD]">
                <span className="flex items-center gap-1.5"><BedDouble className="size-4" /> {latest.bedTime} 上床</span>
                <span>{latest.estimated ? "自报估计时间" : "非估计记录"}</span>
                {latest.note && <span className="max-w-full truncate">备注：{latest.note}</span>}
              </div>
            </div>
          </div>

          <div className="card flex flex-col justify-between p-7">
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold tracking-[0.14em] text-[#7B867F] uppercase">Weekly rhythm</p>
                <CalendarDays className="size-5 text-[#6E8177]" />
              </div>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight">近 7 天，已有 {recorded.length} 天记录</h2>
              <p className="mt-2 text-sm leading-6 text-[#718078]">缺失日期保持空白，不计作 0 小时。趋势会随着每次记录更新。</p>
            </div>
            <dl className="mt-7 space-y-4">
              <div className="flex items-center justify-between border-t border-[#E5E8E1] pt-4"><dt className="text-sm text-[#6D7A72]">已记录日的平均时长</dt><dd className="font-semibold text-[#315C57]">{formatDuration(recentAverage)}</dd></div>
              <div className="flex items-center justify-between border-t border-[#E5E8E1] pt-4"><dt className="text-sm text-[#6D7A72]">就寝时间标准差</dt><dd className="font-semibold text-[#315C57]">{regularity === null ? "至少需 2 天" : formatDuration(regularity)}</dd></div>
              <div className="flex items-center justify-between border-t border-[#E5E8E1] pt-4"><dt className="text-sm text-[#6D7A72]">当前作息目标</dt><dd className="font-semibold text-[#315C57]">{settings.targetBedTime}—{settings.targetWakeTime}</dd></div>
            </dl>
            <Link to="/trends" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#315C57] hover:underline">查看完整复盘 <ArrowRight className="size-4" /></Link>
          </div>
        </section>
      ) : <EmptySleepState onRecord={() => setDialogOpen(true)} />}

      <section className="mt-5 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <div className="card p-6 sm:p-7">
          <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="section-title">近 7 天睡眠时长</h2><p className="mt-1 text-xs text-[#7B867F]">断点表示未记录；虚线分别表示 7 小时参考和个人目标。</p></div>
            <Link to="/records" className="text-xs font-semibold text-[#315C57] hover:underline">管理日记</Link>
          </div>
          <SleepChart dates={dates} entries={recent} targetMinutes={target} height={300} />
        </div>

        <div className="card p-6 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div><p className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-[#8B705D] uppercase"><Sparkles className="size-4" /> Tonight</p><h2 className="section-title">今晚的小行动</h2></div>
            <Link to="/plan" className="text-xs font-semibold text-[#315C57] hover:underline">调整计划</Link>
          </div>
          <p className="mt-2 text-xs leading-5 text-[#7B867F]">点击即可打卡，再点一次可撤销。只显示本周选择的行动。</p>
          <div className="mt-5 space-y-3">
            {selectedHabits.map((habit) => {
              const checked = completedToday.includes(habit.id);
              return (
                <button key={habit.id} type="button" onClick={() => toggleHabit(habit.id, today)} className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors ${checked ? "border-[#A9BBA9] bg-[#E7EFE2]" : "border-[#E0E5DD] bg-[#FAFAF6] hover:bg-[#F0F3EB]"}`} aria-pressed={checked}>
                  <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border ${checked ? "border-[#315C57] bg-[#315C57] text-white" : "border-[#BCC6BC] text-transparent"}`}><Check className="size-3.5" /></span>
                  <span><span className="block text-sm font-medium text-[#31453E]">{habit.title}</span><span className="mt-0.5 block text-[11px] text-[#7C877F]">{habit.description}</span></span>
                </button>
              );
            })}
          </div>
          <p className="mt-5 border-t border-[#E5E8E1] pt-4 text-xs leading-5 text-[#6F7D74]"><Target className="mr-1.5 inline size-4 text-[#B16F4B]" />{settings.busyDayAction}</p>
        </div>
      </section>

      <section className="mt-5 flex flex-col gap-3 rounded-[22px] border border-[#DDD8CB] bg-[#F2EEE4] px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3"><Clock3 className="mt-0.5 size-5 shrink-0 text-[#9B6B4D]" /><div><h2 className="text-sm font-semibold text-[#51483D]">关联评估只是补充，不替代真实日记</h2><p className="mt-1 text-xs leading-5 text-[#7C7165]">NHANES 模型区分能力较弱，结果只用于理解群体关联。持续睡眠问题请咨询专业人员。</p></div></div>
        <Link to="/assessment" className="btn-secondary shrink-0">了解评估边界 <ArrowRight className="size-4" /></Link>
      </section>

      <SleepEntryDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </div>
  );
}
