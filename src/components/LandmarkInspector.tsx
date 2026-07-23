import React from 'react';
import { Eye, Smile, Crosshair, Sparkles, Scale } from 'lucide-react';
import { FacialLandmarkMetrics } from '../types';

interface LandmarkInspectorProps {
  metrics: FacialLandmarkMetrics;
}

export const LandmarkInspector: React.FC<LandmarkInspectorProps> = ({ metrics }) => {
  return (
    <div className="bg-[#0A0A0A] border border-white/10 rounded-sm p-5 shadow-2xl flex flex-col gap-3 font-mono">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Crosshair className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs font-bold uppercase tracking-widest text-cyan-500">
            Yüz Kas & Mikro-Vektör Telemetrisi
          </h3>
        </div>
        <span className="text-[9px] uppercase tracking-wider text-white/40">MEDIAPIPE 468 NOKTA AĞI</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
        {/* Kaş Hareketleri & Gerginlik */}
        <div className="bg-black p-2.5 rounded-sm border border-white/10">
          <span className="text-[9px] text-white/40 block uppercase tracking-wider">Kaş Gerginliği</span>
          <div className="flex items-center justify-between mt-1">
            <span className="font-bold text-white">%{metrics.eyebrowTension}</span>
            <span className="text-[9px] text-cyan-400 uppercase">{metrics.eyebrowTension > 40 ? 'ÇATMA' : 'NORMAL'}</span>
          </div>
        </div>

        {/* Göz Açıklığı */}
        <div className="bg-black p-2.5 rounded-sm border border-white/10">
          <span className="text-[9px] text-white/40 block uppercase tracking-wider">Göz Açıklık Oranı</span>
          <div className="flex items-center justify-between mt-1">
            <span className="font-bold text-white">%{metrics.eyeOpenness}</span>
            <span className="text-[9px] text-emerald-400 uppercase">{metrics.eyeOpenness > 80 ? 'GENİŞ' : 'NORMAL'}</span>
          </div>
        </div>

        {/* Bakış Yönü & Odaklanma */}
        <div className="bg-black p-2.5 rounded-sm border border-white/10">
          <span className="text-[9px] text-white/40 block uppercase tracking-wider">Göz Bebeği Odak Kilitlenmesi</span>
          <div className="flex items-center justify-between mt-1">
            <span className="font-bold text-white">{metrics.gazeDirection.split(' ')[0]}</span>
            <span className="text-[9px] text-amber-400">%{metrics.pupilFocusScore}</span>
          </div>
        </div>

        {/* Dudak & Gülümseme */}
        <div className="bg-black p-2.5 rounded-sm border border-white/10">
          <span className="text-[9px] text-white/40 block uppercase tracking-wider">Gülümseme Derecesi</span>
          <div className="flex items-center justify-between mt-1">
            <span className="font-bold text-white">%{metrics.smileDegree}</span>
            <span className="text-[9px] text-cyan-400 uppercase">{metrics.teethVisible ? 'DİŞ GÖRÜNÜYOR' : 'KAPALI'}</span>
          </div>
        </div>

        {/* Dudak Sıkılması & Çene */}
        <div className="bg-black p-2.5 rounded-sm border border-white/10">
          <span className="text-[9px] text-white/40 block uppercase tracking-wider">Dudak / Çene Sıkılığı</span>
          <div className="flex items-center justify-between mt-1">
            <span className="font-bold text-white">%{metrics.lipTightness}</span>
            <span className="text-[9px] text-rose-400">ÇENE: %{metrics.jawTightness}</span>
          </div>
        </div>

        {/* Yanak & Burun Kasları */}
        <div className="bg-black p-2.5 rounded-sm border border-white/10">
          <span className="text-[9px] text-white/40 block uppercase tracking-wider">Yanak / Burun Aktivasyonu</span>
          <div className="flex items-center justify-between mt-1">
            <span className="font-bold text-white">%{metrics.cheekMuscleActivation}</span>
            <span className="text-[9px] text-white/40">BURUN: %{metrics.noseMuscleTension}</span>
          </div>
        </div>
      </div>

      {/* Sol / Sağ Yüz Asimetrisi & Aktivasyonu */}
      <div className="bg-black p-3 rounded-sm border border-white/10 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <Scale className="w-4 h-4 text-cyan-400" />
          <div>
            <span className="font-semibold text-white uppercase text-[10px] tracking-wider">Yüz Kas Asimetrisi (Sol vs Sağ)</span>
            <p className="text-[10px] text-white/40">SOL: %{metrics.leftSideActivation} || SAĞ: %{metrics.rightSideActivation}</p>
          </div>
        </div>
        <div className="text-right">
          <span className="font-bold text-cyan-400 text-sm">FARK: %{metrics.asymmetryRatio}</span>
        </div>
      </div>
    </div>
  );
};
