import React, { useEffect, useRef, useState } from 'react';
import { Activity, Camera, Cpu, Eye, Sparkles, Video } from 'lucide-react';
import { AnalysisQuality, AppConfig, EmotionScores, FacialLandmarkMetrics, FrameAnalysisResult, HeadPose } from '../types';
import { analyzeVisualFrameMetrics } from '../utils/emotionClassifier';
import { drawFaceMeshOverlay, generateFaceMeshPoints, LandmarkPoint } from '../utils/faceMeshEngine';

interface CameraViewProps {
  config: AppConfig;
  setConfig: React.Dispatch<React.SetStateAction<AppConfig>>;
  emotions: EmotionScores;
  landmarks: FacialLandmarkMetrics;
  headPose: HeadPose;
  fps: number;
  isRecordingCsv: boolean;
  onToggleCsvRecording: () => void;
  quality: AnalysisQuality;
  onFrameAnalysis: (analysis: FrameAnalysisResult) => void;
  onSnapshotReady: () => string | null;
}

export const CameraView: React.FC<CameraViewProps> = ({
  config,
  setConfig,
  emotions,
  landmarks,
  headPose,
  fps,
  isRecordingCsv,
  onToggleCsvRecording,
  quality,
  onFrameAnalysis,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const detectorRef = useRef<any>(null);
  const detectorLoadingRef = useRef(false);
  const actualPointsRef = useRef<LandmarkPoint[]>([]);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [modelStatus, setModelStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;

    if (config.detectionMode === 'camera') {
      navigator.mediaDevices
        ?.getUserMedia({ video: { width: 1280, height: 720, frameRate: { ideal: 30 } } })
        .then((mediaStream) => {
          if (cancelled) {
            mediaStream.getTracks().forEach((track) => track.stop());
            return;
          }

          stream = mediaStream;
          if (videoRef.current) {
            videoRef.current.srcObject = mediaStream;
            videoRef.current.play().catch((err) => {
              if (err.name !== 'AbortError' && err.name !== 'NotAllowedError') {
                console.warn('Video play error:', err);
              }
            });
          }

          setCameraActive(true);
          setCameraError(null);
        })
        .catch((err) => {
          if (cancelled) return;
          console.warn('Webcam erisim hatasi:', err);
          setCameraError('Kamera erisimi saglanamadi. Simulasyon moduna gecildi.');
          setCameraActive(false);
          setConfig((prev) => ({ ...prev, detectionMode: 'simulation' }));
        });
    } else {
      const currentStream = videoRef.current?.srcObject as MediaStream | null;
      currentStream?.getTracks().forEach((track) => track.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
      actualPointsRef.current = [];
      setCameraActive(false);
    }

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [config.detectionMode, setConfig]);

  useEffect(() => {
    let cancelled = false;
    let animationFrameId = 0;
    let lastVideoTime = -1;

    const loadDetector = async () => {
      if (detectorRef.current || detectorLoadingRef.current) return detectorRef.current;

      detectorLoadingRef.current = true;
      setModelStatus('loading');

      try {
        const vision = await import('@mediapipe/tasks-vision');
        const filesetResolver = await vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm'
        );

        detectorRef.current = await vision.FaceLandmarker.createFromOptions(filesetResolver, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task',
            delegate: config.enableGpu ? 'GPU' : 'CPU',
          },
          runningMode: 'VIDEO',
          numFaces: 1,
          minFaceDetectionConfidence: 0.55,
          minFacePresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
        });

        if (!cancelled) setModelStatus('ready');
      } catch (err) {
        console.warn('MediaPipe Face Landmarker yuklenemedi:', err);
        if (!cancelled) {
          setModelStatus('error');
          setCameraError('MediaPipe modeli yuklenemedi. Paket kurulumu veya ag erisimi gerekli olabilir.');
        }
      } finally {
        detectorLoadingRef.current = false;
      }

      return detectorRef.current;
    };

    const detectLoop = async () => {
      const video = videoRef.current;

      if (config.detectionMode !== 'camera' || !cameraActive || !video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
        animationFrameId = requestAnimationFrame(detectLoop);
        return;
      }

      const detector = await loadDetector();
      if (!detector || cancelled) return;

      if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        const timestamp = performance.now();
        const result = detector.detectForVideo(video, timestamp);
        const faceLandmarks = result.faceLandmarks?.[0] ?? [];
        const blendshapes = result.faceBlendshapes?.[0]?.categories ?? [];

        actualPointsRef.current = faceLandmarks.map((point: { x: number; y: number; z?: number }) => ({
          x: point.x * (canvasRef.current?.width ?? 640),
          y: point.y * (canvasRef.current?.height ?? 360),
          z: (point.z ?? 0) * 100,
        }));

        onFrameAnalysis(
          analyzeVisualFrameMetrics(
            {
              timestampMs: timestamp,
              landmarks: faceLandmarks,
              blendshapes: blendshapes.map((item: { categoryName: string; score: number }) => ({
                categoryName: item.categoryName,
                score: item.score,
              })),
            },
            config.smoothingAlpha
          )
        );
      }

      animationFrameId = requestAnimationFrame(detectLoop);
    };

    animationFrameId = requestAnimationFrame(detectLoop);

    return () => {
      cancelled = true;
      cancelAnimationFrame(animationFrameId);
      actualPointsRef.current = [];
    };
  }, [cameraActive, config.detectionMode, config.enableGpu, config.smoothingAlpha, onFrameAnalysis]);

  useEffect(() => {
    let animationFrameId = 0;

    const renderFrame = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');

      if (canvas && ctx) {
        const points =
          config.detectionMode === 'camera' && actualPointsRef.current.length > 0
            ? actualPointsRef.current
            : generateFaceMeshPoints(canvas.width, canvas.height, Date.now(), landmarks, headPose);

        drawFaceMeshOverlay(
          ctx,
          canvas.width,
          canvas.height,
          points,
          headPose,
          landmarks,
          emotions,
          config.showLandmarksMesh,
          config.showHeadPose3D,
          config.showGazeVectors
        );
      }

      animationFrameId = requestAnimationFrame(renderFrame);
    };

    renderFrame();
    return () => cancelAnimationFrame(animationFrameId);
  }, [config, headPose, landmarks, emotions]);

  return (
    <div className="bg-[#0A0A0A] border border-white/10 rounded-sm p-4 shadow-2xl flex flex-col gap-3 relative">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-cyan-400 rounded-full animate-ping" />
          <h2 className="font-bold text-xs uppercase tracking-widest text-cyan-400 font-mono">
            KAYNAK: KAMERA-01 // GERCEK ZAMANLI MESH
          </h2>
          <span className="text-[10px] font-mono px-2 py-0.5 bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 rounded-sm uppercase">
            {fps} FPS {config.enableGpu ? '|| GPU ISTEGI' : ''}
          </span>
        </div>

        <div className="flex items-center gap-1 bg-black/60 p-1 rounded-sm border border-white/10 font-mono text-[10px]">
          <button
            onClick={() => setConfig((prev) => ({ ...prev, detectionMode: 'camera' }))}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-sm transition uppercase tracking-wider font-semibold ${
              config.detectionMode === 'camera'
                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 shadow-[0_0_8px_rgba(6,182,212,0.4)]'
                : 'text-white/40 hover:text-white'
            }`}
          >
            <Camera className="w-3 h-3" />
            Kamera
          </button>
          <button
            onClick={() => setConfig((prev) => ({ ...prev, detectionMode: 'simulation' }))}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-sm transition uppercase tracking-wider font-semibold ${
              config.detectionMode === 'simulation'
                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 shadow-[0_0_8px_rgba(6,182,212,0.4)]'
                : 'text-white/40 hover:text-white'
            }`}
          >
            <Video className="w-3 h-3" />
            Simulasyon
          </button>
        </div>
      </div>

      {cameraError && (
        <div className="text-xs font-mono text-amber-300 bg-amber-950/40 border border-amber-500/30 p-2 rounded-sm uppercase">
          {cameraError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[10px] font-mono uppercase tracking-wider">
        <div className="bg-black/50 border border-white/10 px-2.5 py-1.5 rounded-sm">
          <span className="text-white/40 block">Analiz Kaynagi</span>
          <span className={quality.source === 'mediapipe' ? 'text-emerald-300' : 'text-amber-300'}>
            {quality.source === 'mediapipe' ? 'MediaPipe Blendshape' : quality.source === 'simulation' ? 'Simulasyon' : 'Yuz Yok'}
          </span>
        </div>
        <div className="bg-black/50 border border-white/10 px-2.5 py-1.5 rounded-sm">
          <span className="text-white/40 block">Model Durumu</span>
          <span className={modelStatus === 'ready' ? 'text-emerald-300' : modelStatus === 'error' ? 'text-red-300' : 'text-cyan-300'}>
            {modelStatus}
          </span>
        </div>
        <div className="bg-black/50 border border-white/10 px-2.5 py-1.5 rounded-sm">
          <span className="text-white/40 block">Guven</span>
          <span className={quality.confidence >= 70 ? 'text-emerald-300' : quality.confidence >= 40 ? 'text-amber-300' : 'text-red-300'}>
            %{quality.confidence}
          </span>
        </div>
      </div>

      {quality.warnings.length > 0 && (
        <div className="text-[10px] font-mono text-amber-200 bg-amber-950/30 border border-amber-500/30 p-2 rounded-sm uppercase">
          {quality.warnings[0]}
        </div>
      )}

      <div className="relative aspect-video bg-black rounded-sm overflow-hidden border border-white/10 shadow-inner group">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`absolute inset-0 w-full h-full object-cover transform -scale-x-100 ${
            config.detectionMode === 'camera' ? 'block' : 'hidden'
          }`}
        />

        {config.detectionMode === 'simulation' && (
          <div className="absolute inset-0 bg-gradient-to-br from-black via-[#0A0A0A] to-cyan-950/30 flex items-center justify-center">
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#06b6d415_1px,transparent_1px),linear-gradient(to_bottom,#06b6d415_1px,transparent_1px)] bg-[size:2rem_2rem]" />
            <div className="text-center z-10 pointer-events-none">
              <div className="w-20 h-20 rounded-full bg-cyan-500/10 border border-cyan-500/40 flex items-center justify-center mx-auto mb-2 animate-pulse shadow-[0_0_30px_rgba(6,182,212,0.2)]">
                <Activity className="w-10 h-10 text-cyan-400" />
              </div>
              <p className="text-[10px] font-mono text-cyan-400/80 uppercase tracking-widest">
                SENTETIK AKIS // DEMO MODU
              </p>
            </div>
          </div>
        )}

        <canvas
          ref={canvasRef}
          width={640}
          height={360}
          className="absolute inset-0 w-full h-full pointer-events-none transform -scale-x-100 z-20"
        />

        <div className="absolute top-3 left-3 z-40 flex flex-wrap gap-2">
          <div className="bg-black/80 backdrop-blur border border-cyan-500/30 text-[10px] text-cyan-400 px-2.5 py-1 rounded-sm font-mono flex items-center gap-1.5 shadow-md uppercase tracking-wider">
            <Cpu className="w-3 h-3 text-cyan-400" />
            <span>{config.enableGpu ? 'GPU' : 'CPU'}: {modelStatus}</span>
          </div>
          <div className="bg-black/80 backdrop-blur border border-white/20 text-[10px] text-white/80 px-2.5 py-1 rounded-sm font-mono flex items-center gap-1.5 shadow-md uppercase tracking-wider">
            <Eye className="w-3 h-3 text-amber-400" />
            <span>BAKIS: {landmarks.gazeDirection}</span>
          </div>
        </div>

        {landmarks.microExpressionDetected && (
          <div className="absolute top-3 right-3 z-40 bg-red-600/90 text-white text-[10px] font-mono uppercase tracking-widest font-bold px-3 py-1.5 rounded-sm border border-red-400 shadow-[0_0_15px_rgba(239,68,68,0.6)] animate-bounce flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>MIKRO SINYAL: {landmarks.microExpressionLabel}</span>
          </div>
        )}

        <div className="absolute bottom-2 left-3 right-3 z-30 flex justify-between font-mono text-[9px] uppercase tracking-widest text-white/40 pointer-events-none">
          <span>Yerel kamera isleme</span>
          <span className="text-cyan-400/70">Biyometrik veri uyarisi aktif</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-white/70 cursor-pointer bg-black/40 px-2.5 py-1 rounded-sm border border-white/10 uppercase tracking-wider">
            <input
              type="checkbox"
              checked={config.showLandmarksMesh}
              onChange={(e) => setConfig((p) => ({ ...p, showLandmarksMesh: e.target.checked }))}
              className="rounded accent-cyan-500"
            />
            Yuz Agi
          </label>
          <label className="flex items-center gap-1.5 text-white/70 cursor-pointer bg-black/40 px-2.5 py-1 rounded-sm border border-white/10 uppercase tracking-wider">
            <input
              type="checkbox"
              checked={config.showHeadPose3D}
              onChange={(e) => setConfig((p) => ({ ...p, showHeadPose3D: e.target.checked }))}
              className="rounded accent-cyan-500"
            />
            Bas Acisi
          </label>
          <label className="flex items-center gap-1.5 text-white/70 cursor-pointer bg-black/40 px-2.5 py-1 rounded-sm border border-white/10 uppercase tracking-wider">
            <input
              type="checkbox"
              checked={config.showGazeVectors}
              onChange={(e) => setConfig((p) => ({ ...p, showGazeVectors: e.target.checked }))}
              className="rounded accent-cyan-500"
            />
            Goz Vektoru
          </label>
        </div>

        <button
          onClick={onToggleCsvRecording}
          className={`flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest font-semibold px-3 py-1.5 rounded-sm transition shadow ${
            isRecordingCsv
              ? 'bg-red-600/90 hover:bg-red-500 text-white animate-pulse border border-red-400'
              : 'bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10'
          }`}
        >
          <span className={`w-2 h-2 rounded-full ${isRecordingCsv ? 'bg-white' : 'bg-red-500'}`} />
          {isRecordingCsv ? 'CSV KAYDI AKTIF...' : 'CSV KAYDINI BASLAT'}
        </button>
      </div>
    </div>
  );
};
