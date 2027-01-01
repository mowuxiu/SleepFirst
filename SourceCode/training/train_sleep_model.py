from __future__ import annotations

import hashlib
import json
import urllib.request
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    ConfusionMatrixDisplay,
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
PROCESSED = ROOT / "data" / "processed"
ASSETS = ROOT / "docs" / "assets"
SRC_DATA = ROOT / "src" / "data"
for directory in (RAW, PROCESSED, ASSETS, SRC_DATA):
    directory.mkdir(parents=True, exist_ok=True)

BASE_URL = "https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2017/DataFiles"
MODULES = {
    "P_DEMO": ["SEQN", "RIAGENDR", "RIDAGEYR", "RIDRETH3", "DMDEDUC2", "WTMECPRP"],
    "P_SLQ": ["SEQN", "SLD012", "SLD013", "SLQ120"],
    "P_BMX": ["SEQN", "BMXBMI"],
    "P_PAQ": ["SEQN", "PAQ650", "PAQ655", "PAD660", "PAQ665", "PAQ670", "PAD675", "PAD680"],
    "P_SMQ": ["SEQN", "SMQ020", "SMQ040"],
    "P_ALQ": ["SEQN", "ALQ111", "ALQ121"],
}
NUMERIC = ["RIDAGEYR", "BMXBMI", "sedentary_min", "activity_met_min"]
CATEGORICAL = ["RIAGENDR", "DMDEDUC2", "smoking_status", "alcohol_group"]
FEATURES = NUMERIC + CATEGORICAL
SENTINELS = {7, 9, 77, 99, 777, 999, 7777, 9999, 77777, 99999}


def download_sources() -> list[dict]:
    manifest = []
    for module in MODULES:
        filename = f"{module}.XPT"
        url = f"{BASE_URL}/{filename}"
        destination = RAW / filename
        if not destination.exists():
            print(f"Downloading {url}")
            urllib.request.urlretrieve(url, destination)
        content = destination.read_bytes()
        manifest.append({
            "module": module,
            "data_url": url,
            "documentation_url": f"{BASE_URL}/{module}.htm",
            "local_path": str(destination.relative_to(ROOT)),
            "bytes": len(content),
            "sha256": hashlib.sha256(content).hexdigest(),
            "source": "CDC/NCHS National Health and Nutrition Examination Survey (NHANES), 2017-March 2020 pre-pandemic",
        })
    (PROCESSED / "source_manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return manifest


def clean_sentinels(frame: pd.DataFrame) -> pd.DataFrame:
    result = frame.copy()
    for column in result.columns:
        if column != "SEQN" and pd.api.types.is_numeric_dtype(result[column]):
            result[column] = result[column].mask(result[column].isin(SENTINELS))
    return result


def derive_activity(row: pd.Series) -> float:
    total = 0.0
    specifications = [
        ("PAQ650", "PAQ655", "PAD660", 2.0),
        ("PAQ665", "PAQ670", "PAD675", 1.0),
    ]
    for flag, days, minutes, multiplier in specifications:
        if row[flag] == 2:
            value = 0.0
        elif row[flag] == 1 and pd.notna(row[days]) and pd.notna(row[minutes]):
            if 1 <= row[days] <= 7 and 0 < row[minutes] < 1440:
                value = float(row[days]) * float(row[minutes]) * multiplier
            else:
                return np.nan
        else:
            return np.nan
        total += value
    return total


def derive_smoking(row: pd.Series) -> str | float:
    if row["SMQ020"] == 2:
        return "never"
    if row["SMQ020"] == 1 and row["SMQ040"] in (1, 2):
        return "current"
    if row["SMQ020"] == 1 and row["SMQ040"] == 3:
        return "former"
    return np.nan


def derive_alcohol(row: pd.Series) -> str | float:
    code = row["ALQ121"]
    if row["ALQ111"] == 2 or code == 0 or (pd.notna(code) and abs(code) < 1e-10):
        return "never"
    if code in (8, 9, 10):
        return "occasional"
    if code in (6, 7):
        return "monthly"
    if code in (3, 4, 5):
        return "weekly"
    if code in (1, 2):
        return "near_daily"
    return np.nan


def weighted_mean(values: pd.Series, weights: pd.Series) -> float:
    valid = values.notna() & weights.notna() & (weights > 0)
    return float(np.average(values[valid], weights=weights[valid]))


def weighted_quantile(values: np.ndarray, quantiles: list[float], weights: np.ndarray) -> list[float]:
    order = np.argsort(values)
    sorted_values = np.asarray(values)[order]
    sorted_weights = np.asarray(weights)[order]
    cumulative = np.cumsum(sorted_weights) - 0.5 * sorted_weights
    cumulative /= np.sum(sorted_weights)
    return np.interp(quantiles, cumulative, sorted_values).tolist()


def make_pipeline() -> Pipeline:
    preprocessor = ColumnTransformer([
        ("num", StandardScaler(), NUMERIC),
        ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), CATEGORICAL),
    ])
    return Pipeline([
        ("preprocessor", preprocessor),
        ("classifier", LogisticRegression(alpha=1.0, max_iter=2000, random_state=42)),
    ])


