import { EmotionKey, EmotionScores, ExpressionBlendshape } from '../types';

export const TRAINING_SAMPLES_KEY = 'affectvision.training.samples.v1';
export const TRAINED_MODEL_KEY = 'affectvision.training.model.v1';

export const TRAINABLE_EMOTIONS: EmotionKey[] = [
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

export const FEATURE_NAMES = [
  'browDownLeft',
  'browDownRight',
  'browInnerUp',
  'browOuterUpLeft',
  'browOuterUpRight',
  'cheekSquintLeft',
  'cheekSquintRight',
  'eyeBlinkLeft',
  'eyeBlinkRight',
  'eyeLookDownLeft',
  'eyeLookDownRight',
  'eyeLookInLeft',
  'eyeLookInRight',
  'eyeLookOutLeft',
  'eyeLookOutRight',
  'eyeLookUpLeft',
  'eyeLookUpRight',
  'eyeSquintLeft',
  'eyeSquintRight',
  'eyeWideLeft',
  'eyeWideRight',
  'jawOpen',
  'jawForward',
  'mouthClose',
  'mouthFrownLeft',
  'mouthFrownRight',
  'mouthPressLeft',
  'mouthPressRight',
  'mouthPucker',
  'mouthSmileLeft',
  'mouthSmileRight',
  'mouthStretchLeft',
  'mouthStretchRight',
  'mouthUpperUpLeft',
  'mouthUpperUpRight',
  'noseSneerLeft',
  'noseSneerRight',
] as const;

export interface TrainingSample {
  id: string;
  label: EmotionKey;
  sourceName: string;
  createdAt: string;
  features: number[];
}

export interface TrainedEmotionModel {
  version: 1;
  createdAt: string;
  featureNames: string[];
  centroids: Partial<Record<EmotionKey, number[]>>;
  counts: Partial<Record<EmotionKey, number>>;
  totalSamples: number;
}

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

export function featureVectorFromBlendshapes(blendshapes: ExpressionBlendshape[]): number[] {
  const values = new Map(blendshapes.map((item) => [item.categoryName, item.score]));
  return FEATURE_NAMES.map((name) => values.get(name) ?? 0);
}

export function loadTrainingSamples(): TrainingSample[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(TRAINING_SAMPLES_KEY) ?? '[]') as TrainingSample[];
  } catch {
    return [];
  }
}

export function saveTrainingSamples(samples: TrainingSample[]) {
  localStorage.setItem(TRAINING_SAMPLES_KEY, JSON.stringify(samples));
}

export function trainCentroidModel(samples: TrainingSample[]): TrainedEmotionModel | null {
  const usable = samples.filter((sample) => sample.features.length === FEATURE_NAMES.length);
  if (usable.length < 2) return null;

  const sums: Partial<Record<EmotionKey, number[]>> = {};
  const counts: Partial<Record<EmotionKey, number>> = {};

  usable.forEach((sample) => {
    counts[sample.label] = (counts[sample.label] ?? 0) + 1;
    sums[sample.label] ??= new Array(FEATURE_NAMES.length).fill(0);
    sample.features.forEach((value, index) => {
      sums[sample.label]![index] += value;
    });
  });

  const centroids: Partial<Record<EmotionKey, number[]>> = {};
  TRAINABLE_EMOTIONS.forEach((label) => {
    const count = counts[label] ?? 0;
    if (count > 0 && sums[label]) {
      centroids[label] = sums[label]!.map((value) => value / count);
    }
  });

  return {
    version: 1,
    createdAt: new Date().toISOString(),
    featureNames: [...FEATURE_NAMES],
    centroids,
    counts,
    totalSamples: usable.length,
  };
}

export function saveTrainedModel(model: TrainedEmotionModel) {
  localStorage.setItem(TRAINED_MODEL_KEY, JSON.stringify(model));
  window.dispatchEvent(new Event('affectvision-model-updated'));
}

let cachedModel: TrainedEmotionModel | null | undefined;

export function loadTrainedModel(): TrainedEmotionModel | null {
  if (typeof localStorage === 'undefined') return null;
  if (cachedModel !== undefined) return cachedModel;

  try {
    cachedModel = JSON.parse(localStorage.getItem(TRAINED_MODEL_KEY) ?? 'null') as TrainedEmotionModel | null;
    return cachedModel;
  } catch {
    cachedModel = null;
    return null;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('affectvision-model-updated', () => {
    cachedModel = undefined;
  });
}

function euclideanDistance(a: number[], b: number[]) {
  return Math.sqrt(a.reduce((sum, value, index) => sum + (value - b[index]) ** 2, 0));
}

export function predictWithTrainedModel(blendshapes: ExpressionBlendshape[]) {
  const model = loadTrainedModel();
  if (!model || model.totalSamples < 2) return null;

  const featureVector = featureVectorFromBlendshapes(blendshapes);
  const distances = TRAINABLE_EMOTIONS.flatMap((label) => {
    const centroid = model.centroids[label];
    return centroid ? [{ label, distance: euclideanDistance(featureVector, centroid) }] : [];
  });

  if (distances.length < 2) return null;

  const similarities = distances.map((item) => ({
    label: item.label,
    value: 1 / Math.max(0.001, item.distance),
  }));
  const total = similarities.reduce((sum, item) => sum + item.value, 0);
  const scores = emptyScores();

  similarities.forEach((item) => {
    scores[item.label] = Math.round((item.value / total) * 100);
  });

  const sorted = similarities
    .map((item) => ({ label: item.label, probability: item.value / total }))
    .sort((a, b) => b.probability - a.probability);

  const gap = sorted[0].probability - (sorted[1]?.probability ?? 0);
  const sampleFactor = Math.min(1, model.totalSamples / 80);
  const confidence = Math.round(Math.max(35, Math.min(92, 45 + gap * 95 + sampleFactor * 18)));

  return {
    scores,
    confidence,
    label: sorted[0].label,
    totalSamples: model.totalSamples,
  };
}

export function estimateValidation(samples: TrainingSample[], model: TrainedEmotionModel | null) {
  if (!model || samples.length < 2) return null;

  let correct = 0;
  const byLabel: Partial<Record<EmotionKey, { correct: number; total: number }>> = {};

  samples.forEach((sample) => {
    const distances = TRAINABLE_EMOTIONS.flatMap((label) => {
      const centroid = model.centroids[label];
      return centroid ? [{ label, distance: euclideanDistance(sample.features, centroid) }] : [];
    });
    const prediction = distances.sort((a, b) => a.distance - b.distance)[0]?.label;
    byLabel[sample.label] ??= { correct: 0, total: 0 };
    byLabel[sample.label]!.total += 1;
    if (prediction === sample.label) {
      correct += 1;
      byLabel[sample.label]!.correct += 1;
    }
  });

  return {
    accuracy: Math.round((correct / samples.length) * 100),
    byLabel,
  };
}
