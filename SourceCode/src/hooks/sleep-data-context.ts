import { createContext, useContext } from "react";
import type { SleepEntry, SleepSettings } from "@/lib/sleep";

export interface PersistedData {
  entries: SleepEntry[];
  settings: SleepSettings;
  checkins: Record<string, string[]>;
}

export interface SleepDataContextValue extends PersistedData {
  saveEntry: (entry: SleepEntry) => void;
  deleteEntry: (id: string) => void;
  updateSettings: (settings: SleepSettings) => void;
  toggleHabit: (habitId: string, date: string) => void;
  importData: (incoming: PersistedData, mode: "merge" | "replace") => void;
  clearAll: () => void;
}

export const SleepDataContext = createContext<SleepDataContextValue | null>(null);

export function useSleepData(): SleepDataContextValue {
  const context = useContext(SleepDataContext);
  if (!context) throw new Error("useSleepData must be used inside SleepDataProvider");
  return context;
}
