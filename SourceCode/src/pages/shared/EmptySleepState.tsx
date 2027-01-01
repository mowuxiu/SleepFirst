import { MoonStar, Plus } from "lucide-react";

interface EmptySleepStateProps {
  onRecord: () => void;
  compact?: boolean;
}

export function EmptySleepState({ onRecord, compact = false }: EmptySleepStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center rounded-[24px] border border-dashed border-[#BFC9BF] bg-[#F7F7F2] px-6 text-center ${compact ? "py-9" : "py-16"}`}>
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-[#E3E9DF] text-[#315C57]">
        <MoonStar className="size-5" />
      </div>
      <h3 className="text-lg font-semibold text-[#263A34]">还没有睡眠记录</h3>
      <p className="mt-2 max-w-sm text-sm leading-6 text-[#718078]">先记录昨夜，趋势和建议会随着真实记录逐步出现，不需要一次补齐所有历史。</p>
      <button type="button" onClick={onRecord} className="btn-primary mt-5">
        <Plus className="size-4" /> 记录第一晚
      </button>
    </div>
  );
}
