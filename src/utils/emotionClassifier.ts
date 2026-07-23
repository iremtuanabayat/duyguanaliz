import {
  AnalysisQuality,
  BehaviorMetrics,
  BehaviorState,
  EmotionScores,
  FacialLandmarkMetrics,
  FrameAnalysisResult,
  GazeDirection,
  HeadPose,
  VisualFrameSignals,
} from '../types';
import { predictWithTrainedModel } from './trainableEmotionModel';
import { predictWithRuleSet } from './emotionRuleEngine';

let previousScores: EmotionScores | null = null;
let previousLandmarks: FacialLandmarkMetrics | null = null;
let previousSmileDegree = 0;
let previousEyebrowTension = 0;

const emptyScores = (): EmotionScores => ({
  mutluluk: 0,
  uzuntu: 0,
  ofke: 0,
  korku: 0,
  saskinlik: 0,
  tiksinme: 0,
  kaygi: 0,
  stres: 0,
  notr: 100,
});

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));
const pct = (value: number) => Math.round(clamp(value * 100));

function smoothScores(rawEmotions: EmotionScores, smoothingAlpha: number): EmotionScores {
  if (!previousScores) {
    previousScores = { ...rawEmotions };
    return rawEmotions;
  }

  const alpha = Math.max(0.05, Math.min(0.95, smoothingAlpha));
  const smoothed: EmotionScores = {
    mutluluk: Math.round(alpha * rawEmotions.mutluluk + (1 - alpha) * previousScores.mutluluk),
    uzuntu: Math.round(alpha * rawEmotions.uzuntu + (1 - alpha) * previousScores.uzuntu),
    ofke: Math.round(alpha * rawEmotions.ofke + (1 - alpha) * previousScores.ofke),
    korku: Math.round(alpha * rawEmotions.korku + (1 - alpha) * previousScores.korku),
    saskinlik: Math.round(alpha * rawEmotions.saskinlik + (1 - alpha) * previousScores.saskinlik),
    tiksinme: Math.round(alpha * rawEmotions.tiksinme + (1 - alpha) * previousScores.tiksinme),
    kaygi: Math.round(alpha * rawEmotions.kaygi + (1 - alpha) * previousScores.kaygi),
    stres: Math.round(alpha * rawEmotions.stres + (1 - alpha) * previousScores.stres),
    notr: Math.round(alpha * rawEmotions.notr + (1 - alpha) * previousScores.notr),
  };

  previousScores = smoothed;
  return smoothed;
}

function blendshapeMap(blendshapes: VisualFrameSignals['blendshapes']) {
  const map = new Map<string, number>();
  blendshapes.forEach((item) => map.set(item.categoryName, item.score));
  const get = (...names: string[]) => Math.max(...names.map((name) => map.get(name) ?? 0), 0);
  return { get };
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function deriveHeadPose(points: VisualFrameSignals['landmarks']): HeadPose {
  const nose = points[1] ?? points[4];
  const leftEye = points[33] ?? points[130];
  const rightEye = points[263] ?? points[359];
  const chin = points[152];
  const forehead = points[10];

  if (!nose || !leftEye || !rightEye) {
    return { pitch: 0, yaw: 0, roll: 0 };
  }

  const eyeCenterX = (leftEye.x + rightEye.x) / 2;
  const eyeCenterY = (leftEye.y + rightEye.y) / 2;
  const eyeSpan = Math.max(0.001, distance(leftEye, rightEye));

  const yaw = clamp(((nose.x - eyeCenterX) / eyeSpan) * 70, -35, 35);
  const roll = clamp((Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x) * 180) / Math.PI, -30, 30);
  const pitch =
    chin && forehead
      ? clamp(((nose.y - eyeCenterY) / Math.max(0.001, distance(forehead, chin))) * 90 - 10, -35, 35)
      : 0;

  return {
    pitch: Math.round(pitch),
    yaw: Math.round(yaw),
    roll: Math.round(roll),
  };
}

