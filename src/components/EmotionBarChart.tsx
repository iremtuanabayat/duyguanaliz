import React from 'react';
import { AlertTriangle, BarChart3, ShieldCheck } from 'lucide-react';
import { AnalysisQuality, EmotionScores } from '../types';

interface EmotionBarChartProps {
  emotions: EmotionScores;
  confidence: number;
  quality: AnalysisQuality;
}

const EMOTION_ITEMS: { key: keyof EmotionScores; label: string; bgColor: string }[] = [
  { key: 'mutluluk', label: 'Mutluluk', bgColor: 'bg-emerald-500' },
  { key: 'uzuntu', label: 'Uzuntu', bgColor: 'bg-blue-500' },
  { key: 'ofke', label: 'Ofke', bgColor: 'bg-red-500' },
  { key: 'korku', label: 'Korku', bgColor: 'bg-purple-500' },
  { key: 'saskinlik', label: 'Saskinlik', bgColor: 'bg-yellow-500' },
  { key: 'tiksinme', label: 'Tiksinme', bgColor: 'bg-lime-500' },
  { key: 'kaygi', label: 'Kaygi', bgColor: 'bg-orange-500' },
  { key: 'stres', label: 'Stres', bgColor: 'bg-rose-500' },
  { key: 'notr', label: 'Notr', bgColor: 'bg-slate-400' },
];

export const EmotionBarChart: React.FC<EmotionBarChartProps> = ({ emotions, confidence, quality }) => {
  const confidenceLabel = confidence >= 70 ? 'YUKSEK' : confidence >= 40 ? 'ORTA' : 'DUSUK';

  return (
    <div className="bg-[#0A0A0A] border border-white/10 rounded-sm p-5 shadow-2xl flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs font-bold uppercase tracking-widest text-cyan-500 font-mono">
            Anlik Duygu Olasilik Matrisi
          </h3>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 px-2.5 py-1 rounded-sm font-mono uppercase tracking-wider">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>GUVEN: %{confidence} / {confidenceLabel}</span>
        </div>
      </div>

      <div className="bg-black/50 border border-white/10 p-2 rounded-sm text-[10px] font-mono uppercase tracking-wider text-white/55">
        <div className="flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
          <p>
            {quality.source === 'mediapipe'
              ? 'Skorlar MediaPipe yuz blendshape sinyallerinden turetilen olasilikli gorsel ipuclaridir; klinik tani veya kesin duygu yargisi degildir.'
              : 'Simulasyon/no-face modunda skorlar dogrulama amacli kullanilamaz.'}
          </p>
        </div>
      </div>

      <div className="space-y-2.5 pt-1">
        {EMOTION_ITEMS.map((item) => {
          const val = emotions[item.key] || 0;
          const isHigh = val > 40;
          return (
            <div key={item.key} className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className={`uppercase tracking-wider ${isHigh ? 'text-white font-semibold' : 'text-white/50'}`}>
                  {item.label}
                </span>
                <span className={`font-bold ${isHigh ? 'text-cyan-400' : 'text-white/60'}`}>{val}%</span>
              </div>
              <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden border border-white/5">
                <div
                  className={`h-full transition-all duration-300 ${
                    item.key === 'mutluluk'
                      ? 'bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.8)]'
                      : item.key === 'stres' || item.key === 'kaygi'
                        ? 'bg-orange-500'
                        : item.key === 'ofke'
                          ? 'bg-red-500'
                          : item.bgColor
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, val))}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
