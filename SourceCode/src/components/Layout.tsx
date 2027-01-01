import { Activity, BarChart3, CalendarCheck2, Database, Home, Moon, NotebookPen, ShieldCheck } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { Toaster } from "sonner";
import { SleepDataProvider } from "@/hooks/use-sleep-data";
import "../app.css";

const navigation = [
  { to: "/", label: "睡眠概览", shortLabel: "首页", icon: Home, end: true },
  { to: "/records", label: "睡眠日记", shortLabel: "日记", icon: NotebookPen },
  { to: "/trends", label: "趋势复盘", shortLabel: "趋势", icon: BarChart3 },
  { to: "/plan", label: "习惯计划", shortLabel: "计划", icon: CalendarCheck2 },
  { to: "/assessment", label: "关联评估", shortLabel: "评估", icon: Activity },
  { to: "/data", label: "数据与说明", shortLabel: "说明", icon: Database },
];

export const Layout = () => {
  return (
    <SleepDataProvider>
      <div className="min-h-screen bg-[#F7F7F2] text-[#20322D]">
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-[#DDE2DA] bg-[#F0F2EB] px-5 py-7 lg:flex">
          <NavLink to="/" className="mb-9 flex items-center gap-3 px-2" aria-label="眠时首页">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-[#315C57] text-[#F7F7F2]"><Moon className="size-5" /></span>
            <span><strong className="block text-lg tracking-[0.12em]">眠时</strong><span className="text-[10px] tracking-[0.18em] text-[#758078] uppercase">SleepFirst</span><span className="ml-1 rounded bg-[#DCE7DF] px-1.5 py-0.5 text-[10px] font-semibold text-[#315C57]">V3.0</span></span>
          </NavLink>
          <nav className="space-y-1.5" aria-label="主导航">
            {navigation.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm transition-colors ${isActive ? "bg-[#DCE5D8] font-semibold text-[#294D47]" : "text-[#65736B] hover:bg-[#E7ECE2] hover:text-[#315C57]"}`}>
                <Icon className="size-[18px]" strokeWidth={1.8} />{label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-auto rounded-2xl border border-[#D6DDD2] bg-[#F7F8F2] p-4">
            <ShieldCheck className="mb-2 size-5 text-[#527268]" />
            <p className="text-xs font-semibold text-[#40594F]">记录留在本机</p>
            <p className="mt-1 text-[11px] leading-5 text-[#78827A]">无需账号，支持 JSON 备份迁移。关联评估不上传。</p>
          </div>
        </aside>

        <div className="sticky top-0 z-40 flex items-center justify-between border-b border-[#DDE2DA] bg-[#F7F7F2]/95 px-5 py-3 backdrop-blur lg:hidden">
          <NavLink to="/" className="flex items-center gap-2.5"><span className="flex size-9 items-center justify-center rounded-xl bg-[#315C57] text-white"><Moon className="size-4" /></span><strong className="tracking-[0.12em]">眠时</strong></NavLink>
          <NavLink to="/data" className="flex items-center gap-2 text-xs text-[#6D7A72]"><ShieldCheck className="size-4" /> 本地存储</NavLink>
        </div>

        <main className="min-h-screen pb-28 lg:ml-60 lg:pb-10">
          <div className="mx-auto max-w-[1420px] px-5 py-7 sm:px-8 md:py-10 xl:px-12">
            <Outlet />
          </div>
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#D8DED5] bg-[#FCFCF8]/97 px-1 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden" aria-label="移动端主导航">
          {navigation.slice(0, 5).map(({ to, shortLabel, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg text-[10px] ${isActive ? "text-[#315C57] font-semibold" : "text-[#7B857E]"}`}>
              <Icon className="size-5" strokeWidth={1.8} /><span>{shortLabel}</span>
            </NavLink>
          ))}
        </nav>
        <Toaster position="top-center" richColors closeButton />
      </div>
    </SleepDataProvider>
  );
};
