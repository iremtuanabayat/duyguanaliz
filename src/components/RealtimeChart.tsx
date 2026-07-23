import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { HistoryPoint } from '../types';
import { TrendingUp } from 'lucide-react';

interface RealtimeChartProps {
  history: HistoryPoint[];
}

export const RealtimeChart: React.FC<RealtimeChartProps> = ({ history }) => {
  return (
    <div className="bg-[#0A0A0A] border border-white/10 rounded-sm p-5 shadow-2xl flex flex-col gap-3 font-mono">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs font-bold uppercase tracking-widest text-cyan-500">
            Gerçek Zamanlı Duygu Değişim Grafiği
          </h3>
        </div>
        <span className="text-[9px] uppercase tracking-wider text-white/40">X: ZAMAN AKIŞI | Y: DUYGU SKORU (%)</span>
      </div>

      {/* Recharts Chart */}
      <div className="h-64 w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={history} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#222222" />
            <XAxis dataKey="time" stroke="#555555" tick={{ fontSize: 9, fontFamily: 'monospace' }} />
            <YAxis domain={[0, 100]} stroke="#555555" tick={{ fontSize: 9, fontFamily: 'monospace' }} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#050505',
                borderColor: '#06b6d4',
                borderRadius: '2px',
                fontSize: '11px',
                fontFamily: 'monospace',
                color: '#e0e0e0',
                boxShadow: '0 0 10px rgba(6,182,212,0.3)',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace', paddingTop: '8px' }} />
            <Line type="monotone" dataKey="mutluluk" name="MUTLULUK" stroke="#06b6d4" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="stres" name="STRES" stroke="#f97316" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="kaygi" name="KAYGI" stroke="#fbbf24" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="ofke" name="ÖFKE" stroke="#ef4444" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="saskinlik" name="ŞAŞKINLIK" stroke="#10b981" strokeWidth={1.5} dot={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="notr" name="NÖTR" stroke="#666666" strokeWidth={1} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