function deriveGaze(headPose: HeadPose, eyeLookInLeft: number, eyeLookInRight: number, eyeLookOutLeft: number, eyeLookOutRight: number): GazeDirection {
  const lookLeft = Math.max(eyeLookOutLeft, eyeLookInRight);
  const lookRight = Math.max(eyeLookInLeft, eyeLookOutRight);

  if (headPose.yaw < -13 || lookLeft > 0.35) return 'Sol (Left)';
  if (headPose.yaw > 13 || lookRight > 0.35) return 'Sag (Right)';
  if (headPose.pitch < -16) return 'Yukari (Up)';
  if (headPose.pitch > 16) return 'Asagi (Down)';
  return 'Orta (Center)';
}

function normalizeEmotionScores(raw: Omit<EmotionScores, 'notr'>): EmotionScores {
  const active = Object.values(raw).reduce((sum, value) => sum + value, 0);
  const neutral = clamp(100 - active * 0.72, 8, 92);
  const scale = active + neutral > 100 ? (100 - neutral) / Math.max(active, 1) : 1;

  return {
    mutluluk: Math.round(clamp(raw.mutluluk * scale)),
    uzuntu: Math.round(clamp(raw.uzuntu * scale)),
    ofke: Math.round(clamp(raw.ofke * scale)),
    korku: Math.round(clamp(raw.korku * scale)),
    saskinlik: Math.round(clamp(raw.saskinlik * scale)),
    tiksinme: Math.round(clamp(raw.tiksinme * scale)),
    kaygi: Math.round(clamp(raw.kaygi * scale)),
    stres: Math.round(clamp(raw.stres * scale)),
    notr: Math.round(neutral),
  };
}

function blendEmotionScores(base: EmotionScores, trained: EmotionScores, trainedWeight = 0.7): EmotionScores {
  const baseWeight = 1 - trainedWeight;
  return {
    mutluluk: Math.round(base.mutluluk * baseWeight + trained.mutluluk * trainedWeight),
    uzuntu: Math.round(base.uzuntu * baseWeight + trained.uzuntu * trainedWeight),
    ofke: Math.round(base.ofke * baseWeight + trained.ofke * trainedWeight),
    korku: Math.round(base.korku * baseWeight + trained.korku * trainedWeight),
    saskinlik: Math.round(base.saskinlik * baseWeight + trained.saskinlik * trainedWeight),
    tiksinme: Math.round(base.tiksinme * baseWeight + trained.tiksinme * trainedWeight),
    kaygi: Math.round(base.kaygi * baseWeight + trained.kaygi * trainedWeight),
    stres: Math.round(base.stres * baseWeight + trained.stres * trainedWeight),
    notr: Math.round(base.notr * baseWeight + trained.notr * trainedWeight),
  };
}

