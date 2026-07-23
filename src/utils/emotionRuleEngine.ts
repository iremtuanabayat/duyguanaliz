import { EmotionKey, EmotionScores, ExpressionBlendshape } from '../types';
import { FEATURE_NAMES, loadTrainingSamples, TRAINABLE_EMOTIONS } from './trainableEmotionModel';

export const EMOTION_RULES_KEY = 'affectvision.rules.v1';

export interface FeatureRule {
  featureName: string;
  min: number;
  max: number;
  weight: number;
}

export interface EmotionRuleSet {
  version: 1;
  updatedAt: string;
  rules: Record<EmotionKey, FeatureRule[]>;
}

const scoreKeys: EmotionKey[] = [
  'mutluluk',
  'uzuntu',
  'ofke',
  'korku',
  'saskinlik',
  'tiksinme',
  'kaygi',
  'stres',
  'notr',
];

const emptyScores = (): EmotionScores => ({
  mutluluk: 0,
  uzuntu: 0,
  ofke: 0,
  korku: 0,
  saskinlik: 0,
  tiksinme: 0,
  kaygi: 0,
  stres: 0,
  notr: 0,
});

export const DEFAULT_RULE_SET: EmotionRuleSet = {
  version: 1,
  updatedAt: new Date(0).toISOString(),
  rules: {
    mutluluk: [
      { featureName: 'mouthSmileLeft', min: 0.35, max: 1, weight: 1 },
      { featureName: 'mouthSmileRight', min: 0.35, max: 1, weight: 1 },
      { featureName: 'cheekSquintLeft', min: 0.08, max: 1, weight: 0.45 },
      { featureName: 'cheekSquintRight', min: 0.08, max: 1, weight: 0.45 },
    ],
    uzuntu: [
      { featureName: 'mouthFrownLeft', min: 0.16, max: 1, weight: 0.9 },
      { featureName: 'mouthFrownRight', min: 0.16, max: 1, weight: 0.9 },
      { featureName: 'browInnerUp', min: 0.18, max: 1, weight: 0.75 },
      { featureName: 'mouthSmileLeft', min: 0, max: 0.2, weight: 0.35 },
    ],
    ofke: [
      { featureName: 'browDownLeft', min: 0.28, max: 1, weight: 1 },
      { featureName: 'browDownRight', min: 0.28, max: 1, weight: 1 },
      { featureName: 'eyeSquintLeft', min: 0.16, max: 1, weight: 0.6 },
      { featureName: 'eyeSquintRight', min: 0.16, max: 1, weight: 0.6 },
      { featureName: 'mouthPressLeft', min: 0.12, max: 1, weight: 0.45 },
    ],
    korku: [
      { featureName: 'eyeWideLeft', min: 0.28, max: 1, weight: 0.85 },
      { featureName: 'eyeWideRight', min: 0.28, max: 1, weight: 0.85 },
      { featureName: 'jawOpen', min: 0.18, max: 1, weight: 0.55 },
      { featureName: 'browInnerUp', min: 0.16, max: 1, weight: 0.5 },
    ],
    saskinlik: [
      { featureName: 'eyeWideLeft', min: 0.25, max: 1, weight: 0.9 },
      { featureName: 'eyeWideRight', min: 0.25, max: 1, weight: 0.9 },
      { featureName: 'jawOpen', min: 0.22, max: 1, weight: 0.85 },
      { featureName: 'mouthPucker', min: 0, max: 0.35, weight: 0.25 },
    ],
    tiksinme: [
      { featureName: 'noseSneerLeft', min: 0.16, max: 1, weight: 1 },
      { featureName: 'noseSneerRight', min: 0.16, max: 1, weight: 1 },
      { featureName: 'mouthUpperUpLeft', min: 0.1, max: 1, weight: 0.45 },
      { featureName: 'mouthUpperUpRight', min: 0.1, max: 1, weight: 0.45 },
    ],
    kaygi: [
      { featureName: 'mouthPressLeft', min: 0.12, max: 1, weight: 0.65 },
      { featureName: 'mouthPressRight', min: 0.12, max: 1, weight: 0.65 },
      { featureName: 'browInnerUp', min: 0.1, max: 1, weight: 0.5 },
      { featureName: 'eyeBlinkLeft', min: 0.08, max: 0.75, weight: 0.35 },
    ],
    stres: [
      { featureName: 'browDownLeft', min: 0.18, max: 1, weight: 0.7 },
      { featureName: 'browDownRight', min: 0.18, max: 1, weight: 0.7 },
      { featureName: 'mouthPressLeft', min: 0.14, max: 1, weight: 0.65 },
      { featureName: 'mouthPressRight', min: 0.14, max: 1, weight: 0.65 },
      { featureName: 'jawOpen', min: 0, max: 0.2, weight: 0.25 },
    ],
    notr: [
      { featureName: 'mouthSmileLeft', min: 0, max: 0.18, weight: 0.55 },
      { featureName: 'mouthSmileRight', min: 0, max: 0.18, weight: 0.55 },
      { featureName: 'browDownLeft', min: 0, max: 0.18, weight: 0.5 },
      { featureName: 'browDownRight', min: 0, max: 0.18, weight: 0.5 },
      { featureName: 'jawOpen', min: 0, max: 0.18, weight: 0.35 },
    ],
  },
};

