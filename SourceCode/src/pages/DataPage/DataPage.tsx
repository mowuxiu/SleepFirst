import { useRef, useState, type ChangeEvent } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, CircleAlert, Database, Download, ExternalLink, FileJson, FolderOpen, ShieldCheck, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { useSleepData } from "@/hooks/sleep-data-context";
import type { PersistedData } from "@/hooks/sleep-data-context";
import { DEFAULT_SETTINGS, type Recovery, type SleepEntry, type SleepSettings } from "@/lib/sleep";
import { PageHeader } from "@/pages/shared/PageHeader";

const modules = [
  { name: "P_SLQ", label: "睡眠问卷", rows: "10,195", fields: "工作日 / 周末睡眠时长、作息时刻、打鼾、日间嗜睡", url: "https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/P_SLQ.htm" },
  { name: "P_DEMO", label: "人口学", rows: "15,560", fields: "年龄、性别、教育、族裔、调查权重", url: "https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/P_DEMO.htm" },
  { name: "P_BMX", label: "身体测量", rows: "14,300", fields: "BMI 等体测数据", url: "https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/P_BMX.htm" },
  { name: "P_PAQ", label: "身体活动", rows: "9,693", fields: "中高强度休闲运动、久坐", url: "https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/P_PAQ.htm" },
  { name: "P_SMQ", label: "吸烟", rows: "11,137", fields: "是否达到 100 支、当前吸烟状态", url: "https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/P_SMQ.htm" },
  { name: "P_ALQ", label: "饮酒", rows: "8,965", fields: "饮酒经历与过去一年饮酒频率", url: "https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles/P_ALQ.htm" },
];

const TIME_RE = /^\d{2}:\d{2}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

interface SaveFileHandleLike {
  name: string;
  createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }>;
}

async function postLocalJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-SleepFirst-Client": "1" },
    body: JSON.stringify(body),
  });
  if (res.status === 404 || res.status === 405) throw new Error("LOCAL_API_UNAVAILABLE");
  const data = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) throw new Error(data.error || "导出操作未完成");
  return data as T;
}

function validTime(value: unknown): value is string {
  return typeof value === "string" && TIME_RE.test(value) && Number(value.slice(0, 2)) < 24 && Number(value.slice(3)) < 60;
}

interface ImportPreview {
  fileName: string;
  exportedAt: string;
  appVersion: string;
  data: PersistedData;
  addedDates: string[];
  conflictDates: string[];
}

function parseBackupText(text: string): { data: PersistedData; exportedAt: string; appVersion: string } {
  const raw = JSON.parse(text) as Record<string, unknown>;
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.entries)) {
    throw new Error("文件中未找到睡眠记录数组 entries，请确认选择的是眠时导出的 JSON 备份。");
  }
  const byDate = new Map<string, SleepEntry>();
  for (const item of raw.entries as Array<Record<string, unknown>>) {
    if (!item || typeof item !== "object") continue;
    if (typeof item.date !== "string" || !DATE_RE.test(item.date)) continue;
    const sleepTime = validTime(item.sleepTime) ? item.sleepTime : (validTime(item.bedTime) ? item.bedTime : null);
    const wakeTime = validTime(item.wakeTime) ? item.wakeTime : null;
    if (!sleepTime || !wakeTime) continue;
    const recoveryNum = Number(item.recovery);
    const recovery = ([1, 2, 3, 4, 5].includes(recoveryNum) ? recoveryNum : 3) as Recovery;
    byDate.set(item.date, {
      id: typeof item.id === "string" && item.id ? item.id : crypto.randomUUID(),
      date: item.date,
      bedTime: validTime(item.bedTime) ? item.bedTime : sleepTime,
      sleepTime,
      wakeTime,
      recovery,
      estimated: Boolean(item.estimated),
      note: typeof item.note === "string" ? item.note.slice(0, 200) : "",
    });
  }
  if (byDate.size === 0) {
    throw new Error("备份中的记录缺少有效日期或入睡/起床时间，已停止导入以避免损坏现有数据。");
  }
  const rawSettings = (raw.settings && typeof raw.settings === "object" ? raw.settings : {}) as Partial<SleepSettings>;
  const settings: SleepSettings = {
    ...DEFAULT_SETTINGS,
    ...rawSettings,
    selectedHabits: Array.isArray(rawSettings.selectedHabits) ? rawSettings.selectedHabits.slice(0, 3) : DEFAULT_SETTINGS.selectedHabits,
  };
  const checkins: Record<string, string[]> = {};
  if (raw.checkins && typeof raw.checkins === "object") {
    for (const [date, ids] of Object.entries(raw.checkins as Record<string, unknown>)) {
      if (DATE_RE.test(date) && Array.isArray(ids)) checkins[date] = ids.filter((v): v is string => typeof v === "string");
    }
  }
  return {
    data: { entries: Array.from(byDate.values()), settings, checkins },
    exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : "未记录导出时间",
    appVersion: typeof raw.appVersion === "string" && raw.appVersion ? raw.appVersion : "未标注（V2及更早版本导出）",
  };
}

