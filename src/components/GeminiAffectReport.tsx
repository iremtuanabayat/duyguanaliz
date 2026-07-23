import React, { useState } from 'react';
import { Brain, Sparkles, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { EmotionScores, BehaviorMetrics, FacialLandmarkMetrics, HeadPose } from '../types';

interface GeminiAffectReportProps {
  emotions: EmotionScores;
  behaviorStats: BehaviorMetrics;
  landmarksSummary: FacialLandmarkMetrics;
  headPose: HeadPose;
  getSnapshotBase64: () => string | null;
}

export const GeminiAffectReport: React.FC<GeminiAffectReportProps> = ({
  emotions,
  behaviorStats,
  landmarksSummary,
  headPose,
  getSnapshotBase64,
}) => {
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generateReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const snapshot = getSnapshotBase64();
      const res = await fetch('/api/gemini/analyze-affect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emotions,
          behaviorStats,
          landmarksSummary,
          headPose,
          imageBase64: snapshot,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Yapay Zekâ analizi sırasında sunucu hatası oluştu.');
      }

      setReport(data.report);
    } catch (err: any) {
      setError(err.message || 'Analiz raporu alınamadı.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#0A0A0A] border border-white/10 rounded-sm p-5 text-slate-100 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Brain className="w-5 h-5 text-cyan-400" />
          <h3 className="text-xs font-bold uppercase tracking-widest text-cyan-500 font-mono">
            Yapay Zekâ Nöropsikolojik Duygu Sentezi
          </h3>
          <span className="text-[9px] bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 px-2 py-0.5 rounded-sm font-mono uppercase">
            Gemini 3.6 Flash
          </span>
        </div>
        <button
          onClick={generateReport}
          disabled={loading}
          className="flex items-center gap-2 bg-cyan-500 hover:bg-cyan-400 text-black font-bold font-mono text-[11px] uppercase tracking-wider px-4 py-2 rounded-sm shadow-[0_0_15px_rgba(6,182,212,0.4)] transition disabled:opacity-50 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-black" />
              Duygu Vektörleri Analiz Ediliyor...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              {report ? 'RAPORU YENİLE' : 'AI NÖROPSİKOLOJİK RAPOR OLUŞTUR'}
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3.5 mb-3 bg-red-950/40 border border-red-500/30 rounded-sm text-red-200 text-xs font-mono uppercase">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-red-300">Sentez Motoru Hatası</p>
            <p className="mt-0.5 text-red-400/80">{error}</p>
          </div>
        </div>
      )}

      {report ? (
        <div className="bg-black border border-white/10 rounded-sm p-4 text-xs text-slate-200 leading-relaxed max-h-80 overflow-y-auto space-y-3 font-mono">
          {report.split('\n').map((line, idx) => {
            if (line.startsWith('#')) {
              return (
                <h4 key={idx} className="text-xs font-bold text-cyan-400 pt-2 pb-1 border-b border-white/10 uppercase tracking-widest">
                  {line.replace(/^#+\s*/, '')}
                </h4>
              );
            }
            if (line.startsWith('-') || line.startsWith('*')) {
              return (
                <li key={idx} className="ml-4 list-disc text-white/80">
                  {line.replace(/^[-*]\s*/, '')}
                </li>
              );
            }
            return line ? <p key={idx}>{line}</p> : null;
          })}
        </div>
      ) : (
        <div className="text-center py-6 border border-dashed border-white/10 rounded-sm bg-black/40 font-mono">
          <Brain className="w-8 h-8 text-cyan-500/40 mx-auto mb-2" />
          <p className="text-xs text-white/70 font-semibold uppercase tracking-wider">
            Canlı video akışından yüz mesh ve mikro-mimik verileri toplanıyor...
          </p>
          <p className="text-[10px] text-white/40 mt-1 uppercase">
            Derin psikolojik duygu sentezi oluşturmak için "AI NÖROPSİKOLOJİK RAPOR OLUŞTUR" butonuna basın.
          </p>
        </div>
      )}
    </div>
  );
};