let cachedRules: EmotionRuleSet | null | undefined;

export function loadRuleSet(): EmotionRuleSet {
  if (typeof localStorage === 'undefined') return DEFAULT_RULE_SET;
  if (cachedRules !== undefined) return cachedRules ?? DEFAULT_RULE_SET;

  try {
    const parsed = JSON.parse(localStorage.getItem(EMOTION_RULES_KEY) ?? 'null') as EmotionRuleSet | null;
    cachedRules = parsed ?? DEFAULT_RULE_SET;
  } catch {
    cachedRules = DEFAULT_RULE_SET;
  }

  return cachedRules;
}

export function saveRuleSet(ruleSet: EmotionRuleSet) {
  const next = { ...ruleSet, updatedAt: new Date().toISOString() };
  localStorage.setItem(EMOTION_RULES_KEY, JSON.stringify(next));
  cachedRules = next;
  window.dispatchEvent(new Event('affectvision-rules-updated'));
}

export function resetRuleSet() {
  saveRuleSet({
    ...DEFAULT_RULE_SET,
    rules: JSON.parse(JSON.stringify(DEFAULT_RULE_SET.rules)) as Record<EmotionKey, FeatureRule[]>,
  });
}

if (typeof window !== 'undefined') {
  window.addEventListener('affectvision-rules-updated', () => {
    cachedRules = undefined;
  });
}

function featureMap(blendshapes: ExpressionBlendshape[]) {
  return new Map(blendshapes.map((item) => [item.categoryName, item.score]));
}

function ruleSatisfaction(value: number, rule: FeatureRule) {
  if (value >= rule.min && value <= rule.max) return 1;
  const span = Math.max(0.08, rule.max - rule.min);
  if (value < rule.min) return Math.max(0, 1 - (rule.min - value) / span);
  return Math.max(0, 1 - (value - rule.max) / span);
}

export function predictWithRuleSet(blendshapes: ExpressionBlendshape[]) {
  const ruleSet = loadRuleSet();
  const values = featureMap(blendshapes);
  const raw = emptyScores();

  scoreKeys.forEach((emotion) => {
    const rules = ruleSet.rules[emotion] ?? [];
    const totalWeight = rules.reduce((sum, rule) => sum + rule.weight, 0);
    if (totalWeight <= 0) return;

    const score = rules.reduce((sum, rule) => {
      const value = values.get(rule.featureName) ?? 0;
      return sum + ruleSatisfaction(value, rule) * rule.weight;
    }, 0);

    raw[emotion] = score / totalWeight;
  });

  const total = Object.values(raw).reduce((sum, value) => sum + value, 0);
  if (total <= 0) return null;

  const scores = emptyScores();
  scoreKeys.forEach((emotion) => {
    scores[emotion] = Math.round((raw[emotion] / total) * 100);
  });

  const sorted = scoreKeys.map((label) => ({ label, score: scores[label] })).sort((a, b) => b.score - a.score);
  const confidence = Math.round(Math.max(35, Math.min(88, 40 + (sorted[0].score - (sorted[1]?.score ?? 0)) * 1.7)));

  return {
    scores,
    confidence,
    label: sorted[0].label,
    ruleSet,
  };
}

function quantile(values: number[], q: number) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * q)));
  return sorted[index];
}

export function calibrateRulesFromTrainingSamples(baseRuleSet = loadRuleSet()): EmotionRuleSet | null {
  const samples = loadTrainingSamples();
  if (samples.length < 3) return null;

  const nextRules = JSON.parse(JSON.stringify(baseRuleSet.rules)) as Record<EmotionKey, FeatureRule[]>;

  TRAINABLE_EMOTIONS.forEach((label) => {
    const labelSamples = samples.filter((sample) => sample.label === label);
    if (labelSamples.length < 2 || !nextRules[label]) return;

    nextRules[label] = nextRules[label].map((rule) => {
      const featureIndex = FEATURE_NAMES.findIndex((name) => name === rule.featureName);
      if (featureIndex < 0) return rule;

      const values = labelSamples.map((sample) => sample.features[featureIndex]).filter((value) => Number.isFinite(value));
      if (values.length < 2) return rule;

      const low = quantile(values, 0.1);
      const high = quantile(values, 0.9);
      const pad = Math.max(0.04, (high - low) * 0.25);

      return {
        ...rule,
        min: Math.max(0, Number((low - pad).toFixed(3))),
        max: Math.min(1, Number((high + pad).toFixed(3))),
      };
    });
  });

  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    rules: nextRules,
  };
}
