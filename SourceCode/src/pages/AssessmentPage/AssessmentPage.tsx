import { useMemo, useState, type FormEvent } from "react";
import { Activity, ArrowRight, CircleAlert, Database, Info, RotateCcw, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { assessShortSleep } from "@/lib/model";
import { PageHeader } from "@/pages/shared/PageHeader";

const emptyForm = {
  age: "",
  sex: "",
  education: "",
  height: "",
  weight: "",
  moderateMinutes: "",
  vigorousMinutes: "",
  sedentaryHours: "",
  smoking: "",
  alcohol: "",
};

type AssessmentResult = ReturnType<typeof assessShortSleep> | null;

export default function AssessmentPage() {
  const [form, setForm] = useState(emptyForm);
  const [result, setResult] = useState<AssessmentResult>(null);
  const [error, setError] = useState("");
  const bmi = useMemo(() => {
    const height = Number(form.height) / 100;
    const weight = Number(form.weight);
    return height > 0 && weight > 0 ? weight / (height * height) : null;
  }, [form.height, form.weight]);

  function update(field: keyof typeof emptyForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setResult(null);
    setError("");
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const values = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, Number(value)]));
    if (Object.values(form).some((value) => value === "")) {
      setError("请完成所有字段。数据只用于本次本地计算，不会保存。 ");
      return;
    }
    if (values.age < 20 || values.age > 80) return setError("当前模型仅适用于 20—80 岁，超出范围时不应外推。");
    if (values.height < 130 || values.height > 220 || values.weight < 35 || values.weight > 250) return setError("请检查身高和体重是否在合理输入范围内。");
    if ([values.moderateMinutes, values.vigorousMinutes].some((value) => value < 0 || value > 3000)) return setError("每周运动分钟应在 0—3000 之间。");
    if (values.sedentaryHours < 0 || values.sedentaryHours > 16) return setError("每日久坐时间请输入 0—16 小时。");
    if (!bmi) return setError("无法计算 BMI，请检查身高体重。");
    setResult(assessShortSleep({
      age: values.age,
      bmi,
      sedentaryMinutes: values.sedentaryHours * 60,
      activityMetMinutes: values.moderateMinutes + values.vigorousMinutes * 2,
      sex: form.sex,
      education: form.education,
      smoking: form.smoking,
      alcohol: form.alcohol,
    }));
  }

  function reset() {
    setForm(emptyForm);
    setResult(null);
    setError("");
  }

  return (
    <div>
      <PageHeader
        eyebrow="Association, not diagnosis"
        title="短睡眠关联评估"
        description="根据 NHANES 成年样本的逻辑回归模型，了解生活方式字段与工作日睡眠不足 7 小时的群体关联。结果不是个人患病概率，也不能判断睡眠质量。"
      />

      <div className="mb-6 grid gap-4 rounded-[22px] border border-[#D9D7CA] bg-[#F2F0E7] p-5 sm:grid-cols-3">
        <div className="flex gap-3"><Database className="mt-0.5 size-5 shrink-0 text-[#6D7D70]" /><div><p className="text-sm font-semibold">4,425 条分析样本</p><p className="mt-1 text-xs leading-5 text-[#73786E]">来自 2017—2020 年 3 月 NHANES 疫情前合并数据。</p></div></div>
        <div className="flex gap-3"><Activity className="mt-0.5 size-5 shrink-0 text-[#6D7D70]" /><div><p className="text-sm font-semibold">模型参考能力有限（ROC AUC 0.578）</p><p className="mt-1 text-xs leading-5 text-[#73786E]">简单说：模型区分睡够与睡不够的能力较弱，不能用来筛查疾病。</p></div></div>
        <div className="flex gap-3"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-[#6D7D70]" /><div><p className="text-sm font-semibold">仅在浏览器计算</p><p className="mt-1 text-xs leading-5 text-[#73786E]">输入和结果不写入本地存储，也不会上传。</p></div></div>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <form onSubmit={handleSubmit} className="card p-6 sm:p-7">
          <div className="flex items-start justify-between gap-3"><div><h2 className="section-title">填写生活方式信息</h2><p className="mt-1 text-xs text-[#7B867F]">模型数据集性别字段仅有男 / 女两类，此处如实沿用其编码。</p></div><button type="button" className="icon-button" onClick={reset} aria-label="清空评估输入"><RotateCcw className="size-4" /></button></div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <label className="field-label">年龄（20—80 岁）<input className="field-input" type="number" min="20" max="80" value={form.age} onChange={(event) => update("age", event.target.value)} placeholder="例如 22" /></label>
            <label className="field-label">性别（数据集编码）<select className="field-input" value={form.sex} onChange={(event) => update("sex", event.target.value)}><option value="">请选择</option><option value="female">女</option><option value="male">男</option></select></label>
            <label className="field-label sm:col-span-2">最高教育程度<select className="field-input" value={form.education} onChange={(event) => update("education", event.target.value)}><option value="">请选择</option><option value="ed1">低于 9 年级</option><option value="ed2">9—11 年级或同等阶段</option><option value="ed3">高中毕业 / 同等学历</option><option value="ed4">部分大学或副学士阶段</option><option value="ed5">学士及以上</option></select></label>
            <label className="field-label">身高（厘米）<input className="field-input" type="number" min="130" max="220" value={form.height} onChange={(event) => update("height", event.target.value)} placeholder="例如 170" /></label>
            <label className="field-label">体重（千克）<input className="field-input" type="number" min="35" max="250" step="0.1" value={form.weight} onChange={(event) => update("weight", event.target.value)} placeholder="例如 65" /></label>
            <div className="sm:col-span-2 -mt-1 text-xs text-[#78857C]">用于计算 BMI{bmi ? `：${bmi.toFixed(1)} kg/m²` : "，填写身高体重后显示"}。</div>
            <label className="field-label">中等强度休闲运动（分钟 / 周）<input className="field-input" type="number" min="0" max="3000" value={form.moderateMinutes} onChange={(event) => update("moderateMinutes", event.target.value)} placeholder="例如 120" /></label>
            <label className="field-label">高强度休闲运动（分钟 / 周）<input className="field-input" type="number" min="0" max="3000" value={form.vigorousMinutes} onChange={(event) => update("vigorousMinutes", event.target.value)} placeholder="例如 30" /></label>
            <p className="sm:col-span-2 -mt-2 text-xs leading-5 text-[#879087]">模型按“中等强度分钟 + 2 × 高强度分钟”构造运动特征，不含工作和通勤活动。</p>
            <label className="field-label">每日久坐时间（小时）<input className="field-input" type="number" min="0" max="16" step="0.5" value={form.sedentaryHours} onChange={(event) => update("sedentaryHours", event.target.value)} placeholder="例如 8" /></label>
            <label className="field-label">吸烟情况<select className="field-input" value={form.smoking} onChange={(event) => update("smoking", event.target.value)}><option value="">请选择</option><option value="never">从未达到 100 支</option><option value="former">以前吸烟，现在不吸</option><option value="current">目前每天或偶尔吸烟</option></select></label>
            <label className="field-label sm:col-span-2">饮酒频率<select className="field-input" value={form.alcohol} onChange={(event) => update("alcohol", event.target.value)}><option value="">请选择</option><option value="never">从不饮酒或过去一年未饮酒</option><option value="occasional">每年 1—11 次</option><option value="monthly">每月 1—3 次</option><option value="weekly">每周 1—4 次</option><option value="near_daily">每天或几乎每天</option></select></label>
          </div>
          {error && <p role="alert" className="mt-5 rounded-xl bg-[#F8E9E3] px-4 py-3 text-sm text-[#934B32]">{error}</p>}
          <button type="submit" className="btn-primary mt-7 w-full">本地计算关联分数 <ArrowRight className="size-4" /></button>
        </form>

        <section className="card overflow-hidden">
          {result ? (
            <div className="p-6 sm:p-7">
              <p className="text-xs font-semibold tracking-[0.14em] text-[#77847B] uppercase">Local model result</p>
              <h2 className="mt-3 text-2xl font-semibold">{result.band}</h2>
              <div className="mt-6 flex items-end gap-3"><strong className="text-5xl font-semibold tracking-[-0.05em] text-[#315C57]">{(result.score * 100).toFixed(1)}%</strong><span className="pb-1 text-sm text-[#718078]">模型关联分数</span></div>
              <p className="mt-2 text-xs leading-5 text-[#5D6D64]">通俗地说：这个分数只用来和同批参考样本比位置，<strong>不代表你有 {(result.score * 100).toFixed(1)}% 的概率生病或睡眠不足</strong>。</p>
              <div className="relative mt-8 pb-7">
                <div className="flex h-3 overflow-hidden rounded-full bg-[#E6EAE3]"><div className="bg-[#A9BBA9]" style={{ width: "33.333%" }} /><div className="bg-[#D9C9A7]" style={{ width: "33.333%" }} /><div className="bg-[#D7A58B]" style={{ width: "33.333%" }} /></div>
                <div className="absolute top-[-5px] h-6 w-1 rounded-full bg-[#243C35]" style={{ left: `calc(${Math.min(99, Math.max(1, result.score * 100))}% - 2px)` }} aria-hidden="true" />
                <div className="mt-2 flex justify-between text-[10px] text-[#7C877F]"><span>样本内较低</span><span>中间</span><span>相对较高</span></div>
              </div>
              <div className="rounded-2xl bg-[#F0F2EB] p-4"><p className="text-[11px] text-[#78857C]">参考样本中短睡眠的人占比（群体参照）</p><p className="mt-1 text-lg font-semibold">{(result.referenceRate * 100).toFixed(1)}%</p></div>
              <details className="mt-4 rounded-2xl border border-[#E3E7E0] bg-[#FAFBF8] p-4">
                <summary className="cursor-pointer text-xs font-semibold text-[#315C57]">查看模型细节（AUC 数值与输入贡献，可选阅读）</summary>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#F0F2EB] p-3"><p className="text-[11px] text-[#78857C]">模型测试 ROC AUC</p><p className="mt-1 text-base font-semibold">{result.testRocAuc.toFixed(3)}（越接近 1 越强）</p></div>
                  <div className="rounded-2xl bg-[#F0F2EB] p-3"><p className="text-[11px] text-[#78857C]">计算方法</p><p className="mt-1 text-xs leading-5 font-medium">逻辑回归概率映射（sigmoid）</p></div>
                </div>
                <div className="mt-4">
                  <h3 className="text-xs font-semibold">影响本次分数的主要输入</h3>
                  <p className="mt-1 text-[11px] leading-5 text-[#879087]">只表示模型内部的线性贡献，不表示这些因素导致了短睡眠。</p>
                  <div className="mt-3 space-y-2.5">{result.contributions.slice(0, 4).map((item) => <div key={item.feature} className="grid grid-cols-[5.5rem_1fr_3.5rem] items-center gap-3 text-xs"><span className="text-[#607067]">{item.label}</span><div className="h-2 rounded-full bg-[#E8ECE5]"><div className={`h-full rounded-full ${item.value >= 0 ? "bg-[#C28A68]" : "bg-[#6F9182]"}`} style={{ width: `${Math.min(100, Math.abs(item.value) * 100)}%` }} /></div><span className={`text-right font-semibold ${item.value >= 0 ? "text-[#A46443]" : "text-[#527466]"}`}>{item.value >= 0 ? "+" : ""}{item.value.toFixed(2)}</span></div>)}</div>
                </div>
              </details>
              <div className="mt-6 rounded-2xl border border-[#E0D7CA] bg-[#F5F0E7] p-4"><p className="text-sm font-semibold text-[#5D5144]">下一步不需要“纠正分数”</p><p className="mt-1 text-xs leading-5 text-[#7B7164]">回到睡眠日记，选择一个可执行的小习惯。若长期入睡困难、频繁醒来、打鼾伴呼吸暂停或白天功能明显受影响，请咨询专业医务人员。</p></div>
              <Link to="/plan" className="btn-primary mt-5 w-full">去调整本周小行动 <ArrowRight className="size-4" /></Link>
            </div>
          ) : (
            <div className="flex min-h-[520px] flex-col items-center justify-center p-8 text-center">
              <div className="flex size-14 items-center justify-center rounded-full bg-[#E6ECE2] text-[#527367]"><Info className="size-6" /></div>
              <h2 className="mt-5 text-xl font-semibold">结果将在这里解释，而不只是一个数字</h2>
              <p className="mt-3 max-w-sm text-sm leading-7 text-[#738078]">提交后会显示相对区间、样本参照、主要输入贡献和局限。模型区分能力较弱，因此页面不会给出“正常 / 异常”标签。</p>
              <div className="mt-6 flex max-w-md gap-3 rounded-2xl bg-[#F4F0E8] p-4 text-left"><CircleAlert className="mt-0.5 size-5 shrink-0 text-[#A47050]" /><p className="text-xs leading-5 text-[#786D60]">美国人群数据不能直接代表中国大学生。若要用于真实干预，需要本地样本校准和前瞻性验证。</p></div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
