import { SHORT_SLEEP_MODEL } from "@/data/short-sleep-model";

export interface RiskInput {
  age: number;
  bmi: number;
  sedentaryMinutes: number;
  activityMetMinutes: number;
  sex: string;
  education: string;
  smoking: string;
  alcohol: string;
}

export interface ModelContribution {
  feature: string;
  label: string;
  value: number;
}

const labels: Record<string, string> = {
  RIDAGEYR: "年龄",
  BMXBMI: "BMI",
  sedentary_min: "每日久坐",
  activity_met_min: "休闲运动",
  RIAGENDR: "性别",
  DMDEDUC2: "教育程度",
  smoking_status: "吸烟情况",
  alcohol_group: "饮酒频率",
};

export function assessShortSleep(input: RiskInput) {
  const numericValues = [input.age, input.bmi, input.sedentaryMinutes, input.activityMetMinutes];
  const categoricalValues = [input.sex, input.education, input.smoking, input.alcohol];
  const vector: number[] = [];
  const contributions: ModelContribution[] = [];

  SHORT_SLEEP_MODEL.numericFeatures.forEach((feature, index) => {
    const standardized = (numericValues[index] - SHORT_SLEEP_MODEL.numericMeans[index]) / SHORT_SLEEP_MODEL.numericScales[index];
    vector.push(standardized);
    contributions.push({
      feature,
      label: labels[feature] ?? feature,
      value: standardized * SHORT_SLEEP_MODEL.coefficients[vector.length - 1],
    });
  });

  SHORT_SLEEP_MODEL.categoricalFeatures.forEach((feature, featureIndex) => {
    let aggregate = 0;
    SHORT_SLEEP_MODEL.categories[featureIndex].forEach((category) => {
      const selected = categoricalValues[featureIndex] === category ? 1 : 0;
      vector.push(selected);
      aggregate += selected * SHORT_SLEEP_MODEL.coefficients[vector.length - 1];
    });
    contributions.push({ feature, label: labels[feature] ?? feature, value: aggregate });
  });

  const logit = SHORT_SLEEP_MODEL.intercept + vector.reduce(
    (sum, value, index) => sum + value * SHORT_SLEEP_MODEL.coefficients[index],
    0,
  );
  const score = 1 / (1 + Math.exp(-logit));
  const band = score < SHORT_SLEEP_MODEL.lowerRiskThreshold
    ? "样本内相对较低区间"
    : score < SHORT_SLEEP_MODEL.upperRiskThreshold
      ? "样本内中间区间"
      : "样本内相对较高区间";

  return {
    score,
    band,
    contributions: contributions.sort((a, b) => Math.abs(b.value) - Math.abs(a.value)),
    referenceRate: SHORT_SLEEP_MODEL.referenceShortSleepRate,
    analyticRows: SHORT_SLEEP_MODEL.analyticRows,
    testRocAuc: SHORT_SLEEP_MODEL.testRocAuc,
  };
}