def metrics_at_threshold(y_true: pd.Series, probabilities: np.ndarray, threshold: float = 0.5) -> dict:
    predicted = (probabilities >= threshold).astype(int)
    matrix = confusion_matrix(y_true, predicted, labels=[0, 1])
    tn, fp, fn, tp = matrix.ravel()
    return {
        "roc_auc": float(roc_auc_score(y_true, probabilities)),
        "pr_auc": float(average_precision_score(y_true, probabilities)),
        "accuracy": float(accuracy_score(y_true, predicted)),
        "sensitivity_recall": float(recall_score(y_true, predicted)),
        "specificity": float(tn / (tn + fp)) if tn + fp else None,
        "brier_score": float(brier_score_loss(y_true, probabilities)),
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
    }


def configure_chinese_font() -> None:
    plt.rcParams["font.sans-serif"] = ["Microsoft YaHei", "SimHei", "DejaVu Sans"]
    plt.rcParams["axes.unicode_minus"] = False


def main() -> None:
    configure_chinese_font()
    manifest = download_sources()
    frames = {}
    quality: dict = {"modules": {}, "merge": {}, "exclusions": [], "feature_missing_before_complete_case": {}}
    for module, columns in MODULES.items():
        frame = pd.read_sas(RAW / f"{module}.XPT", format="xport", encoding=None)[columns]
        duplicate_count = int(frame["SEQN"].duplicated().sum())
        if duplicate_count:
            raise ValueError(f"{module}: SEQN is not unique")
        frames[module] = clean_sentinels(frame)
        quality["modules"][module] = {
            "rows": int(len(frame)),
            "unique_seqn": int(frame["SEQN"].nunique()),
            "duplicate_seqn": duplicate_count,
            "columns_read": columns,
        }

    data = frames["P_DEMO"].copy()
    for module in ("P_SLQ", "P_BMX", "P_PAQ", "P_SMQ", "P_ALQ"):
        before = len(data)
        data = data.merge(frames[module], on="SEQN", how="left", validate="one_to_one")
        if len(data) != before:
            raise ValueError(f"Join amplified rows at {module}")
        quality["merge"][module] = {"rows_after_left_join": int(len(data)), "cardinality": "one_to_one"}

    data = data[(data["RIDAGEYR"] >= 20) & data["SLD012"].between(2, 14) & (data["WTMECPRP"] > 0)].copy()
    quality["exclusions"].append({
        "rule": "保留20岁及以上、工作日睡眠时长为2–14小时编码且MEC权重大于0的受访者",
        "rows_remaining": int(len(data)),
    })
    data["activity_met_min"] = data.apply(derive_activity, axis=1)
    data["smoking_status"] = data.apply(derive_smoking, axis=1)
    data["alcohol_group"] = data.apply(derive_alcohol, axis=1)
    data["RIAGENDR"] = data["RIAGENDR"].map({1: "male", 2: "female"})
    data["DMDEDUC2"] = data["DMDEDUC2"].map({value: f"ed{value}" for value in range(1, 6)})
    data["sedentary_min"] = data["PAD680"].where(data["PAD680"].between(0, 1380))
    data["BMXBMI"] = data["BMXBMI"].where(data["BMXBMI"].between(10, 80))
    data["short_sleep"] = (data["SLD012"] < 7).astype(int)
    data["weekly_sleep_avg"] = (5 * data["SLD012"] + 2 * data["SLD013"]) / 7
    data.loc[~data["SLD013"].between(2, 14), "weekly_sleep_avg"] = np.nan

    quality["feature_missing_before_complete_case"] = {
        feature: int(data[feature].isna().sum()) for feature in FEATURES
    }
    analytic = data.dropna(subset=FEATURES + ["short_sleep", "WTMECPRP"]).copy()
    analytic = analytic[analytic["WTMECPRP"] > 0].copy()
    if analytic.empty or analytic["short_sleep"].nunique() != 2:
        raise ValueError("Analytic sample is empty or single-class")
    quality["exclusions"].append({
        "rule": "完整案例：八个模型输入与MEC权重均有效",
        "rows_remaining": int(len(analytic)),
    })
    quality["analytic_sample"] = {
        "rows": int(len(analytic)),
        "unique_seqn": int(analytic["SEQN"].nunique()),
        "short_sleep_count": int(analytic["short_sleep"].sum()),
        "adequate_sleep_count": int((1 - analytic["short_sleep"]).sum()),
    }
    quality["known_limitations"] = [
        "睡眠时长来自自报的主要睡眠时段，不一定包含小睡；2表示少于3小时，14表示14小时及以上。",
        "完整案例分析可能产生选择偏差；模型不是医学诊断，也不证明因果关系。",
        "数据来自美国人群，直接用于中国学生时只作关联参考，需后续本地数据校准。",
        "运动特征只计算休闲运动，不包括工作、交通活动；久坐与饮酒也为自报。",
        "描述性比例使用WTMECPRP权重；训练测试指标同时报告未加权个体预测表现。",
    ]

    export_columns = ["SEQN", "SLD012", "SLD013", "weekly_sleep_avg", "short_sleep", "WTMECPRP", "RIDRETH3"] + FEATURES
    analytic[export_columns].to_csv(PROCESSED / "nhanes_sleep_model.csv", index=False, encoding="utf-8-sig")
    (PROCESSED / "data_quality.json").write_text(
        json.dumps(quality, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    x = analytic[FEATURES]
    y = analytic["short_sleep"]
    weights = analytic["WTMECPRP"]
    indices = np.arange(len(analytic))
    train_idx, test_idx = train_test_split(
        indices, test_size=0.2, random_state=42, stratify=y.to_numpy()
    )
    x_train, x_test = x.iloc[train_idx], x.iloc[test_idx]
    y_train, y_test = y.iloc[train_idx], y.iloc[test_idx]
    w_train, w_test = weights.iloc[train_idx], weights.iloc[test_idx]

    evaluation_model = make_pipeline()
    evaluation_model.fit(x_train, y_train, classifier__sample_weight=w_train)
    test_probabilities = evaluation_model.predict_proba(x_test)[:, 1]
    test_metrics = metrics_at_threshold(y_test, test_probabilities)
    test_metrics_weighted = {
        "roc_auc": float(roc_auc_score(y_test, test_probabilities, sample_weight=w_test)),
        "pr_auc": float(average_precision_score(y_test, test_probabilities, sample_weight=w_test)),
        "brier_score": float(brier_score_loss(y_test, test_probabilities, sample_weight=w_test)),
    }

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    cv_scores = []
    for fold_train, fold_valid in cv.split(x, y):
        fold_model = clone(evaluation_model)
        fold_model.fit(x.iloc[fold_train], y.iloc[fold_train], classifier__sample_weight=weights.iloc[fold_train])
        fold_probabilities = fold_model.predict_proba(x.iloc[fold_valid])[:, 1]
        cv_scores.append(float(roc_auc_score(y.iloc[fold_valid], fold_probabilities)))

    final_model = make_pipeline()
    final_model.fit(x, y, classifier__sample_weight=weights)
    full_probabilities = final_model.predict_proba(x)[:, 1]
    risk_bands = weighted_quantile(full_probabilities, [1 / 3, 2 / 3], weights.to_numpy())

    group_audit = {}
    audit_frame = analytic[["RIDRETH3", "RIDAGEYR", "RIAGENDR"]].copy()
    audit_frame["age_group"] = pd.cut(audit_frame["RIDAGEYR"], [19, 34, 49, 64, 80], labels=["20-34", "35-49", "50-64", "65+"])
    for group_name, group_values in {
        "sex": audit_frame["RIAGENDR"],
        "age_group": audit_frame["age_group"],
        "race_ethnicity": audit_frame["RIDRETH3"],
    }.items():
        entries = []
        for label in group_values.dropna().unique():
            mask = (group_values == label).to_numpy()
            if mask.sum() < 50 or y.to_numpy()[mask].sum() < 10 or (1 - y.to_numpy()[mask]).sum() < 10:
                continue
            entries.append({
                "group": str(label),
                "n": int(mask.sum()),
                "short_sleep_rate": float(y.to_numpy()[mask].mean()),
                "roc_auc_in_sample_diagnostic": float(roc_auc_score(y.to_numpy()[mask], full_probabilities[mask])),
            })
        group_audit[group_name] = sorted(entries, key=lambda item: item["group"])

    metrics = {
        "project": "眠时 SleepFirst",
        "model_version": "nhanes-logreg-v1",
        "trained_at_date": "2026-12-17",
        "data_period": "NHANES 2017-March 2020 pre-pandemic",
        "target": "工作日主要睡眠时段自报时长少于7小时（SLD012<7）",
        "features": FEATURES,
        "numeric_features": NUMERIC,
        "categorical_features": CATEGORICAL,
        "sample": {
            "source_sleep_questionnaire_rows": quality["modules"]["P_SLQ"]["rows"],
            "analytic_rows": int(len(analytic)),
            "train_rows": int(len(train_idx)),
            "test_rows": int(len(test_idx)),
            "short_sleep_count": int(y.sum()),
            "short_sleep_rate_unweighted": float(y.mean()),
            "short_sleep_rate_weighted": float(np.average(y, weights=weights)),
            "weekday_sleep_mean_weighted": weighted_mean(analytic["SLD012"], weights),
            "weekend_sleep_mean_weighted": weighted_mean(analytic["SLD013"], weights),
            "weekly_sleep_mean_weighted": weighted_mean(analytic["weekly_sleep_avg"], weights),
        },
        "validation": {
            "split": "80%/20% stratified random split, random_state=42",
            "test_unweighted": test_metrics,
            "test_survey_weighted": test_metrics_weighted,
            "five_fold_cv_roc_auc_scores": cv_scores,
            "five_fold_cv_roc_auc_mean": float(np.mean(cv_scores)),
            "five_fold_cv_roc_auc_std": float(np.std(cv_scores, ddof=1)),
        },
        "risk_bands": {
            "method": "全分析样本内模型分数的加权三分位数，仅用于相对比较",
            "lower_threshold": risk_bands[0],
            "upper_threshold": risk_bands[1],
        },
        "group_audit_in_sample_diagnostic": group_audit,
        "limitations": quality["known_limitations"],
        "source_manifest": manifest,
    }
    (PROCESSED / "model_metrics.json").write_text(
        json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    preprocessor = final_model.named_steps["preprocessor"]
    classifier = final_model.named_steps["classifier"]
    scaler = preprocessor.named_transformers_["num"]
    encoder = preprocessor.named_transformers_["cat"]
    feature_names = NUMERIC + [f"{feature}={category}" for feature, categories in zip(CATEGORICAL, encoder.categories_) for category in categories]
    model_export = {
        "modelVersion": "nhanes-logreg-v1",
        "target": "short_sleep_under_7h_weekday",
        "numericFeatures": NUMERIC,
        "categoricalFeatures": CATEGORICAL,
        "numericMeans": scaler.mean_.tolist(),
        "numericScales": scaler.scale_.tolist(),
        "categories": [categories.tolist() for categories in encoder.categories_],
        "featureNames": feature_names,
        "coefficients": classifier.coef_[0].tolist(),
        "intercept": float(classifier.intercept_[0]),
        "lowerRiskThreshold": risk_bands[0],
        "upperRiskThreshold": risk_bands[1],
        "referenceShortSleepRate": float(np.average(y, weights=weights)),
        "analyticRows": int(len(analytic)),
        "testRocAuc": test_metrics["roc_auc"],
        "dataPeriod": "NHANES 2017-March 2020 pre-pandemic",
    }
    ts_content = (
        "// 由 training/train_sleep_model.py 自动生成；请勿手工修改参数。\n"
        "export const SHORT_SLEEP_MODEL = "
        + json.dumps(model_export, ensure_ascii=False, indent=2)
        + " as const;\n"
    )
    (SRC_DATA / "short-sleep-model.ts").write_text(ts_content, encoding="utf-8")
    (PROCESSED / "short_sleep_model.json").write_text(
        json.dumps(model_export, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    fpr, tpr, _ = roc_curve(y_test, test_probabilities)
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.5))
    axes[0].plot(fpr, tpr, color="#315C57", linewidth=2.2, label=f"逻辑回归 AUC={test_metrics['roc_auc']:.3f}")
    axes[0].plot([0, 1], [0, 1], linestyle="--", color="#9AA6A1", linewidth=1)
    axes[0].set(xlabel="假阳性率", ylabel="真正率", title="留出测试集 ROC 曲线")
    axes[0].legend(loc="lower right")
    axes[0].grid(alpha=0.18)
    ConfusionMatrixDisplay(test_metrics["confusion_matrix"] and np.array([
        [test_metrics["confusion_matrix"]["tn"], test_metrics["confusion_matrix"]["fp"]],
        [test_metrics["confusion_matrix"]["fn"], test_metrics["confusion_matrix"]["tp"]],
    ])).plot(ax=axes[1], cmap="GnBu", colorbar=False, values_format="d")
    axes[1].set_title("阈值 0.5 的混淆矩阵（未加权）")
    fig.suptitle("短睡眠关联风险模型评估", fontsize=15, fontweight="bold")
    fig.tight_layout()
    fig.savefig(ASSETS / "model_evaluation.png", dpi=180, bbox_inches="tight")
    plt.close(fig)

    fig, axes = plt.subplots(1, 2, figsize=(11, 4.5))
    axes[0].hist(analytic["SLD012"], bins=np.arange(1.75, 14.76, 0.5), color="#6F8F87", edgecolor="white")
    axes[0].axvline(7, color="#C2794D", linestyle="--", linewidth=1.8, label="7小时界限")
    axes[0].set(xlabel="工作日睡眠时长（小时）", ylabel="受访者数", title="分析样本睡眠时长分布")
    axes[0].legend()
    age_order = ["20-34", "35-49", "50-64", "65+"]
    age_groups = pd.cut(analytic["RIDAGEYR"], [19, 34, 49, 64, 80], labels=age_order)
    rates = []
    for label in age_order:
        mask = age_groups == label
        rates.append(float(np.average(analytic.loc[mask, "short_sleep"], weights=analytic.loc[mask, "WTMECPRP"])) * 100)
    axes[1].bar(age_order, rates, color="#315C57")
    axes[1].set(xlabel="年龄组", ylabel="加权短睡眠比例（%）", title="不同年龄组的短睡眠比例")
    axes[1].set_ylim(0, max(rates) + 12)
    for index, rate in enumerate(rates):
        axes[1].text(index, rate + 1, f"{rate:.1f}%", ha="center", fontsize=10)
    axes[1].grid(axis="y", alpha=0.18)
    fig.suptitle("NHANES 成人分析样本概览", fontsize=15, fontweight="bold")
    fig.tight_layout()
    fig.savefig(ASSETS / "dataset_overview.png", dpi=180, bbox_inches="tight")
    plt.close(fig)

    print(json.dumps({
        "analytic_rows": len(analytic),
        "train_rows": len(train_idx),
        "test_rows": len(test_idx),
        "short_sleep_rate_weighted": metrics["sample"]["short_sleep_rate_weighted"],
        "test_roc_auc": test_metrics["roc_auc"],
        "cv_roc_auc_mean": metrics["validation"]["five_fold_cv_roc_auc_mean"],
        "risk_bands": risk_bands,
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