export default function DataPage() {
  const { entries, settings, checkins, clearAll, importData } = useSleepData();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [showReplaceEntry, setShowReplaceEntry] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [showClearPanel, setShowClearPanel] = useState(false);
  const [clearArmed, setClearArmed] = useState(false);
  const [exportingFolder, setExportingFolder] = useState(false);
  const [savingDefaultExport, setSavingDefaultExport] = useState(false);
  const [savedExport, setSavedExport] = useState<{ path: string; canReveal: boolean; title?: string } | null>(null);
  const checkinCount = Object.values(checkins).reduce((sum, items) => sum + items.length, 0);

  function buildExportPayload() {
    const payload = {
      product: "眠时 SleepFirst",
      schemaVersion: 3,
      appVersion: "3.0.0",
      exportedAt: new Date().toISOString(),
      storageBoundary: "当前浏览器 localStorage（可通过 JSON 文件手动跨设备迁移）",
      entries,
      settings,
      checkins,
    };
    return {
      filename: `眠时_个人数据_${new Date().toISOString().slice(0, 10)}.json`,
      content: JSON.stringify(payload, null, 2),
    };
  }

  async function exportData() {
    if (savingDefaultExport) return;
    const { filename, content } = buildExportPayload();
    setSavingDefaultExport(true);
    try {
      // 桌面 exe：调用本地服务弹出带 .json 过滤器的原生“另存为”窗口，确认写入后才返回路径
      const saved = await postLocalJson<{ ok: boolean; cancelled?: boolean; path?: string }>(
        "/__sleepfirst/save-export-as",
        { filename, content },
      );
      if (saved.cancelled || !saved.path) {
        toast.info("已取消导出，未生成备份文件");
        return;
      }
      setSavedExport({ path: saved.path, canReveal: true, title: "备份已保存到指定位置" });
      toast.success("备份已保存到所选位置", { description: saved.path });
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg !== "LOCAL_API_UNAVAILABLE") {
        toast.error("导出失败", { description: msg || "本地导出接口不可用。" });
        return;
      }
    } finally {
      setSavingDefaultExport(false);
    }

    // 纯浏览器网页版：优先用系统“另存为”窗口，取消时不误报成功
    const picker = (window as unknown as { showSaveFilePicker?: (opts: unknown) => Promise<SaveFileHandleLike> }).showSaveFilePicker;
    if (picker) {
      try {
        const handle = await picker({
          suggestedName: filename,
          types: [{ description: "眠时 JSON 备份", accept: { "application/json": [".json"] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(content);
        await writable.close();
        setSavedExport({ path: handle.name, canReveal: false });
        toast.success("备份已保存", { description: handle.name });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          toast.info("已取消导出，未生成备份文件");
        } else {
          toast.error("导出失败", { description: err instanceof Error ? err.message : "无法写入所选位置。" });
        }
      }
      return;
    }

    // 极少数不支持 showSaveFilePicker 的浏览器才走默认下载
    const blob = new Blob([content], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    setSavedExport(null);
    toast.info("已开始下载备份", { description: "请在浏览器默认下载目录或下载记录中查看文件。" });
  }

  async function exportToChosenFolder() {
    const { filename, content } = buildExportPayload();
    setExportingFolder(true);
    try {
      // 桌面 exe：调用本地服务弹出系统选文件夹窗口并直接写入磁盘
      const chosen = await postLocalJson<{ ok: boolean; cancelled?: boolean; path?: string }>(
        "/__sleepfirst/choose-export-folder",
        {},
      );
      if (chosen.cancelled || !chosen.path) {
        toast.info("已取消选择文件夹，未生成备份文件");
        return;
      }
      const saved = await postLocalJson<{ ok: boolean; path: string }>(
        "/__sleepfirst/save-export",
        { folder: chosen.path, filename, content },
      );
      setSavedExport({ path: saved.path, canReveal: true });
      toast.success("备份已保存到所选文件夹", { description: saved.path });
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg !== "LOCAL_API_UNAVAILABLE") {
        toast.error("选择文件夹导出失败", { description: msg || "本地导出接口不可用。" });
        return;
      }
    } finally {
      setExportingFolder(false);
    }

    // 浏览器环境回退：使用系统“另存为”窗口让用户自选目录与文件名
    const picker = (window as unknown as { showSaveFilePicker?: (opts: unknown) => Promise<SaveFileHandleLike> }).showSaveFilePicker;
    if (picker) {
      try {
        const handle = await picker({
          suggestedName: filename,
          types: [{ description: "眠时 JSON 备份", accept: { "application/json": [".json"] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(content);
        await writable.close();
        setSavedExport({ path: `所选文件夹\\${handle.name}`, canReveal: false });
        toast.success("备份已保存到你选择的文件夹", { description: handle.name });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          toast.info("已取消保存，未生成备份文件");
        } else {
          toast.error("保存失败", { description: err instanceof Error ? err.message : "无法写入所选位置。" });
        }
      }
      return;
    }

    await exportData();
  }

  async function revealSavedFile() {
    if (!savedExport) return;
    try {
      await postLocalJson<{ ok: boolean }>("/__sleepfirst/reveal-in-explorer", { path: savedExport.path });
    } catch (err) {
      toast.error("打开文件夹失败", { description: err instanceof Error ? err.message : "请按路径手动打开。" });
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const { data, exportedAt, appVersion } = parseBackupText(text);
      const localDates = new Set(entries.map((e) => e.date));
      const dates = Array.from(new Set(data.entries.map((e) => e.date))).sort();
      const conflictDates = dates.filter((d) => localDates.has(d));
      const addedDates = dates.filter((d) => !localDates.has(d));
      setImportPreview({ fileName: file.name, exportedAt, appVersion, data, addedDates, conflictDates });
      setShowReplaceEntry(false);
      setConfirmReplace(false);
    } catch (err) {
      toast.error("导入预览未通过", { description: err instanceof Error ? err.message : "文件不是有效的 JSON 备份。" });
    }
  }

  function applyImport(mode: "merge" | "replace") {
    if (!importPreview) return;
    if (mode === "replace" && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    const { addedDates, conflictDates, data } = importPreview;
    importData(data, mode);
    toast.success(mode === "merge" ? "已完成合并导入" : "已用备份完全替换本机数据", {
      description: mode === "merge" ? `新增 ${addedDates.length} 天记录，覆盖 ${conflictDates.length} 个冲突日期。` : `本机数据已替换为备份中的 ${data.entries.length} 条记录。`,
    });
    setImportPreview(null);
    setShowReplaceEntry(false);
    setConfirmReplace(false);
    setShowClearPanel(false);
    setClearArmed(false);
  }

  function handleClearConfirmed() {
    if (!clearArmed) {
      setClearArmed(true);
      return;
    }
    clearAll();
    setShowClearPanel(false);
    setClearArmed(false);
    toast.success("本机个人数据已清除", { description: "你仍可随时通过此前导出的 JSON 文件恢复记录。" });
  }

  return (
    <div>
      <PageHeader
        eyebrow="Data & transparency · V3.0"
        title="数据来源、模型边界与个人控制"
        description="原始公开数据、训练过程、网页推理和个人记录分开管理。你可以查看模型依据，也可以随时导出备份、预览导入冲突或清除本地数据。"
      />

      <section className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="card p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2"><ShieldCheck className="size-5 text-[#527468]" /><h2 className="section-title">你的数据由你控制</h2></div>
            <span className="rounded-full bg-[#DCE7DF] px-3 py-1 text-xs font-semibold text-[#315C57]">V3.0 备份安全版</span>
          </div>
          <p className="mt-2 text-xs leading-5 text-[#7B867F]">数据存于当前浏览器 localStorage，命名空间为 sleep-first:local-data:v1。没有账号或服务端同步；换电脑或换浏览器时，可通过导出 / 导入 JSON 文件手动迁移。</p>
          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[#F0F2EB] p-4"><p className="text-2xl font-semibold">{entries.length}</p><p className="mt-1 text-[11px] text-[#7B867F]">睡眠记录</p></div>
            <div className="rounded-2xl bg-[#F0F2EB] p-4"><p className="text-2xl font-semibold">{checkinCount}</p><p className="mt-1 text-[11px] text-[#7B867F]">习惯打卡</p></div>
            <div className="rounded-2xl bg-[#F0F2EB] p-4"><p className="text-2xl font-semibold">{settings.selectedHabits.length}</p><p className="mt-1 text-[11px] text-[#7B867F]">计划行动</p></div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button type="button" className="btn-primary justify-center" data-testid="export-folder-btn" disabled={exportingFolder} onClick={exportToChosenFolder}><FolderOpen className="size-4" /> {exportingFolder ? "正在等待选择文件夹…" : "选择文件夹导出备份"}</button>
            <button type="button" className="btn-secondary justify-center text-[#315C57]" data-testid="export-default-btn" disabled={savingDefaultExport} onClick={() => { void exportData(); }}><Download className="size-4" /> {savingDefaultExport ? "正在等待保存位置…" : "导出 JSON 备份"}</button>
            <button type="button" className="btn-secondary justify-center text-[#315C57]" onClick={() => fileInputRef.current?.click()}><Upload className="size-4" /> 导入 JSON 备份</button>
            <button type="button" className="btn-secondary justify-center text-[#92513B]" onClick={() => { setShowClearPanel(true); setClearArmed(false); }}><Trash2 className="size-4" /> 清除全部个人数据</button>
          </div>
          <input ref={fileInputRef} type="file" accept=".json,application/json" className="hidden" data-testid="import-file-input" onChange={handleFileChange} />
          {savedExport && (
            <div className="mt-4 rounded-xl border border-[#BFD4C5] bg-[#EDF5EE] p-3.5" data-testid="export-saved-banner">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#315C57]" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#2E4F46]">{savedExport.title || (savedExport.canReveal ? "备份已写入你选择的文件夹" : "备份已保存到所选位置")}</p>
                  <p className="mt-1 break-all text-xs leading-5 text-[#3F5C53]" data-testid="export-saved-path">{savedExport.path}</p>
                </div>
              </div>
              {savedExport.canReveal && (
                <div className="mt-2.5 flex pl-6">
                  <button type="button" className="btn-secondary px-3 py-1.5 text-xs text-[#315C57]" data-testid="reveal-export-btn" onClick={revealSavedFile}><FolderOpen className="size-3.5" /> 打开所在文件夹并选中文件</button>
                </div>
              )}
            </div>
          )}
          <p className="mt-3 text-[11px] leading-5 text-[#879087]">选“选择文件夹导出备份”直接把JSON写进指定目录；点“导出 JSON 备份”弹出“另存为”窗口，可自选保存位置和文件名（自动补.json后缀），点保存才写盘，点取消不生成文件。关联评估输入不写入备份。</p>

          {importPreview && (
            <div className="mt-5 rounded-2xl border-2 border-[#6F9182] bg-[#F3F7F3] p-5" data-testid="import-preview-card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#243C35]">导入前确认 · 冲突预览</p>
                  <p className="mt-1 text-xs text-[#5E6E64]">文件：{importPreview.fileName} ｜ 导出时间：{importPreview.exportedAt.slice(0, 19).replace("T", " ")}</p>
                  <p className="mt-0.5 text-xs text-[#738078]">来源程序版本：{importPreview.appVersion}</p>
                </div>
                <button type="button" className="icon-button" aria-label="取消导入预览" onClick={() => { setImportPreview(null); setShowReplaceEntry(false); setConfirmReplace(false); }}><X className="size-4" /></button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-white p-3"><span className="text-xs text-[#738078]">本地没有的新日期</span><p className="mt-1 text-lg font-semibold text-[#315C57]">新增 {importPreview.addedDates.length} 天</p></div>
                <div className="rounded-xl bg-white p-3"><span className="text-xs text-[#738078]">与本机相同的日期</span><p className="mt-1 text-lg font-semibold text-[#92513B]">冲突 {importPreview.conflictDates.length} 天</p></div>
              </div>
              <p className="mt-3 text-xs leading-5 text-[#54635B]">
                {importPreview.conflictDates.length > 0
                  ? `冲突日期（${importPreview.conflictDates.slice(0, 6).join("、")}${importPreview.conflictDates.length > 6 ? " 等" : ""}）：合并时这些日期的记录以备份为准。`
                  : "没有与本机重叠的日期，合并导入不会覆盖任何现有记录。"}
              </p>
              <p className="mt-2 text-xs leading-5 text-[#54635B]">作息目标与习惯计划设置会同步为备份中的设置；习惯打卡按日期合并去重。</p>

              <div className="mt-4 rounded-2xl border border-[#6F9182] bg-white/80 p-4">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#315C57]">
                  <span>推荐 · 大多数换机、补记录的情况选这个</span>
                  <span className="rounded bg-[#DCE7DF] px-2 py-0.5 text-[11px]">安全</span>
                </div>
                <button type="button" className="btn-primary w-full justify-center py-3" data-testid="merge-import-btn" onClick={() => applyImport("merge")}><CheckCircle2 className="size-4" /> 合并导入（保留其他本地日期）</button>
                <p className="mt-2 text-[11px] leading-5 text-[#6E7B73]">只会新增本机缺少的日期、更新上述 {importPreview.conflictDates.length} 个冲突日期，其余本地记录全部保留。</p>
              </div>

              <div className="mt-3 rounded-xl border border-[#E2D6CE] bg-[#FBF9F6]" data-testid="replace-secondary-entry">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-medium text-[#7D665B]"
                  data-testid="toggle-replace-entry"
                  aria-expanded={showReplaceEntry}
                  onClick={() => { setShowReplaceEntry((v) => !v); if (showReplaceEntry) setConfirmReplace(false); }}
                >
                  <span>其他操作：用备份完全替换本机数据</span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#8C7A70]">{showReplaceEntry ? "收起" : "展开次级入口"} {showReplaceEntry ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}</span>
                </button>
                {showReplaceEntry && (
                  <div className="border-t border-[#EEDFD6] px-4 pt-3 pb-4" data-testid="replace-expanded-box">
                    <p className="text-xs leading-5 text-[#7B5547]">只适合本机数据作废、要整份还原旧备份的情况。它会清掉当前本机的 {entries.length} 条记录（包括备份里没有的新日期），换成备份中的 {importPreview.data.entries.length} 条记录，且不能直接撤销。</p>
                    {confirmReplace && (
                      <p className="mt-3 rounded-xl bg-[#F8E9E3] px-3 py-2 text-xs font-medium text-[#934B32]">再点一次“确认完全替换”就会清空本机现有 {entries.length} 条记录。如果只是不想丢数据，请直接点上方深绿色的“合并导入”。</p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <button type="button" className={`btn-secondary ${confirmReplace ? "bg-[#B64A35] text-white hover:bg-[#9E3F2C]" : "text-[#92513B]"}`} data-testid="replace-action-btn" onClick={() => applyImport("replace")}>{confirmReplace ? "确认完全替换" : "完全替换本机数据"}</button>
                      <button type="button" className="btn-secondary" data-testid="cancel-replace-btn" onClick={() => { setShowReplaceEntry(false); setConfirmReplace(false); }}>取消</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {showClearPanel && (
            <div className="mt-5 rounded-2xl border border-[#D7B4A5] bg-[#FBF3EE] p-5" data-testid="clear-confirm-panel">
              <p className="text-sm font-semibold text-[#8C3F2B]">确认清除本机数据（不可直接撤销）</p>
              <p className="mt-2 text-xs leading-5 text-[#7B5547]">将删除当前浏览器中的 {entries.length} 条睡眠记录、{checkinCount} 次习惯打卡和当前作息计划。如果之后想恢复，请先导出 JSON 备份。</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" className="btn-secondary text-[#315C57]" disabled={savingDefaultExport} onClick={() => { void exportData(); }}><Download className="size-4" /> {savingDefaultExport ? "正在等待保存位置…" : "先导出备份"}</button>
                <button type="button" className="btn-primary bg-[#B64A35] hover:bg-[#9E3F2C]" onClick={handleClearConfirmed}>{clearArmed ? "再次点击，确认永久删除" : "我已了解风险，准备清除"}</button>
                <button type="button" className="btn-secondary" onClick={() => { setShowClearPanel(false); setClearArmed(false); }}>取消</button>
              </div>
            </div>
          )}
        </div>

        <div className="card p-6 sm:p-7">
          <div className="flex items-center gap-2"><Database className="size-5 text-[#527468]" /><h2 className="section-title">模型卡摘要</h2></div>
          <dl className="mt-5 space-y-4 text-sm">
            <div className="flex justify-between gap-4 border-b border-[#E6E9E3] pb-3"><dt className="text-[#738078]">任务</dt><dd className="text-right font-medium">工作日短睡眠关联</dd></div>
            <div className="flex justify-between gap-4 border-b border-[#E6E9E3] pb-3"><dt className="text-[#738078]">算法</dt><dd className="text-right font-medium">加权逻辑回归</dd></div>
            <div className="flex justify-between gap-4 border-b border-[#E6E9E3] pb-3"><dt className="text-[#738078]">分析 / 测试样本</dt><dd className="text-right font-medium">4,425 / 885</dd></div>
            <div className="flex justify-between gap-4 border-b border-[#E6E9E3] pb-3"><dt className="text-[#738078]">测试 ROC AUC</dt><dd className="text-right font-medium">0.578（较弱）</dd></div>
            <div className="flex justify-between gap-4 border-b border-[#E6E9E3] pb-3"><dt className="text-[#738078]">五折平均 ROC AUC</dt><dd className="text-right font-medium">0.574</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-[#738078]">部署</dt><dd className="text-right font-medium">浏览器本地参数计算</dd></div>
          </dl>
          <div className="mt-5 flex gap-3 rounded-2xl bg-[#F5EFE6] p-4"><CircleAlert className="mt-0.5 size-5 shrink-0 text-[#A76E4C]" /><p className="text-xs leading-5 text-[#786A5B]">不用于疾病诊断、睡眠分期或个体疗效预测；不证明因果关系。美国人群数据需要本地校准后才可用于中国学生干预。</p></div>
        </div>
      </section>

      <section className="card mt-5 overflow-hidden">
        <div className="border-b border-[#E3E7E0] px-6 py-5 sm:px-7"><h2 className="section-title">权威数据源：CDC/NCHS NHANES</h2><p className="mt-1 text-xs leading-5 text-[#7B867F]">2017—2020 年 3 月疫情前合并数据，按匿名编号 SEQN 一对一连接。下表行数为模块原始记录数，不等同于模型分析样本。</p></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead><tr className="bg-[#F1F3ED] text-xs text-[#758179]"><th className="px-7 py-3 font-semibold">模块</th><th className="px-4 py-3 font-semibold">内容</th><th className="px-4 py-3 font-semibold">原始行数</th><th className="px-4 py-3 font-semibold">本系统使用字段</th><th className="px-7 py-3 font-semibold">官方字典</th></tr></thead>
            <tbody className="divide-y divide-[#E8EBE5]">{modules.map((module) => <tr key={module.name}><td className="px-7 py-4 font-mono text-xs font-semibold text-[#315C57]">{module.name}</td><td className="px-4 py-4">{module.label}</td><td className="px-4 py-4">{module.rows}</td><td className="max-w-md px-4 py-4 text-xs leading-5 text-[#6E7B73]">{module.fields}</td><td className="px-7 py-4"><a href={module.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[#315C57] hover:underline">CDC <ExternalLink className="size-3" /></a></td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="mt-5 grid gap-5 md:grid-cols-2">
        <div className="card p-6"><FileJson className="mb-4 size-5 text-[#6E8176]" /><h2 className="section-title">可复现文件</h2><p className="mt-2 text-xs leading-6 text-[#738078]">工程保留原始 XPT、来源 URL、SHA-256、清洗排除记录、训练脚本、测试指标、模型参数和运行说明。训练不需要在网页运行时加载原始数据。</p></div>
        <div className="card p-6"><ExternalLink className="mb-4 size-5 text-[#6E8176]" /><h2 className="section-title">为什么未使用睡眠分期数据</h2><p className="mt-2 text-xs leading-6 text-[#738078]">PhysioNet Sleep-EDF Expanded 主要包含多导睡眠图、技术事件和睡眠分期，与本系统的生活方式反馈目标不匹配，因此只作为扩展参考，不参与本模型训练。</p><a href="https://physionet.org/content/sleep-edfx/1.0.0/" target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#315C57] hover:underline">查看 PhysioNet 数据说明 <ExternalLink className="size-3" /></a></div>
      </section>
    </div>
  );
}
