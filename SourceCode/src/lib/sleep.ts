export type Recovery = 1 | 2 | 3 | 4 | 5;

export interface SleepEntry {
  id: string;
  date: string;
  bedTime: string;
  sleepTime: string;
  wakeTime: string;
  recovery: Recovery;
  estimated: boolean;
  note: string;
}

export interface SleepSettings {
  targetBedTime: string;
  targetWakeTime: string;
  focus: string;
  selectedHabits: string[];
  busyDayAction: string;
}

export interface Habit {
  id: string;
  title: string;
  description: string;
  category: string;
}

export const HABITS: Habit[] = [
  { id: "fixed-wake", title: "固定起床时间", description: "工作日与周末尽量保持一致", category: "规律" },
  { id: "screen-off", title: "睡前 30 分钟离开屏幕", description: "让电子设备退出睡前过渡", category: "环境" },
  { id: "caffeine", title: "下午后减少咖啡因", description: "留意咖啡、茶、能量饮料和巧克力", category: "饮食" },
  { id: "wind-down", title: "睡前 1 小时安静过渡", description: "用拉伸、纸质阅读或放松练习收尾", category: "放松" },
  { id: "daylight", title: "白天户外活动", description: "在可行时接触自然光并保持身体活动", category: "日间" },
  { id: "bedroom", title: "卧室暗、静、凉", description: "减少光线、噪声和过热干扰", category: "环境" },
  { id: "no-alcohol", title: "睡前不饮酒", description: "不把酒精当作助眠方式", category: "饮食" },
];

export const DEFAULT_SETTINGS: SleepSettings = {
  targetBedTime: "23:30",
  targetWakeTime: "07:30",
  focus: "fixed-wake",
  selectedHabits: ["fixed-wake", "screen-off", "wind-down"],
  busyDayAction: "忙碌日只完成睡前 5 分钟放松，不因计划中断而放弃。",
};

export function toLocalISODate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(isoDate: string, amount: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  date.setDate(date.getDate() + amount);
  return toLocalISODate(date);
}

export function formatShortDate(isoDate: string): string {
  const [, month, day] = isoDate.split("-");
  return `${Number(month)}/${Number(day)}`;
}

export function formatFullDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return `${month}月${day}日 ${new Intl.DateTimeFormat("zh-CN", { weekday: "short" }).format(date)}`;
}

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(total: number): string {
  const normalized = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
}

export function durationBetween(start: string, end: string): number {
  let minutes = timeToMinutes(end) - timeToMinutes(start);
  if (minutes <= 0) minutes += 1440;
  return minutes;
}

export function sleepDuration(entry: Pick<SleepEntry, "sleepTime" | "wakeTime">): number {
  return durationBetween(entry.sleepTime, entry.wakeTime);
}

export function targetDuration(settings: SleepSettings): number {
  return durationBetween(settings.targetBedTime, settings.targetWakeTime);
}

export function formatDuration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) return "—";
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return hours > 0 ? `${hours}小时${rest ? ` ${rest}分` : ""}` : `${rest}分钟`;
}

export function average(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function standardDeviation(values: number[]): number | null {
  if (values.length < 2) return null;
  const mean = average(values)!;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
}

export function recentDates(days: number, endDate = toLocalISODate()): string[] {
  return Array.from({ length: days }, (_, index) => addDays(endDate, index - days + 1));
}

export function entriesForDates(entries: SleepEntry[], dates: string[]): Array<SleepEntry | null> {
  return dates.map((date) => entries.find((entry) => entry.date === date) ?? null);
}

export function isWeekend(isoDate: string): boolean {
  const [year, month, day] = isoDate.split("-").map(Number);
  const weekday = new Date(year, month - 1, day).getDay();
  return weekday === 0 || weekday === 6;
}

export function sleepOnsetForRegularity(entry: SleepEntry): number {
  const value = timeToMinutes(entry.sleepTime);
  return value < 12 * 60 ? value + 1440 : value;
}

export function wakeForRegularity(entry: SleepEntry): number {
  return timeToMinutes(entry.wakeTime);
}

export function recoveryLabel(value: Recovery): string {
  return ["很疲惫", "有点疲惫", "一般", "较精神", "很精神"][value - 1];
}

export function entryDateLabel(entry: SleepEntry): string {
  return `${formatFullDate(entry.date)}起床`;
}
