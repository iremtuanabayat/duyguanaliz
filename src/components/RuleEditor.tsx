import React, { useMemo, useState } from 'react';
import { Download, Plus, RotateCcw, Save, SlidersHorizontal, Sparkles, Trash2 } from 'lucide-react';
import { EmotionKey } from '../types';
import {
  calibrateRulesFromTrainingSamples,
  EmotionRuleSet,
  FeatureRule,
  loadRuleSet,
  resetRuleSet,
  saveRuleSet,
} from '../utils/emotionRuleEngine';
import { FEATURE_NAMES, TRAINABLE_EMOTIONS } from '../utils/trainableEmotionModel';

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

const cloneRules = (rules: EmotionRuleSet) => JSON.parse(JSON.stringify(rules)) as EmotionRuleSet;
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

export const RuleEditor: React.FC = () => {
  const [ruleSet, setRuleSet] = useState<EmotionRuleSet>(() => cloneRules(loadRuleSet()));
  const [selectedEmotion, setSelectedEmotion] = useState<EmotionKey>('mutluluk');
  const [status, setStatus] = useState('Kurallar hazir.');

  const activeRules = ruleSet.rules[selectedEmotion] ?? [];
  const totalRuleCount = useMemo(
    () => TRAINABLE_EMOTIONS.reduce((sum, label) => sum + (ruleSet.rules[label]?.length ?? 0), 0),
    [ruleSet]
  );

  const updateRules = (emotion: EmotionKey, updater: (rules: FeatureRule[]) => FeatureRule[]) => {
    setRuleSet((prev) => ({
      ...prev,
      rules: {
        ...prev.rules,
        [emotion]: updater(prev.rules[emotion] ?? []),
      },
    }));
  };

  const updateRule = (index: number, patch: Partial<FeatureRule>) => {
    updateRules(selectedEmotion, (rules) =>
      rules.map((rule, ruleIndex) => {
        if (ruleIndex !== index) return rule;
        const next = { ...rule, ...patch };
        return {
          ...next,
          min: Number(clamp01(next.min).toFixed(3)),
          max: Number(clamp01(next.max).toFixed(3)),
          weight: Number(Math.max(0.05, Math.min(3, next.weight)).toFixed(2)),
        };
      })
    );
  };

  const addRule = () => {
    updateRules(selectedEmotion, (rules) => [
      ...rules,
      { featureName: 'mouthSmileLeft', min: 0.2, max: 1, weight: 0.5 },
    ]);
  };

  const removeRule = (index: number) => {
    updateRules(selectedEmotion, (rules) => rules.filter((_, ruleIndex) => ruleIndex !== index));
  };

  const handleSave = () => {
    saveRuleSet(ruleSet);
    setStatus('Kurallar kaydedildi. Canli analiz artik bu esikleri kullaniyor.');
  };

  const handleReset = () => {
    resetRuleSet();
    setRuleSet(cloneRules(loadRuleSet()));
    setStatus('Varsayilan profesyonel baslangic kurallari yuklendi.');
  };

  const handleCalibrate = () => {
    const calibrated = calibrateRulesFromTrainingSamples(ruleSet);
    if (!calibrated) {
      setStatus('Kalibrasyon icin egitim sayfasinda en az birkac etiketli ornek gerekli.');
      return;
    }

    setRuleSet(calibrated);
    saveRuleSet(calibrated);
    setStatus('Esikler egitim orneklerinden kalibre edildi ve kaydedildi.');
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(ruleSet, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `affectvision-rules-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <section className="lg:col-span-4 bg-[#0A0A0A] border border-white/10 rounded-sm p-5 shadow-2xl space-y-4">
        <div className="flex items-center gap-2 border-b border-white/10 pb-3">
          <SlidersHorizontal className="w-4 h-4 text-cyan-400" />
          <h2 className="text-xs font-bold uppercase tracking-widest text-cyan-400 font-mono">Kural Ayarlama</h2>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {TRAINABLE_EMOTIONS.map((label) => (
            <button
              key={label}
              onClick={() => setSelectedEmotion(label)}
              className={`min-h-14 rounded-sm border px-2 py-2 text-left font-mono transition ${
                selectedEmotion === label
                  ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-300'
                  : 'bg-black/50 border-white/10 text-white/55 hover:text-white'
              }`}
            >
              <span className="block text-[9px] uppercase tracking-wider">{labelText[label]}</span>
              <span className="text-sm font-bold">{ruleSet.rules[label]?.length ?? 0}</span>
            </button>
          ))}
        </div>

        <div className="bg-black border border-white/10 rounded-sm p-3 font-mono text-[11px] text-white/60">
          <span className="block text-white/40 uppercase tracking-wider mb-1">Durum</span>
          {status}
        </div>

        <div className="grid grid-cols-1 gap-2">
          <button
            onClick={handleSave}
            className="flex items-center justify-center gap-2 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/40 px-3 py-2 rounded-sm text-xs font-mono uppercase tracking-wider"
          >
            <Save className="w-4 h-4" />
            Kaydet ve Kullan
          </button>
          <button
            onClick={handleCalibrate}
            className="flex items-center justify-center gap-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-3 py-2 rounded-sm text-xs font-mono uppercase tracking-wider"
          >
            <Sparkles className="w-4 h-4" />
            Egitim Verisinden Kalibre Et
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleReset}
              className="flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 text-white/70 border border-white/10 px-3 py-2 rounded-sm text-xs font-mono uppercase tracking-wider"
            >
              <RotateCcw className="w-4 h-4" />
              Sifirla
            </button>
            <button
              onClick={handleExport}
              className="flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 text-white/70 border border-white/10 px-3 py-2 rounded-sm text-xs font-mono uppercase tracking-wider"
            >
              <Download className="w-4 h-4" />
              JSON
            </button>
          </div>
        </div>

        <div className="bg-amber-950/25 border border-amber-500/30 rounded-sm p-3 text-[10px] text-amber-100/80 font-mono uppercase tracking-wider">
          Kurallar aciklanabilir karar katmanidir. Kaygi/stres skorlari klinik tani degil, yuz sinyali gostergesidir.
        </div>
      </section>

      <section className="lg:col-span-8 bg-[#0A0A0A] border border-white/10 rounded-sm p-5 shadow-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-cyan-400 font-mono">
              {labelText[selectedEmotion]} Esikleri
            </h3>
            <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mt-1">
              {totalRuleCount} toplam kural. Min/max degerleri MediaPipe blendshape skor araligidir.
            </p>
          </div>
          <button
            onClick={addRule}
            className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 px-3 py-2 rounded-sm text-xs font-mono uppercase tracking-wider"
          >
            <Plus className="w-4 h-4" />
            Kural Ekle
          </button>
        </div>

        <div className="space-y-2">
          {activeRules.map((rule, index) => (
            <div key={`${rule.featureName}-${index}`} className="grid grid-cols-1 md:grid-cols-12 gap-2 bg-black/55 border border-white/10 rounded-sm p-3">
              <label className="md:col-span-4 space-y-1">
                <span className="block text-[9px] font-mono uppercase tracking-wider text-white/40">Blendshape</span>
                <select
                  value={rule.featureName}
                  onChange={(event) => updateRule(index, { featureName: event.target.value })}
                  className="w-full bg-black border border-white/10 text-white text-xs rounded-sm px-2 py-2"
                >
                  {FEATURE_NAMES.map((feature) => (
                    <option key={feature} value={feature}>
                      {feature}
                    </option>
                  ))}
                </select>
              </label>

              <label className="md:col-span-2 space-y-1">
                <span className="block text-[9px] font-mono uppercase tracking-wider text-white/40">Min</span>
                <input
                  type="number"
                  min={0}
                  max={1}
                  step={0.01}
                  value={rule.min}
                  onChange={(event) => updateRule(index, { min: Number(event.target.value) })}
                  className="w-full bg-black border border-white/10 text-white text-xs rounded-sm px-2 py-2"
                />
              </label>

              <label className="md:col-span-2 space-y-1">
                <span className="block text-[9px] font-mono uppercase tracking-wider text-white/40">Max</span>
                <input
                  type="number"
                  min={0}
                  max={1}
                  step={0.01}
                  value={rule.max}
                  onChange={(event) => updateRule(index, { max: Number(event.target.value) })}
                  className="w-full bg-black border border-white/10 text-white text-xs rounded-sm px-2 py-2"
                />
              </label>

              <label className="md:col-span-2 space-y-1">
                <span className="block text-[9px] font-mono uppercase tracking-wider text-white/40">Agirlik</span>
                <input
                  type="number"
                  min={0.05}
                  max={3}
                  step={0.05}
                  value={rule.weight}
                  onChange={(event) => updateRule(index, { weight: Number(event.target.value) })}
                  className="w-full bg-black border border-white/10 text-white text-xs rounded-sm px-2 py-2"
                />
              </label>

              <div className="md:col-span-2 flex items-end">
                <button
                  onClick={() => removeRule(index)}
                  className="w-full flex items-center justify-center gap-2 bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 px-3 py-2 rounded-sm text-xs font-mono uppercase tracking-wider"
                >
                  <Trash2 className="w-4 h-4" />
                  Sil
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
