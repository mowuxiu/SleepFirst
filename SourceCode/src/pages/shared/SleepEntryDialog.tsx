import { useEffect, useState, type FormEvent } from "react";
import { BedDouble, Clock3, X } from "lucide-react";
import { toast } from "sonner";
import { useSleepData } from "@/hooks/sleep-data-context";
import {
  durationBetween,
  formatDuration,
  toLocalISODate,
  type Recovery,
  type SleepEntry,
} from "@/lib/sleep";

interface SleepEntryDialogProps {
  open: boolean;
  onClose: () => void;
  entry?: SleepEntry | null;
}

function SleepEntryDialogContent({ onClose, entry }: Omit<SleepEntryDialogProps, "open">) {
  const { saveEntry } = useSleepData();
  const [date, setDate] = useState(entry?.date ?? toLocalISODate());
  const [bedTime, setBedTime] = useState(entry?.bedTime ?? "23:00");
  const [sleepTime, setSleepTime] = useState(entry?.sleepTime ?? "23:30");
  const [wakeTime, setWakeTime] = useState(entry?.wakeTime ?? "07:30");
  const [recovery, setRecovery] = useState<Recovery>(entry?.recovery ?? 3);
  const [estimated, setEstimated] = useState(entry?.estimated ?? true);
  const [note, setNote] = useState(entry?.note ?? "");
  const [error, setError] = useState("");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const currentDuration = durationBetween(sleepTime, wakeTime);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (date > toLocalISODate()) {
      setError("记录日期不能晚于今天。");
      return;
    }
    if (currentDuration > 16 * 60) {
      setError("计算结果超过 16 小时，请检查入睡和起床时间。记录日期指起床日。");
      return;
    }
    if (durationBetween(bedTime, sleepTime) > 12 * 60) {
      setError("上床与入睡时间相隔超过 12 小时，请检查输入。");
      return;
    }
    saveEntry({
      id: entry?.id ?? globalThis.crypto.randomUUID(),
      date,
      bedTime,
      sleepTime,
      wakeTime,
      recovery,
      estimated,
      note: note.trim(),
    });
    toast.success(entry ? "睡眠记录已更新" : "已保存这一晚", {
      description: `${formatDuration(currentDuration)} · 可在睡眠日记中继续修改`,
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-[#14221E]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="sleep-entry-title" className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] bg-[#FCFCF8] shadow-2xl sm:rounded-[28px]">
        <div className="flex items-start justify-between border-b border-[#E3E7E0] px-6 py-5 sm:px-8">
          <div>
            <p className="mb-1 flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-[#738078] uppercase"><BedDouble className="size-4" /> Sleep diary</p>
            <h2 id="sleep-entry-title" className="text-2xl font-semibold tracking-tight text-[#20322D]">{entry ? "修改这次记录" : "记录昨夜睡眠"}</h2>
            <p className="mt-1 text-xs text-[#7A867F]">日期按起床日填写，系统会自动处理跨午夜。</p>
          </div>
          <button type="button" onClick={onClose} className="icon-button" aria-label="关闭记录窗口"><X className="size-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-6 sm:px-8">
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="field-label sm:col-span-2">记录日期（起床日）
              <input className="field-input" type="date" value={date} max={toLocalISODate()} onChange={(event) => setDate(event.target.value)} required />
            </label>
            <label className="field-label">上床时间
              <input className="field-input" type="time" value={bedTime} onChange={(event) => setBedTime(event.target.value)} required />
            </label>
            <label className="field-label">估计入睡时间
              <input className="field-input" type="time" value={sleepTime} onChange={(event) => setSleepTime(event.target.value)} required />
            </label>
            <label className="field-label">起床时间
              <input className="field-input" type="time" value={wakeTime} onChange={(event) => setWakeTime(event.target.value)} required />
            </label>
            <label className="field-label">醒来后的恢复感
              <select className="field-input" value={recovery} onChange={(event) => setRecovery(Number(event.target.value) as Recovery)}>
                <option value={1}>1 · 很疲惫</option>
                <option value={2}>2 · 有点疲惫</option>
                <option value={3}>3 · 一般</option>
                <option value={4}>4 · 较精神</option>
                <option value={5}>5 · 很精神</option>
              </select>
            </label>
          </div>
          <div className="mt-5 flex items-center justify-between rounded-2xl bg-[#EDF1E9] px-4 py-3">
            <span className="flex items-center gap-2 text-sm text-[#53635B]"><Clock3 className="size-4" /> 本次睡眠时长</span>
            <strong className="text-lg text-[#315C57]">{formatDuration(currentDuration)}</strong>
          </div>
          <label className="mt-5 flex cursor-pointer items-center gap-3 text-sm text-[#53635B]">
            <input type="checkbox" checked={estimated} onChange={(event) => setEstimated(event.target.checked)} className="size-4 accent-[#315C57]" />
            时间为估计值（而不是设备测量）
          </label>
          <label className="field-label mt-5">备注（可选）
            <textarea className="field-input min-h-20 resize-none" maxLength={120} value={note} onChange={(event) => setNote(event.target.value)} placeholder="例如：晚间咖啡、夜间醒来、第二天有考试……" />
          </label>
          {error && <p role="alert" className="mt-4 rounded-xl bg-[#F8E9E3] px-4 py-3 text-sm text-[#934B32]">{error}</p>}
          <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" className="btn-secondary" onClick={onClose}>取消</button>
            <button type="submit" className="btn-primary">{entry ? "保存修改" : "保存这一晚"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function SleepEntryDialog({ open, onClose, entry }: SleepEntryDialogProps) {
  if (!open) return null;
  return <SleepEntryDialogContent onClose={onClose} entry={entry} />;
}