export function analyzeVisualFrameMetrics(
  signals: VisualFrameSignals,
  smoothingAlpha = 0.35
): FrameAnalysisResult {
  if (signals.landmarks.length < 100 || signals.blendshapes.length === 0) {
    const quality: AnalysisQuality = {
      source: 'no-face',
      confidence: 0,
      warnings: ['Yuz algilanamadi veya blendshape sinyali yok.'],
      faceDetected: false,
      frameAgeMs: Math.max(0, performance.now() - signals.timestampMs),
    };

    return {
      emotions: smoothScores(emptyScores(), smoothingAlpha),
      rawEmotions: emptyScores(),
      landmarks: previousLandmarks ?? defaultLandmarks(),
      headPose: { pitch: 0, yaw: 0, roll: 0 },
      quality,
    };
  }

  const { get } = blendshapeMap(signals.blendshapes);
  const headPose = deriveHeadPose(signals.landmarks);

  const smileLeft = get('mouthSmileLeft');
  const smileRight = get('mouthSmileRight');
  const browDownLeft = get('browDownLeft');
  const browDownRight = get('browDownRight');
  const browInnerUp = get('browInnerUp');
  const eyeWideLeft = get('eyeWideLeft');
  const eyeWideRight = get('eyeWideRight');
  const eyeBlinkLeft = get('eyeBlinkLeft');
  const eyeBlinkRight = get('eyeBlinkRight');
  const mouthPressLeft = get('mouthPressLeft');
  const mouthPressRight = get('mouthPressRight');
  const jawOpen = get('jawOpen');
  const noseSneerLeft = get('noseSneerLeft');
  const noseSneerRight = get('noseSneerRight');
  const mouthFrownLeft = get('mouthFrownLeft');
  const mouthFrownRight = get('mouthFrownRight');
  const mouthPucker = get('mouthPucker');
  const eyeSquintLeft = get('eyeSquintLeft');
  const eyeSquintRight = get('eyeSquintRight');
  const cheekSquintLeft = get('cheekSquintLeft');
  const cheekSquintRight = get('cheekSquintRight');
  const eyeLookInLeft = get('eyeLookInLeft');
  const eyeLookInRight = get('eyeLookInRight');
  const eyeLookOutLeft = get('eyeLookOutLeft');
  const eyeLookOutRight = get('eyeLookOutRight');

  const smileDegree = pct((smileLeft + smileRight) / 2);
  const eyebrowTension = pct((browDownLeft + browDownRight + browInnerUp * 0.35) / 2.35);
  const eyeOpenness = Math.round(clamp(100 - pct((eyeBlinkLeft + eyeBlinkRight) / 2) + pct((eyeWideLeft + eyeWideRight) / 2) * 0.25));
  const lipTightness = pct((mouthPressLeft + mouthPressRight + mouthPucker) / 3);
  const jawTightness = Math.round(clamp(lipTightness * 0.55 + eyebrowTension * 0.45));
  const asymmetryRatio = Math.round(clamp(Math.abs(smileLeft - smileRight) * 100 + Math.abs(browDownLeft - browDownRight) * 50));
  const gazeDirection = deriveGaze(headPose, eyeLookInLeft, eyeLookInRight, eyeLookOutLeft, eyeLookOutRight);
  const pupilFocusScore = Math.round(clamp(100 - Math.abs(headPose.yaw) * 2.1 - Math.abs(headPose.pitch) * 1.4));
  const smileDelta = Math.abs(smileDegree - previousSmileDegree);
  const browDelta = Math.abs(eyebrowTension - previousEyebrowTension);
  const microExpressionDetected = smileDelta > 18 || browDelta > 20 || jawOpen > 0.55;

  previousSmileDegree = smileDegree;
  previousEyebrowTension = eyebrowTension;

  const landmarkMetrics: FacialLandmarkMetrics = {
    eyebrowTension,
    eyeOpenness,
    blinkFrequency: Math.round(clamp(12 + pct((eyeBlinkLeft + eyeBlinkRight) / 2) * 0.3, 8, 38)),
    gazeDirection,
    pupilFocusScore,
    lipPosition: pct(jawOpen),
    lipTightness,
    smileDegree,
    teethVisible: jawOpen > 0.18 && smileDegree > 35,
    cheekMuscleActivation: pct((cheekSquintLeft + cheekSquintRight + smileLeft + smileRight) / 4),
    noseMuscleTension: pct((noseSneerLeft + noseSneerRight) / 2),
    jawTightness,
    leftSideActivation: pct((smileLeft + browDownLeft + cheekSquintLeft) / 3),
    rightSideActivation: pct((smileRight + browDownRight + cheekSquintRight) / 3),
    asymmetryRatio,
    microExpressionDetected,
    microExpressionLabel: microExpressionDetected
      ? smileDelta > browDelta
        ? 'Ani gulumseme degisimi'
        : jawOpen > 0.55
          ? 'Ani agiz acilimi'
          : 'Ani kas gerilimi'
      : '',
  };

  previousLandmarks = landmarkMetrics;

  const ruleBasedEmotions = normalizeEmotionScores({
    mutluluk: smileDegree * 0.72 + landmarkMetrics.cheekMuscleActivation * 0.24,
    uzuntu: pct((mouthFrownLeft + mouthFrownRight + browInnerUp) / 3) * 0.78 + (100 - eyeOpenness) * 0.18,
    ofke: eyebrowTension * 0.58 + lipTightness * 0.24 + pct((eyeSquintLeft + eyeSquintRight) / 2) * 0.18,
    korku: pct((eyeWideLeft + eyeWideRight) / 2) * 0.5 + pct(jawOpen) * 0.22 + (100 - pupilFocusScore) * 0.18,
    saskinlik: pct((eyeWideLeft + eyeWideRight + jawOpen) / 3) * 0.9,
    tiksinme: landmarkMetrics.noseMuscleTension * 0.72 + lipTightness * 0.18,
    kaygi: lipTightness * 0.35 + jawTightness * 0.32 + (100 - pupilFocusScore) * 0.25,
    stres: jawTightness * 0.42 + eyebrowTension * 0.34 + asymmetryRatio * 0.18,
  });

  const rulePrediction = predictWithRuleSet(signals.blendshapes);
  const trainedPrediction = predictWithTrainedModel(signals.blendshapes);
  const ruleWeightedEmotions = rulePrediction
    ? blendEmotionScores(ruleBasedEmotions, rulePrediction.scores, 0.62)
    : ruleBasedEmotions;
  const rawEmotions = trainedPrediction
    ? blendEmotionScores(ruleWeightedEmotions, trainedPrediction.scores, 0.55)
    : ruleWeightedEmotions;

  const warnings: string[] = [];
  if (Math.abs(headPose.yaw) > 24 || Math.abs(headPose.pitch) > 24) warnings.push('Yuz acisi yuksek; duygu skorlari daha dusuk guvenlidir.');
  if (signals.landmarks.length < 468) warnings.push('Eksik landmark verisi algilandi.');
  if (rawEmotions.notr > 70) warnings.push('Mimik aktivitesi dusuk; duygu cikarsamasi sinirlidir.');
  if (rulePrediction) warnings.push('Esik editoru kurallari aktif.');
  if (trainedPrediction) warnings.push(`Yerel egitim modeli aktif: ${trainedPrediction.totalSamples} ornekten ogrenildi.`);

  const confidencePenalty = warnings.length * 12 + Math.max(0, Math.abs(headPose.yaw) - 12) * 1.1 + Math.max(0, Math.abs(headPose.pitch) - 12) * 1.1;
  const ruleConfidence = rulePrediction?.confidence ?? 65;
  const modelConfidence = trainedPrediction?.confidence ?? ruleConfidence;
  const confidence = trainedPrediction
    ? Math.round(clamp((88 - confidencePenalty) * 0.25 + ruleConfidence * 0.3 + modelConfidence * 0.45, 35, 96))
    : Math.round(clamp((88 - confidencePenalty) * 0.55 + ruleConfidence * 0.45, 35, 96));

  return {
    emotions: smoothScores(rawEmotions, smoothingAlpha),
    rawEmotions,
    landmarks: landmarkMetrics,
    headPose,
    quality: {
      source: 'mediapipe',
      confidence,
      warnings,
      faceDetected: true,
      frameAgeMs: Math.max(0, performance.now() - signals.timestampMs),
    },
  };
}

