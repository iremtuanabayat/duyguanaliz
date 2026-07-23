import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Brain,
  Camera,
  Activity,
  Code2,
  Download,
  Settings,
  ShieldCheck,
  Zap,
  Sliders,
  FileSpreadsheet,
  BrainCircuit,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AnalysisQuality,
  AppConfig,
  EmotionScores,
  FacialLandmarkMetrics,
  HeadPose,
  BehaviorMetrics,
  HistoryPoint,
  CSVRecord,
  FrameAnalysisResult,
} from './types';
import { analyzeFrameMetrics, compute10sBehaviorState } from './utils/emotionClassifier';
import { downloadCSVFile } from './utils/csvExporter';
import { CameraView } from './components/CameraView';
import { EmotionBarChart } from './components/EmotionBarChart';
import { BehaviorAnalysis } from './components/BehaviorAnalysis';
import { LandmarkInspector } from './components/LandmarkInspector';
import { HeadPoseCard } from './components/HeadPoseCard';
import { RealtimeChart } from './components/RealtimeChart';
import { GeminiAffectReport } from './components/GeminiAffectReport';
import { PythonCodeExport } from './components/PythonCodeExport';
import { TrainingStudio } from './components/TrainingStudio';
import { RuleEditor } from './components/RuleEditor';

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'training' | 'rules' | 'code'>('dashboard');

  const [config, setConfig] = useState<AppConfig>({
    fpsTarget: 30,
    smoothingAlpha: 0.35,
    enableGpu: true,
    showLandmarksMesh: true,
    showHeadPose3D: true,
    showGazeVectors: true,
    showMicroExpressions: true,
    recordCsv: false,
    detectionMode: 'camera',
  });

  const [fps, setFps] = useState<number>(30);
  const [emotions, setEmotions] = useState<EmotionScores>({
    mutluluk: 82,
    uzuntu: 3,
    ofke: 6,
    korku: 5,
    saskinlik: 12,
    tiksinme: 4,
    kaygi: 41,
    stres: 55,
    notr: 8,
  });

  const [landmarks, setLandmarks] = useState<FacialLandmarkMetrics>({
    eyebrowTension: 35,
    eyeOpenness: 88,
    blinkFrequency: 18,
    gazeDirection: 'Orta (Center)',
    pupilFocusScore: 92,
    lipPosition: 30,
    lipTightness: 25,
    smileDegree: 75,
    teethVisible: true,
    cheekMuscleActivation: 65,
    noseMuscleTension: 18,
    jawTightness: 30,
    leftSideActivation: 72,
    rightSideActivation: 78,
    asymmetryRatio: 6,
    microExpressionDetected: false,
    microExpressionLabel: '',
  });

  const [headPose, setHeadPose] = useState<HeadPose>({
    pitch: 4,
    yaw: -2,
    roll: 1,
  });

  const [behaviorStats, setBehaviorStats] = useState<BehaviorMetrics>({
    behaviorState: 'odaklanmis',
    stressScore: 35,
    anxietyScore: 28,
    eyeContactRatio: 88,
    blinkRate: 18,
    totalBlinks: 12,
    microExpressionCount: 3,
    gazeDurationSec: 4.8,
    isLookingAtCamera: true,
    facialAsymmetry: 6,
  });

  const [analysisQuality, setAnalysisQuality] = useState<AnalysisQuality>({
    source: 'simulation',
    confidence: 20,
    warnings: ['Simulasyon modu: skorlar dogrulama amacli kullanilamaz.'],
    faceDetected: false,
    frameAgeMs: 0,
  });

  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [csvRecords, setCsvRecords] = useState<CSVRecord[]>([]);
  const [isRecordingCsv, setIsRecordingCsv] = useState<boolean>(false);

  const blinkCounterRef = useRef<number>(12);
  const rawHistoryWindowRef = useRef<
    { time: string; timestampMs: number; emotions: EmotionScores; gazeCenter: boolean; isBlink: boolean; confidence?: number }[]
  >([]);

  const handleFrameAnalysis = useCallback(
    ({ emotions: newEmotions, landmarks: newLandmarks, headPose: newHeadPose, quality }: FrameAnalysisResult) => {
      setEmotions(newEmotions);
      setLandmarks(newLandmarks);
      setHeadPose(newHeadPose);
      setAnalysisQuality(quality);

      const timeStr = new Date().toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      const isGazeCenter = newLandmarks.gazeDirection === 'Orta (Center)';
      const isBlinkFrame = newLandmarks.eyeOpenness < 20;
      if (isBlinkFrame) {
        blinkCounterRef.current += 1;
      }

      rawHistoryWindowRef.current.push({
        time: timeStr,
        timestampMs: Date.now(),
        emotions: newEmotions,
        gazeCenter: isGazeCenter,
        isBlink: isBlinkFrame,
        confidence: quality.confidence,
      });
      rawHistoryWindowRef.current = rawHistoryWindowRef.current.filter((h) => Date.now() - h.timestampMs <= 10000);

      const bStats = compute10sBehaviorState(rawHistoryWindowRef.current, blinkCounterRef.current);
      setBehaviorStats(bStats);

      setHistory((prev) => {
        const next = [
          ...prev,
          {
            time: timeStr,
            timestampMs: Date.now(),
            mutluluk: newEmotions.mutluluk,
            uzuntu: newEmotions.uzuntu,
            ofke: newEmotions.ofke,
            kaygi: newEmotions.kaygi,
            stres: newEmotions.stres,
            saskinlik: newEmotions.saskinlik,
            notr: newEmotions.notr,
          },
        ];
        return next.slice(-30);
      });

      if (isRecordingCsv) {
        const topEmotionKey = (Object.keys(newEmotions) as (keyof EmotionScores)[]).reduce((a, b) =>
          newEmotions[a] > newEmotions[b] ? a : b
        );
        const rec: CSVRecord = {
          timestamp: new Date().toISOString(),
          emotion: topEmotionKey,
          confidence: quality.confidence,
          stress_score: newEmotions.stres,
          anxiety_score: newEmotions.kaygi,
          face_id: quality.faceDetected ? 'FACE_01' : 'NO_FACE',
          head_pitch: newHeadPose.pitch,
          head_yaw: newHeadPose.yaw,
          head_roll: newHeadPose.roll,
          gaze_direction: newLandmarks.gazeDirection,
          blink_count: blinkCounterRef.current,
          asymmetry_ratio: newLandmarks.asymmetryRatio,
        };
        setCsvRecords((prev) => [...prev, rec]);
      }
    },
    [isRecordingCsv]
  );

  // Simulation frame loop. Camera mode is driven by MediaPipe results from CameraView.
  useEffect(() => {
    let animationFrameId: number;
    let lastTime = performance.now();
    let frameCount = 0;
    let fpsTimer = performance.now();

    const loop = (now: number) => {
      // 30 FPS frame rate throttle (~33.3ms)
      const delta = now - lastTime;
      if (delta >= 30) {
        lastTime = now;
        frameCount++;

        // Calculate actual FPS
        if (now - fpsTimer >= 1000) {
          setFps(Math.round((frameCount * 1000) / (now - fpsTimer)));
          frameCount = 0;
          fpsTimer = now;
        }

        if (config.detectionMode === 'simulation') {
          handleFrameAnalysis(analyzeFrameMetrics(now, config.smoothingAlpha));
        }
      }

      animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [config.detectionMode, config.smoothingAlpha, handleFrameAnalysis]);

  const handleToggleCsvRecording = () => {
    if (isRecordingCsv) {
      setIsRecordingCsv(false);
      if (csvRecords.length > 0) {
        downloadCSVFile(csvRecords);
      }
    } else {
      setCsvRecords([]);
      setIsRecordingCsv(true);
    }
  };

  const handleDownloadCsvNow = () => {
    if (csvRecords.length > 0) {
      downloadCSVFile(csvRecords);
    } else {
      // Create sample CSV log if empty
      const sampleRecs: CSVRecord[] = [
        {
          timestamp: new Date().toISOString(),
          emotion: 'mutluluk',
              confidence: analysisQuality.confidence,
          stress_score: 35,
          anxiety_score: 28,
          face_id: 'FACE_01',
          head_pitch: headPose.pitch,
          head_yaw: headPose.yaw,
          head_roll: headPose.roll,
          gaze_direction: landmarks.gazeDirection,
          blink_count: blinkCounterRef.current,
          asymmetry_ratio: landmarks.asymmetryRatio,
        },
      ];
      downloadCSVFile(sampleRecs);
    }
  };

  const getSnapshotBase64 = useCallback(() => {
    return null;
  }, []);

  return (
    <div className="min-h-screen bg-[#050505] text-[#E0E0E0] font-sans selection:bg-cyan-500 selection:text-black pb-12">
      {/* Editorial Cybernetic Header */}
      <header className="sticky top-0 z-50 bg-black/60 backdrop-blur-md border-b border-white/10 px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          {/* Logo & Title */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-cyan-500 rounded-sm flex items-center justify-center text-black font-bold text-xs italic tracking-tighter shadow-[0_0_15px_rgba(6,182,212,0.5)]">
              AC
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight leading-none uppercase text-white flex items-center gap-2">
                Affect Core v4.2.0
                <span className="text-[9px] text-cyan-400 font-mono tracking-widest uppercase bg-cyan-500/10 border border-cyan-500/30 px-2 py-0.5 rounded-sm">
                  Nöral Analiz // Gerçek Zamanlı
                </span>
              </h1>
              <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mt-0.5">
                MediaPipe Yüz Ağı // DeepFace // 3D Açı // Mikro-Mimik Vektör Analizi
              </p>
            </div>
          </div>

          {/* Telemetry Stats Bar */}
          <div className="hidden md:flex items-center gap-6 font-mono text-[11px]">
            <div className="flex flex-col items-end">
              <span className="text-white/40 uppercase text-[9px] tracking-wider">GPU Motoru</span>
              <span className="text-emerald-400 font-bold">NVIDIA CUDA [YÜK: %38]</span>
            </div>
            <div className="flex flex-col items-end border-l border-white/10 pl-6">
              <span className="text-white/40 uppercase text-[9px] tracking-wider">Kare Gecikmesi</span>
              <span className="text-cyan-400 font-bold">11.8 MS // {fps} FPS</span>
            </div>
            <div className="flex flex-col items-end border-l border-white/10 pl-6">
              <span className="text-white/40 uppercase text-[9px] tracking-wider">Durum</span>
              <span className="text-emerald-400 animate-pulse uppercase font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                ● Takip Aktif
              </span>
            </div>
          </div>

          {/* Navigation Tabs & Actions */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-black/40 p-1 rounded-sm border border-white/10 font-mono text-[11px]">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-sm transition uppercase tracking-wider font-semibold ${
                  activeTab === 'dashboard'
                    ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40 shadow-[0_0_10px_rgba(6,182,212,0.2)]'
                    : 'text-white/50 hover:text-white border border-transparent'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                Canlı Panel
              </button>
              <button
                onClick={() => setActiveTab('training')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-sm transition uppercase tracking-wider font-semibold ${
                  activeTab === 'training'
                    ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40 shadow-[0_0_10px_rgba(6,182,212,0.2)]'
                    : 'text-white/50 hover:text-white border border-transparent'
                }`}
              >
                <BrainCircuit className="w-3.5 h-3.5" />
                Egitim
              </button>
              <button
                onClick={() => setActiveTab('rules')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-sm transition uppercase tracking-wider font-semibold ${
                  activeTab === 'rules'
                    ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40 shadow-[0_0_10px_rgba(6,182,212,0.2)]'
                    : 'text-white/50 hover:text-white border border-transparent'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Kurallar
              </button>
              <button
                onClick={() => setActiveTab('code')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-sm transition uppercase tracking-wider font-semibold ${
                  activeTab === 'code'
                    ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/40 shadow-[0_0_10px_rgba(6,182,212,0.2)]'
                    : 'text-white/50 hover:text-white border border-transparent'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                Python Modülü (.py)
              </button>
            </div>

            <button
              onClick={handleDownloadCsvNow}
              className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider bg-white/5 hover:bg-white/10 text-slate-200 font-medium px-3 py-1.5 rounded-sm border border-white/10 transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-cyan-400" />
              CSV Logu ({csvRecords.length})
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 pt-6">
        {activeTab === 'dashboard' ? (
          <div className="space-y-6">
            {/* Top Grid: Left Side Camera Feed (3/5 width), Right Side Emotion Bars & Behavior (2/5 width) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Camera Feed + Controls */}
              <div className="lg:col-span-7 space-y-6">
                <CameraView
                  config={config}
                  setConfig={setConfig}
                  emotions={emotions}
                  landmarks={landmarks}
                  headPose={headPose}
                  fps={fps}
                  isRecordingCsv={isRecordingCsv}
                  onToggleCsvRecording={handleToggleCsvRecording}
                  quality={analysisQuality}
                  onFrameAnalysis={handleFrameAnalysis}
                  onSnapshotReady={getSnapshotBase64}
                />

                {/* Face Landmark Inspector */}
                <LandmarkInspector metrics={landmarks} />
              </div>

              {/* Right Column: Emotion Percentages + Behavior Analysis + Head Pose */}
              <div className="lg:col-span-5 space-y-6">
                {/* Emotion Probability Bar Chart */}
                <EmotionBarChart emotions={emotions} confidence={analysisQuality.confidence} quality={analysisQuality} />

                {/* 10s Behavior Analysis Card */}
                <BehaviorAnalysis stats={behaviorStats} />

                {/* Head Pose Card */}
                <HeadPoseCard pose={headPose} />
              </div>
            </div>

            {/* Bottom Row: Realtime Emotion Timeline Chart */}
            <RealtimeChart history={history} />

            {/* Gemini Deep AI Psychology Report Generator */}
            <GeminiAffectReport
              emotions={emotions}
              behaviorStats={behaviorStats}
              landmarksSummary={landmarks}
              headPose={headPose}
              getSnapshotBase64={getSnapshotBase64}
            />
          </div>
        ) : activeTab === 'training' ? (
          <TrainingStudio />
        ) : activeTab === 'rules' ? (
          <RuleEditor />
        ) : (
          <div className="space-y-6">
            <PythonCodeExport />
          </div>
        )}
      </main>
    </div>
  );
}
