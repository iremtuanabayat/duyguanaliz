import React, { useMemo, useRef, useState } from 'react';
import { BrainCircuit, Database, FileVideo, Save, Trash2, UploadCloud } from 'lucide-react';
import { EmotionKey, ExpressionBlendshape } from '../types';
import {
  estimateValidation,
  featureVectorFromBlendshapes,
  loadTrainingSamples,
  saveTrainedModel,
  saveTrainingSamples,
  trainCentroidModel,
  TRAINABLE_EMOTIONS,
  TrainingSample,
} from '../utils/trainableEmotionModel';

const labelText: Record<EmotionKey, string> = {
  mutluluk: 'Mutluluk',
  uzuntu: 'Uzuntu',
  ofke: 'Ofke',
  korku: 'Korku',
  saskinlik: 'Saskinlik',
  tiksinme: 'Tiksinme',
  kaygi: 'Kaygi',
  stres: 'Stres',
  notr: 'Notr',
};

export const TrainingStudio: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const detectorRef = useRef<any>(null);
  const [samples, setSamples] = useState<TrainingSample[]>(() => loadTrainingSamples());
  const [selectedLabel, setSelectedLabel] = useState<EmotionKey>('mutluluk');
  const [status, setStatus] = useState('Hazir');
  const [isProcessing, setIsProcessing] = useState(false);
  const [trainedAt, setTrainedAt] = useState<string | null>(null);

  const sampleCounts = useMemo(() => {
    return TRAINABLE_EMOTIONS.map((label) => ({
      label,
      count: samples.filter((sample) => sample.label === label).length,
    }));
  }, [samples]);

  const model = useMemo(() => trainCentroidModel(samples), [samples]);
  const validation = useMemo(() => estimateValidation(samples, model), [samples, model]);

  const loadDetector = async () => {
    if (detectorRef.current) return detectorRef.current;

    setStatus('MediaPipe modeli yukleniyor...');
    const vision = await import('@mediapipe/tasks-vision');
    const filesetResolver = await vision.FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm'
    );

    detectorRef.current = await vision.FaceLandmarker.createFromOptions(filesetResolver, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task',
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numFaces: 1,
      minFaceDetectionConfidence: 0.55,
      minFacePresenceConfidence: 0.55,
      minTrackingConfidence: 0.55,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: false,
    });

    return detectorRef.current;
  };

  const detectFromCanvas = async (sourceName: string, timestamp: number): Promise<TrainingSample | null> => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const detector = await loadDetector();
    const result = detector.detectForVideo(canvas, timestamp);
    const blendshapes = result.faceBlendshapes?.[0]?.categories as ExpressionBlendshape[] | undefined;

    if (!blendshapes || blendshapes.length === 0) return null;

    return {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      label: selectedLabel,
      sourceName,
      createdAt: new Date().toISOString(),
      features: featureVectorFromBlendshapes(
        blendshapes.map((item) => ({
          categoryName: item.categoryName,
          score: item.score,
        }))
      ),
    };
  };

  const extractFromImage = async (file: File): Promise<TrainingSample | null> => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return null;

    const image = new Image();
    image.src = URL.createObjectURL(file);
    await image.decode();

    canvas.width = 640;
    canvas.height = Math.round((image.height / image.width) * canvas.width) || 360;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(image.src);

    return detectFromCanvas(file.name, performance.now());
  };

  const seekVideo = (video: HTMLVideoElement, time: number) =>
    new Promise<void>((resolve) => {
      const onSeeked = () => {
        video.removeEventListener('seeked', onSeeked);
        resolve();
      };
      video.addEventListener('seeked', onSeeked);
      video.currentTime = time;
    });

  const extractFromVideo = async (file: File): Promise<TrainingSample[]> => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return [];

    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.src = URL.createObjectURL(file);

    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Video okunamadi.'));
    });

    canvas.width = 640;
    canvas.height = Math.round((video.videoHeight / video.videoWidth) * canvas.width) || 360;

    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const step = Math.max(0.5, duration / 36);
    const frameTimes: number[] = [];
    for (let time = 0.15; time < duration && frameTimes.length < 36; time += step) {
      frameTimes.push(time);
    }

    const extracted: TrainingSample[] = [];
    for (const time of frameTimes) {
      await seekVideo(video, time);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const sample = await detectFromCanvas(file.name, performance.now() + time * 1000);
      if (sample) extracted.push(sample);
    }

    URL.revokeObjectURL(video.src);
    return extracted;
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setIsProcessing(true);
    setStatus(`${files.length} dosya isleniyor...`);

    try {
      const extracted: TrainingSample[] = [];
      for (const file of Array.from(files)) {
        setStatus(`${file.name} isleniyor...`);
        if (file.type.startsWith('image/')) {
          const sample = await extractFromImage(file);
          if (sample) extracted.push(sample);
        } else if (file.type.startsWith('video/')) {
          extracted.push(...(await extractFromVideo(file)));
        }
      }

      const nextSamples = [...samples, ...extracted];
      setSamples(nextSamples);
      saveTrainingSamples(nextSamples);
      setStatus(`${extracted.length} yeni yuz ifadesi ornegi eklendi.`);
    } catch (err) {
      console.warn(err);
      setStatus('Dosya islenirken hata olustu.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTrain = () => {
    const nextModel = trainCentroidModel(samples);
    if (!nextModel) {
      setStatus('Egitim icin en az iki ornek gerekli.');
      return;
    }

    saveTrainedModel(nextModel);
    setTrainedAt(new Date().toLocaleTimeString('tr-TR'));
    setStatus(`Model kaydedildi: ${nextModel.totalSamples} ornek, ${Object.keys(nextModel.centroids).length} sinif.`);
  };

  const handleClear = () => {
    setSamples([]);
    saveTrainingSamples([]);
    setStatus('Egitim ornekleri temizlendi.');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <canvas ref={canvasRef} className="hidden" />

      <section className="lg:col-span-7 bg-[#0A0A0A] border border-white/10 rounded-sm p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <BrainCircuit className="w-4 h-4 text-cyan-400" />
            <h2 className="text-xs font-bold uppercase tracking-widest text-cyan-400 font-mono">Yerel Egitim Studyosu</h2>
          </div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-white/40">Tarayici ici ogrenme</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="bg-black/50 border border-white/10 rounded-sm p-3 space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-white/50">Bu dosyalarin etiketi</span>
            <select
              value={selectedLabel}
              onChange={(event) => setSelectedLabel(event.target.value as EmotionKey)}
              className="w-full bg-black border border-white/10 text-white text-sm rounded-sm px-3 py-2"
            >
              {TRAINABLE_EMOTIONS.map((label) => (
                <option key={label} value={label}>
                  {labelText[label]}
                </option>
              ))}
            </select>
          </label>

          <label className="bg-black/50 border border-cyan-500/30 rounded-sm p-3 cursor-pointer hover:bg-cyan-500/5 transition">
            <input
              type="file"
              multiple
              accept="image/*,video/*"
              disabled={isProcessing}
              onChange={(event) => handleFiles(event.target.files)}
              className="hidden"
            />
            <span className="flex items-center gap-2 text-cyan-300 font-mono text-xs uppercase tracking-wider">
              <UploadCloud className="w-4 h-4" />
              Video/Goruntu Yukle
            </span>
            <p className="text-[10px] text-white/45 font-mono mt-2">
              Video yuklersen sistem belirli karelerden yuz blendshape ornekleri cikarir.
            </p>
          </label>
        </div>

        <div className="bg-black border border-white/10 rounded-sm p-3 font-mono text-[11px] text-white/60">
          <div className="flex items-center gap-2 text-cyan-300 uppercase tracking-wider mb-1">
            <FileVideo className="w-3.5 h-3.5" />
            Durum
          </div>
          {status}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleTrain}
            disabled={samples.length < 2 || isProcessing}
            className="flex items-center gap-2 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 text-cyan-300 border border-cyan-500/40 px-3 py-2 rounded-sm text-xs font-mono uppercase tracking-wider"
          >
            <Save className="w-4 h-4" />
            Modeli Egit ve Kullan
          </button>
          <button
            onClick={handleClear}
            disabled={isProcessing || samples.length === 0}
            className="flex items-center gap-2 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-white/70 border border-white/10 px-3 py-2 rounded-sm text-xs font-mono uppercase tracking-wider"
          >
            <Trash2 className="w-4 h-4" />
            Ornekleri Temizle
          </button>
        </div>

        <div className="bg-amber-950/25 border border-amber-500/30 rounded-sm p-3 text-[10px] text-amber-100/80 font-mono uppercase tracking-wider">
          Bu sayfa veriyi bu tarayicida yerel olarak tutar. Gercek accuracy icin ayri train/validation/test ayrimi ve dis test seti gerekir.
        </div>
      </section>

      <section className="lg:col-span-5 bg-[#0A0A0A] border border-white/10 rounded-sm p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-cyan-400" />
            <h3 className="text-xs font-bold uppercase tracking-widest text-cyan-400 font-mono">Veri ve Rapor</h3>
          </div>
          <span className="text-[10px] font-mono text-white/40">{samples.length} ornek</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {sampleCounts.map((item) => (
            <div key={item.label} className="bg-black/60 border border-white/10 rounded-sm p-2">
              <span className="block text-[9px] text-white/40 font-mono uppercase tracking-wider">{labelText[item.label]}</span>
              <span className="text-cyan-300 font-bold font-mono">{item.count}</span>
            </div>
          ))}
        </div>

        <div className="bg-black border border-white/10 rounded-sm p-3 space-y-2 font-mono">
          <div className="flex justify-between text-[11px]">
            <span className="text-white/45 uppercase tracking-wider">Mini egitim skoru</span>
            <span className="text-cyan-300 font-bold">%{validation?.accuracy ?? 0}</span>
          </div>
          <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
            <div className="h-full bg-cyan-400" style={{ width: `${validation?.accuracy ?? 0}%` }} />
          </div>
          <p className="text-[10px] text-white/40 uppercase tracking-wider">
            Bu skor ayni ornekler uzerinden hesaplanan hizli kontroldur; gercek test accuracy degildir.
          </p>
        </div>

        {trainedAt && (
          <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-sm p-3 text-[10px] text-emerald-200 font-mono uppercase tracking-wider">
            Model {trainedAt} saatinde kaydedildi. Canli kamera analizi artik bu yerel modeli kullanir.
          </div>
        )}
      </section>
    </div>
  );
};