export function analyzeFrameMetrics(
  timestampMs: number,
  smoothingAlpha = 0.35,
  simulatedPhaseShift = 0
): FrameAnalysisResult {
  const t = timestampMs / 1000 + simulatedPhaseShift;

  const smileVal = clamp(Math.sin(t * 0.4) * 45 + 35 + Math.cos(t * 0.1) * 15);
  const eyebrowTensionVal = clamp(Math.sin(t * 0.7 + 1.2) * 35 + 25);
  const eyeOpennessVal = clamp(85 + Math.sin(t * 0.5) * 12, 10);
  const lipTightnessVal = clamp(Math.cos(t * 0.8) * 30 + 20);
  const jawTightnessVal = clamp(eyebrowTensionVal * 0.6 + lipTightnessVal * 0.4);

  const gazeVal = Math.sin(t * 0.3);
  let gazeDirection: GazeDirection = 'Orta (Center)';
  if (gazeVal < -0.6) gazeDirection = 'Sol (Left)';
  else if (gazeVal > 0.6) gazeDirection = 'Sag (Right)';
  else if (Math.cos(t * 0.25) > 0.75) gazeDirection = 'Yukari (Up)';
  else if (Math.cos(t * 0.25) < -0.75) gazeDirection = 'Asagi (Down)';

  const leftSideActivation = clamp(smileVal * 0.95 + Math.sin(t * 1.1) * 12);
  const rightSideActivation = clamp(smileVal * 1.05 + Math.cos(t * 1.1) * 10);
  const asymmetryRatio = Math.round(Math.abs(leftSideActivation - rightSideActivation));
  const isMicroTransient = Math.sin(t * 4.2) > 0.92;

  const landmarks: FacialLandmarkMetrics = {
    eyebrowTension: Math.round(eyebrowTensionVal),
    eyeOpenness: Math.round(eyeOpennessVal),
    blinkFrequency: Math.round(18 + Math.abs(Math.sin(t * 0.2) * 8)),
    gazeDirection,
    pupilFocusScore: Math.round(gazeDirection === 'Orta (Center)' ? 92 - Math.abs(Math.sin(t * 0.5) * 10) : 45),
    lipPosition: Math.round(30 + Math.sin(t * 0.6) * 20),
    lipTightness: Math.round(lipTightnessVal),
    smileDegree: Math.round(smileVal),
    teethVisible: smileVal > 55,
    cheekMuscleActivation: Math.round(smileVal * 0.85),
    noseMuscleTension: Math.round(eyebrowTensionVal * 0.5),
    jawTightness: Math.round(jawTightnessVal),
    leftSideActivation: Math.round(leftSideActivation),
    rightSideActivation: Math.round(rightSideActivation),
    asymmetryRatio,
    microExpressionDetected: isMicroTransient,
    microExpressionLabel: isMicroTransient ? 'Simule mikro mimik' : '',
  };

  const headPose: HeadPose = {
    pitch: Math.round(Math.sin(t * 0.5) * 12),
    yaw: Math.round(Math.cos(t * 0.35) * 18),
    roll: Math.round(Math.sin(t * 0.2) * 8),
  };

  const rawEmotions = normalizeEmotionScores({
    mutluluk: smileVal * 0.9 + landmarks.cheekMuscleActivation * 0.1,
    uzuntu: (100 - smileVal) * 0.3 + (100 - eyeOpennessVal) * 0.4 + eyebrowTensionVal * 0.2,
    ofke: eyebrowTensionVal * 0.7 + lipTightnessVal * 0.3,
    korku: ((eyeOpennessVal > 85 ? (eyeOpennessVal - 60) * 1.8 : 5) * 0.4 + lipTightnessVal * 0.35),
    saskinlik: eyeOpennessVal > 85 ? (eyeOpennessVal - 60) * 1.8 : 5,
    tiksinme: landmarks.noseMuscleTension * 0.7 + lipTightnessVal * 0.3,
    kaygi: lipTightnessVal * 0.5 + jawTightnessVal * 0.4 + (100 - landmarks.pupilFocusScore) * 0.2,
    stres: jawTightnessVal * 0.5 + eyebrowTensionVal * 0.4 + asymmetryRatio * 0.5,
  });

  return {
    emotions: smoothScores(rawEmotions, smoothingAlpha),
    rawEmotions,
    landmarks,
    headPose,
    quality: {
      source: 'simulation',
      confidence: 20,
      warnings: ['Simulasyon modu: skorlar dogrulama amacli kullanilamaz.'],
      faceDetected: false,
      frameAgeMs: 0,
    },
  };
}

