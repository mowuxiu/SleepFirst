import ReactECharts from "echarts-for-react";
import { formatDuration, formatFullDate, formatShortDate, sleepDuration, type SleepEntry } from "@/lib/sleep";

interface SleepChartProps {
  dates: string[];
  entries: Array<SleepEntry | null>;
  targetMinutes: number;
  height?: number;
}

export function SleepChart({ dates, entries, targetMinutes, height = 320 }: SleepChartProps) {
  const values = entries.map((entry) => entry ? Number((sleepDuration(entry) / 60).toFixed(2)) : null);
  const hasData = entries.some(Boolean);
  const option = {
    animationDuration: 350,
    grid: { left: 46, right: 22, top: 42, bottom: 38 },
    tooltip: {
      trigger: "axis",
      backgroundColor: "#FFFFFF",
      borderColor: "#DDE2DA",
      textStyle: { color: "#263A34", fontSize: 12 },
      formatter: (params: Array<{ dataIndex: number }>) => {
        const index = params[0]?.dataIndex ?? 0;
        const entry = entries[index];
        return `<strong>${formatFullDate(dates[index])}</strong><br/>${entry ? `睡眠：${formatDuration(sleepDuration(entry))}<br/>恢复感：${entry.recovery}/5${entry.estimated ? "<br/>时间为估计值" : ""}` : "未记录"}`;
      },
    },
    xAxis: {
      type: "category",
      data: dates.map(formatShortDate),
      axisLine: { lineStyle: { color: "#C9D0C8" } },
      axisTick: { show: false },
      axisLabel: { color: "#738078", fontSize: 11, margin: 14 },
    },
    yAxis: {
      type: "value",
      min: 0,
      max: 12,
      interval: 3,
      name: "小时",
      nameTextStyle: { color: "#738078", padding: [0, 0, 0, 24] },
      axisLabel: { color: "#738078", fontSize: 11 },
      splitLine: { lineStyle: { color: "#E8EBE5", type: "dashed" } },
    },
    series: [
      {
        name: "睡眠时长",
        type: "line",
        data: values,
        connectNulls: false,
        symbol: "circle",
        symbolSize: 9,
        showSymbol: true,
        lineStyle: { color: "#315C57", width: 3 },
        itemStyle: { color: "#F7F7F2", borderColor: "#315C57", borderWidth: 3 },
        markLine: {
          silent: true,
          symbol: "none",
          data: [
            { yAxis: 7, name: "7小时参考", lineStyle: { color: "#A6B0A8", type: "dotted", width: 1.5 }, label: { formatter: "7小时参考", color: "#7A857E", position: "insideEndBottom" } },
            { yAxis: Number((targetMinutes / 60).toFixed(2)), name: "个人目标", lineStyle: { color: "#C2794D", type: "dashed", width: 1.5 }, label: { formatter: "个人目标", color: "#A3603C", position: "insideStartTop" } },
          ],
        },
      },
    ],
  };
  return (
    <div className="relative">
      {!hasData && <div className="absolute inset-0 z-10 flex items-center justify-center text-sm text-[#7B867F]">保存记录后，这里会出现趋势</div>}
      <ReactECharts option={option} style={{ height, width: "100%" }} notMerge />
    </div>
  );
}
