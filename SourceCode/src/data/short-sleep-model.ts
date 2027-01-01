// 由 training/train_sleep_model.py 自动生成；请勿手工修改参数。
export const SHORT_SLEEP_MODEL = {
  "modelVersion": "nhanes-logreg-v1",
  "target": "short_sleep_under_7h_weekday",
  "numericFeatures": [
    "RIDAGEYR",
    "BMXBMI",
    "sedentary_min",
    "activity_met_min"
  ],
  "categoricalFeatures": [
    "RIAGENDR",
    "DMDEDUC2",
    "smoking_status",
    "alcohol_group"
  ],
  "numericMeans": [
    51.12655367231638,
    30.07611299435028,
    338.4865536723164,
    177.8393220338983
  ],
  "numericScales": [
    17.3316283164689,
    7.302144645007438,
    203.45681614014688,
    345.0023750865486
  ],
  "categories": [
    [
      "female",
      "male"
    ],
    [
      "ed1",
      "ed2",
      "ed3",
      "ed4",
      "ed5"
    ],
    [
      "current",
      "former",
      "never"
    ],
    [
      "monthly",
      "near_daily",
      "never",
      "occasional",
      "weekly"
    ]
  ],
  "featureNames": [
    "RIDAGEYR",
    "BMXBMI",
    "sedentary_min",
    "activity_met_min",
    "RIAGENDR=female",
    "RIAGENDR=male",
    "DMDEDUC2=ed1",
    "DMDEDUC2=ed2",
    "DMDEDUC2=ed3",
    "DMDEDUC2=ed4",
    "DMDEDUC2=ed5",
    "smoking_status=current",
    "smoking_status=former",
    "smoking_status=never",
    "alcohol_group=monthly",
    "alcohol_group=near_daily",
    "alcohol_group=never",
    "alcohol_group=occasional",
    "alcohol_group=weekly"
  ],
  "coefficients": [
    -0.08120908712988,
    0.12721867036367276,
    -0.054744628050326725,
    -0.03529441561987231,
    -0.3858282841488136,
    0.1104561949936288,
    0.05644520182121897,
    -0.003091244258707392,
    -0.03389118254256746,
    0.06070478116516093,
    -0.3555396453402891,
    0.11511774341280448,
    -0.19373397693048294,
    -0.19675585563750522,
    -0.07103397212322572,
    -0.17138336984384944,
    0.05338987080479922,
    0.011114994217728897,
    -0.09745961221063666
  ],
  "intercept": -0.27537248907076267,
  "lowerRiskThreshold": 0.29246537946755585,
  "upperRiskThreshold": 0.37782934781566796,
  "referenceShortSleepRate": 0.33780222240262786,
  "analyticRows": 4425,
  "testRocAuc": 0.5779230769230769,
  "dataPeriod": "NHANES 2017-March 2020 pre-pandemic"
} as const;
