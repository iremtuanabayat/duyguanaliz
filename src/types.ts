export type EmotionKey =
  | 'mutluluk'
  | 'uzuntu'
  | 'ofke'
  | 'korku'
  | 'saskinlik'
  | 'tiksinme'
  | 'kaygi'
  | 'stres'
  | 'notr';

export interface EmotionScores {
  mutluluk: number;
  uzuntu: number;
  ofke: number;
  korku: number;
  saskinlik: number;
  tiksinme: number;
  kaygi: number;
  stres: number;
  notr: number;
}

export type AnalysisSource = 'mediapipe' | 'simulation' | 'no-face';

export interface AnalysisQuality {
  source: AnalysisSource;
  confidence: number;
  warnings: string[];
  faceDetected: boolean;
  frameAgeMs: number;
}

export interface ExpressionBlendshape {
  categoryName: string;
  score: number;
}

export interface VisualFrameSignals {
  timestampMs: number;
  blendshapes: ExpressionBlendshape[];
  landmarks: { x: number; y: number; z?: number }[];
}

export type BehaviorState =
  | 'rahat'
  | 'gergin'
  | 'dikkatli'
  | 'sikilmis'
  | 'heyecanli'
  | 'kaygili'
  | 'sinirli'
  | 'mutlu'
  | 'odaklanmis';

export interface BehaviorMetrics {
  behaviorState: BehaviorState;
  stressScore: number;
  anxietyScore: number;
  eyeContactRatio: number;
  blinkRate: number;
  totalBlinks: number;
  microExpressionCount: number;
  gazeDurationSec: number;
  isLookingAtCamera: boolean;
  facialAsymmetry: number;
}

export type GazeDirection = 'Orta (Center)' | 'Sol (Left)' | 'Sag (Right)' | 'Yukari (Up)' | 'Asagi (Down)';

export interface FacialLandmarkMetrics {
  eyebrowTension: number;
  eyeOpenness: number;
  blinkFrequency: number;
  gazeDirection: GazeDirection;
  pupilFocusScore: number;
  lipPosition: number;
  lipTightness: number;
  smileDegree: number;
  teethVisible: boolean;
  cheekMuscleActivation: number;
  noseMuscleTension: number;
  jawTightness: number;
  leftSideActivation: number;
  rightSideActivation: number;
  asymmetryRatio: number;
  microExpressionDetected: boolean;
  microExpressionLabel: string;
}

export interface HeadPose {
  pitch: number;
  yaw: number;
  roll: number;
}

export interface FrameAnalysisResult {
  emotions: EmotionScores;
  rawEmotions: EmotionScores;
  landmarks: FacialLandmarkMetrics;
  headPose: HeadPose;
  quality: AnalysisQuality;
}

export interface CSVRecord {
  timestamp: string;
  emotion: string;
  confidence: number;
  stress_score: number;
  anxiety_score: number;
  face_id: string;
  head_pitch: number;
  head_yaw: number;
  head_roll: number;
  gaze_direction: string;
  blink_count: number;
  asymmetry_ratio: number;
}

export interface HistoryPoint {
  time: string;
  timestampMs: number;
  mutluluk: number;
  uzuntu: number;
  ofke: number;
  kaygi: number;
  stres: number;
  saskinlik: number;
  notr: number;
}

export interface AppConfig {
  fpsTarget: number;
  smoothingAlpha: number;
  enableGpu: boolean;
  showLandmarksMesh: boolean;
  showHeadPose3D: boolean;
  showGazeVectors: boolean;
  showMicroExpressions: boolean;
  recordCsv: boolean;
  detectionMode: 'camera' | 'demoVideo' | 'simulation';
}
