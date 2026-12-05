import React from 'react';
import { Film, HardDrive, CheckCircle2 } from 'lucide-react';

interface StatusStripProps {
  totalDurationSec: number;
  clipsCount: number;
}

export const StatusStrip: React.FC<StatusStripProps> = ({
  totalDurationSec,
  clipsCount
}) => {
  const m = Math.floor(totalDurationSec / 60);
  const s = Math.floor(totalDurationSec % 60);
  const formattedTime = `${m > 0 ? `${m}m ` : ''}${s}s`;

  return (
    <div className="flex items-center justify-between px-3 py-1 bg-[#eceff4] border-t border-[#bdc4ce] text-slate-700 text-[11px] select-none">
      <div className="flex items-center gap-3">
        <button className="hover:text-indigo-600 font-medium cursor-pointer">
          О проекте
        </button>
        <div className="w-[1px] h-3 bg-slate-300" />
        <span>Клипов: <strong className="font-semibold text-slate-900">{clipsCount}</strong></span>
        <div className="w-[1px] h-3 bg-slate-300" />
        <span>Общее время: <strong className="font-semibold text-slate-900">{formattedTime}</strong></span>
        <div className="w-[1px] h-3 bg-slate-300" />
        <span>Разрешение проекта: <strong className="font-semibold text-slate-900">1920x1080</strong> (16:9)</span>
      </div>

      <div className="flex items-center gap-2 text-slate-500">
        <span className="flex items-center gap-1 text-emerald-700 font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>Windows.Media.Editing API Ready</span>
        </span>
        <div className="w-[1px] h-3 bg-slate-300" />
        <span className="bg-[#dbe3ee] px-1.5 py-0.5 rounded text-[10px] font-mono text-slate-700 font-bold">
          .NET 8 WinForms
        </span>
      </div>
    </div>
  );
};
