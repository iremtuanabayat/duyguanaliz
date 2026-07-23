import React from 'react';
import { Compass, RotateCcw } from 'lucide-react';
import { HeadPose } from '../types';

interface HeadPoseCardProps {
  pose: HeadPose;
}

export const HeadPoseCard: React.FC<HeadPoseCardProps> = ({ pose }) => {
  return (
    <div className="bg-[#0A0A0A] border border-white/10 rounded-sm p-5 shadow-2xl flex flex-col gap-3 font-mono">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs font-bold uppercase tracking-widest text-cyan-500">
            3D Baş Açısı & Vektör Analizi (PnP)
          </h3>
        </div>
        <span className="text-[9px] uppercase tracking-wider text-white/40">SOLVEPNP AÇI DERECE</span>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="bg-black p-3 rounded-sm border border-white/10">
          <span className="text-[9px] text-white/40 block uppercase tracking-wider">PITCH</span>
          <span className="text-sm font-bold text-rose-400 mt-1 block">{pose.pitch}°</span>
          <span className="text-[9px] text-white/40 uppercase">{pose.pitch > 0 ? 'YUKARI' : 'AŞAĞI'}</span>
        </div>

        <div className="bg-black p-3 rounded-sm border border-white/10">
          <span className="text-[9px] text-white/40 block uppercase tracking-wider">YAW</span>
          <span className="text-sm font-bold text-emerald-400 mt-1 block">{pose.yaw}°</span>
          <span className="text-[9px] text-white/40 uppercase">{pose.yaw > 0 ? 'SAĞ' : 'SOL'}</span>
        </div>

        <div className="bg-black p-3 rounded-sm border border-white/10">
          <span className="text-[9px] text-white/40 block uppercase tracking-wider">ROLL</span>
          <span className="text-sm font-bold text-cyan-400 mt-1 block">{pose.roll}°</span>
          <span className="text-[9px] text-white/40 uppercase">{pose.roll > 0 ? 'SAĞA EĞİK' : 'SOLA EĞİK'}</span>
        </div>
      </div>
    </div>
  );
};
