import React from 'react';
import { Eye, Clock, Zap, Activity, AlertTriangle } from 'lucide-react';
import { BehaviorMetrics, BehaviorState } from '../types';

interface BehaviorAnalysisProps {
  stats: BehaviorMetrics;
}

const BEHAVIOR_BADGES: Record<BehaviorState, { label: string; color: string; desc: string }> = {
  rahat: { label: 'RAHAT (Relaxed)', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40', desc: 'Sakin ve dengeli duygu durumu' },
  gergin: { label: 'GERGİN (Tense)', color: 'bg-rose-500/20 text-rose-300 border-rose-500/40', desc: 'Çene/kaş kaslarında yüksek gerilim' },
  dikkatli: { label: 'DİKKATLİ (Attentive)', color: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40', desc: 'Kameraya odaklı, aktif izleme' },
  sikilmis: { label: 'SIKILMIŞ (Bored)', color: 'bg-slate-500/20 text-slate-300 border-slate-500/40', desc: 'Düşük göz teması ve mimik aktivitesi' },
  heyecanli: { label: 'HEYECANLI (Excited)', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40', desc: 'Göz genişlemesi ve dinamik mimik' },
  kaygili: { label: 'KAYGILI (Anxious)', color: 'bg-orange-500/20 text-orange-300 border-orange-500/40', desc: 'Hızlı göz kırpma ve dudak büzüşmesi' },
  sinirli: { label: 'SİNİRLİ (Irritated)', color: 'bg-red-500/20 text-red-300 border-red-500/40', desc: 'Kaş çatma ve sert bakış kilitlenmesi' },
  mutlu: { label: 'MUTLU (Happy)', color: 'bg-teal-500/20 text-teal-300 border-teal-500/40', desc: 'Gülümseme ve yanak kas aktivasyonu' },
  odaklanmis: { label: 'ODAKLANMIŞ (Focused)', color: 'bg-blue-500/20 text-blue-300 border-blue-500/40', desc: 'Uzun süreli sürekli göz teması' },
};

export const BehaviorAnalysis: React.FC<BehaviorAnalysisProps> = ({ stats }) => {
  const badge = BEHAVIOR_BADGES[stats.behaviorState] || BEHAVIOR_BADGES.rahat;

  return (
    <div className="bg-[#0A0A0A] border border-white/10 rounded-sm p-5 shadow-2xl flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs font-bold uppercase tracking-widest text-cyan-500 font-mono">
            10 Sn. Zaman Dilimlik Davranışsal Durum
          </h3>
        </div>
        <span className="text-[9px] uppercase tracking-widest font-mono px-2 py-0.5 rounded-sm bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
          Kayan Pencere
        </span>
      </div>

      {/* Primary Behavior State Display */}
      <div className="bg-black p-3.5 rounded-sm border border-white/10 flex items-center justify-between">
        <div>
          <span className="text-[9px] text-white/40 block font-mono uppercase tracking-wider">Birincil Durum</span>
          <span className="inline-block mt-1 font-bold font-mono text-sm uppercase px-2.5 py-1 rounded-sm border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.2)]">
            {badge.label}
          </span>
          <p className="text-[10px] font-mono text-white/50 mt-1.5">{badge.desc}</p>
        </div>
        <div className="text-right font-mono">
          <span className="text-[9px] text-white/40 block uppercase tracking-wider">Göz Teması / Kilitlenme</span>
          <span className="text-base font-bold text-cyan-400">%{stats.eyeContactRatio}</span>
        </div>
      </div>

      {/* Temporal Signal Waveform Mockup */}
      <div className="px-3 py-2 border border-white/5 bg-white/[0.02] rounded-sm">
        <div className="flex justify-between text-[9px] font-mono text-white/40 uppercase mb-1">
          <span>Zamana Göre Sinyal Yoğunluğu</span>
          <span className="text-cyan-400">30 FPS Akış</span>
        </div>
        <div className="flex items-end gap-1 h-8">
          <div className="flex-1 bg-cyan-500/20 h-[40%] rounded-t-xs" />
          <div className="flex-1 bg-cyan-500/40 h-[60%] rounded-t-xs" />
          <div className="flex-1 bg-cyan-500/80 h-[85%] rounded-t-xs animate-pulse shadow-[0_0_6px_cyan]" />
          <div className="flex-1 bg-cyan-500/30 h-[50%] rounded-t-xs" />
          <div className="flex-1 bg-cyan-500/10 h-[25%] rounded-t-xs" />
          <div className="flex-1 bg-cyan-500/90 h-[95%] rounded-t-xs" />
          <div className="flex-1 bg-cyan-500/30 h-[35%] rounded-t-xs" />
        </div>
      </div>

      {/* Prolonged Gaze Alert Banner */}
      {stats.gazeDurationSec > 3.0 && (
        <div className="bg-amber-950/40 border border-amber-500/40 p-2.5 rounded-sm flex items-center gap-2 text-amber-200 text-xs font-mono">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <div>
            <p className="font-bold text-amber-300 text-[11px] uppercase tracking-wider">
              SÜREKLİ BAKIŞ KİLİTLENMESİ ({stats.gazeDurationSec}s)
            </p>
            <p className="text-[10px] text-amber-400/80">Kameraya kesintisiz doğrudan odaklanma tespit edildi.</p>
          </div>
        </div>
      )}

      {/* Grid Indicators */}
      <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
        <div className="bg-black p-2.5 rounded-sm border border-white/10">
          <div className="flex items-center justify-between text-white/50 mb-1">
            <span className="flex items-center gap-1 uppercase text-[10px]">
              <Zap className="w-3 h-3 text-rose-400" />
              Stres Skoru
            </span>
            <span className="font-bold text-rose-400">%{stats.stressScore}</span>
          </div>
          <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden">
            <div className="bg-rose-500 h-full" style={{ width: `${stats.stressScore}%` }} />
          </div>
        </div>

        <div className="bg-black p-2.5 rounded-sm border border-white/10">
          <div className="flex items-center justify-between text-white/50 mb-1">
            <span className="flex items-center gap-1 uppercase text-[10px]">
              <Clock className="w-3 h-3 text-orange-400" />
              Kaygı Skoru
            </span>
            <span className="font-bold text-orange-400">%{stats.anxietyScore}</span>
          </div>
          <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden">
            <div className="bg-orange-500 h-full" style={{ width: `${stats.anxietyScore}%` }} />
          </div>
        </div>

        <div className="bg-black p-2.5 rounded-sm border border-white/10">
          <div className="flex items-center justify-between text-white/50">
            <span className="flex items-center gap-1 uppercase text-[10px]">
              <Eye className="w-3 h-3 text-cyan-400" />
              Göz Kırpma Hızı
            </span>
            <span className="font-bold text-white">{stats.blinkRate} BPM</span>
          </div>
        </div>

        <div className="bg-black p-2.5 rounded-sm border border-white/10">
          <div className="flex items-center justify-between text-white/50">
            <span className="flex items-center gap-1 uppercase text-[10px]">
              <Activity className="w-3 h-3 text-emerald-400" />
              Mikro Olaylar
            </span>
            <span className="font-bold text-emerald-400">{stats.microExpressionCount}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