function defaultLandmarks(): FacialLandmarkMetrics {
  return {
    eyebrowTension: 0,
    eyeOpenness: 0,
    blinkFrequency: 0,
    gazeDirection: 'Orta (Center)',
    pupilFocusScore: 0,
    lipPosition: 0,
    lipTightness: 0,
    smileDegree: 0,
    teethVisible: false,
    cheekMuscleActivation: 0,
    noseMuscleTension: 0,
    jawTightness: 0,
    leftSideActivation: 0,
    rightSideActivation: 0,
    asymmetryRatio: 0,
    microExpressionDetected: false,
    microExpressionLabel: '',
  };
}

export function compute10sBehaviorState(
  history: { time: string; timestampMs: number; emotions: EmotionScores; gazeCenter: boolean; isBlink: boolean; confidence?: number }[],
  currentBlinkCount: number
): BehaviorMetrics {
  const now = Date.now();
  const window = history.filter((h) => now - h.timestampMs <= 10000);

  if (window.length === 0) {
    return {
      behaviorState: 'rahat',
      stressScore: 0,
      anxietyScore: 0,
      eyeContactRatio: 0,
      blinkRate: 0,
      totalBlinks: currentBlinkCount,
      microExpressionCount: 0,
      gazeDurationSec: 0,
      isLookingAtCamera: false,
      facialAsymmetry: 0,
    };
  }

  let totalStress = 0;
  let totalAnxiety = 0;
  let totalHappiness = 0;
  let totalAnger = 0;
  let centerGazeCount = 0;
  let blinkFrameCount = 0;

  window.forEach((item) => {
    totalStress += item.emotions.stres;
    totalAnxiety += item.emotions.kaygi;
    totalHappiness += item.emotions.mutluluk;
    totalAnger += item.emotions.ofke;
    if (item.gazeCenter) centerGazeCount++;
    if (item.isBlink) blinkFrameCount++;
  });

  const count = window.length;
  const avgStress = Math.round(totalStress / count);
  const avgAnxiety = Math.round(totalAnxiety / count);
  const avgHappiness = Math.round(totalHappiness / count);
  const avgAnger = Math.round(totalAnger / count);
  const eyeContactRatio = Math.round((centerGazeCount / count) * 100);
  const gazeDurationSec = Number(((centerGazeCount / count) * 10).toFixed(1));

  let behaviorState: BehaviorState = 'rahat';
  if (avgHappiness > 45) behaviorState = 'mutlu';
  else if (avgStress > 50) behaviorState = 'gergin';
  else if (avgAnxiety > 45) behaviorState = 'kaygili';
  else if (avgAnger > 40) behaviorState = 'sinirli';
  else if (eyeContactRatio > 75 && avgStress < 35) behaviorState = 'odaklanmis';
  else if (eyeContactRatio > 60) behaviorState = 'dikkatli';
  else if (avgStress > 35 && avgAnxiety > 30) behaviorState = 'heyecanli';
  else if (eyeContactRatio < 30) behaviorState = 'sikilmis';

  return {
    behaviorState,
    stressScore: avgStress,
    anxietyScore: avgAnxiety,
    eyeContactRatio,
    blinkRate: Math.round((blinkFrameCount / Math.max(1, window.length)) * 60 * 3),
    totalBlinks: currentBlinkCount,
    microExpressionCount: Math.round(1 + avgStress / 20),
    gazeDurationSec,
    isLookingAtCamera: eyeContactRatio > 50,
    facialAsymmetry: Math.round(3 + avgStress / 15),
  };
}
