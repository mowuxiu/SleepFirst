import { useEffect, useMemo, useState, type ReactNode } from "react";
import { DEFAULT_SETTINGS, type SleepEntry, type SleepSettings } from "@/lib/sleep";
import { SleepDataContext, type PersistedData, type SleepDataContextValue } from "@/hooks/sleep-data-context";

const STORAGE_KEY = "sleep-first:local-data:v1";

const initialData: PersistedData = {
  entries: [],
  settings: DEFAULT_SETTINGS,
  checkins: {},
};

function loadData(): PersistedData {
  if (typeof window === "undefined") return initialData;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialData;
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    return {
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      checkins: parsed.checkins && typeof parsed.checkins === "object" ? parsed.checkins : {},
    };
  } catch {
    return initialData;
  }
}

export function SleepDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<PersistedData>(loadData);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  const value = useMemo<SleepDataContextValue>(() => ({
    ...data,
    saveEntry: (entry: SleepEntry) => {
      setData((current) => {
        const withoutSameDate = current.entries.filter((item) => item.date !== entry.date && item.id !== entry.id);
        return { ...current, entries: [...withoutSameDate, entry].sort((a, b) => b.date.localeCompare(a.date)) };
      });
    },
    deleteEntry: (id) => {
      setData((current) => ({ ...current, entries: current.entries.filter((entry) => entry.id !== id) }));
    },
    updateSettings: (settings: SleepSettings) => {
      setData((current) => ({ ...current, settings }));
    },
    toggleHabit: (habitId, date) => {
      setData((current) => {
        const existing = current.checkins[date] ?? [];
        const next = existing.includes(habitId)
          ? existing.filter((id) => id !== habitId)
          : [...existing, habitId];
        return { ...current, checkins: { ...current.checkins, [date]: next } };
      });
    },
    importData: (incoming, mode) => {
      setData((current) => {
        if (mode === "replace") {
          return {
            entries: [...incoming.entries].sort((a, b) => b.date.localeCompare(a.date)),
            settings: incoming.settings,
            checkins: incoming.checkins,
          };
        }
        const byDate = new Map<string, SleepEntry>();
        for (const item of current.entries) byDate.set(item.date, item);
        for (const item of incoming.entries) byDate.set(item.date, item);
        const entries = Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
        const checkins: Record<string, string[]> = { ...current.checkins };
        for (const [date, ids] of Object.entries(incoming.checkins)) {
          checkins[date] = Array.from(new Set([...(checkins[date] ?? []), ...ids]));
        }
        return { entries, settings: incoming.settings, checkins };
      });
    },
    clearAll: () => setData(initialData),
  }), [data]);

  return <SleepDataContext.Provider value={value}>{children}</SleepDataContext.Provider>;
}
