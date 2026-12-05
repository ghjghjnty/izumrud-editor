import React from 'react';
import { Minus, Maximize2, Minimize2, X, Code2, Download, Gem } from 'lucide-react';

interface WinFormsHeaderProps {
  onOpenCodeViewer: () => void;
  onDownloadSolutionZip: () => void;
  projectName?: string;
  isMaximized: boolean;
  onToggleMaximize: () => void;
}

export const WinFormsHeader: React.FC<WinFormsHeaderProps> = ({
  onOpenCodeViewer,
  onDownloadSolutionZip,
  projectName = 'lastproject.bmc',
  isMaximized,
  onToggleMaximize
}) => {
  return (
    <div className="select-none flex flex-col border-b border-[#a0a5ad] bg-[#e6fdf6] text-[#1c2430]">
      {/* Windows Classic / Aero Style Title Bar */}
      <div className="flex items-center justify-between px-2.5 py-1 bg-gradient-to-b from-[#d1fdf0] to-[#a0e8d3] border-b border-[#84d6bf] text-xs font-sans shadow-sm">
        <div className="flex items-center gap-2 font-medium text-slate-800">
          <div className="w-4 h-4 rounded bg-white flex items-center justify-center shadow-xs animate-pulse">
            <Gem className="w-2.5 h-2.5 text-emerald-500" />
          </div>
          <span className="font-semibold">Изумруд - видеоредактор 1.0</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onOpenCodeViewer}
            className="flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded shadow-xs transition-colors cursor-pointer"
            title="Просмотреть исходный код C# (Form1.cs, Designer, MediaEngine)"
          >
            <Code2 className="w-3 h-3" />
            <span>C# Код</span>
          </button>
          
          <button
            onClick={onDownloadSolutionZip}
            className="flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded shadow-xs transition-colors cursor-pointer"
            title="Скачать готовый Visual Studio .sln проект в zip архиве"
          >
            <Download className="w-3 h-3" />
            <span>.ZIP</span>
          </button>

          {/* ТРЕБОВАНИЕ 4: Кнопка развернуть сделана строго по размеру с теми тремя кнопками окна в одной полосе, без перекрытий */}
          <div className="flex items-center ml-2 border border-[#8ea6c7] rounded overflow-hidden shadow-xs h-5">
            <button
              type="button"
              className="w-6 h-full bg-[#e4eefb] hover:bg-[#c9ddf5] text-slate-700 text-[10px] flex items-center justify-center border-r border-[#8ea6c7] cursor-pointer"
              title="Свернуть"
            >
              <Minus className="w-2.5 h-2.5" />
            </button>
            <button
              type="button"
              onClick={onToggleMaximize}
              className="w-6 h-full bg-[#e4eefb] hover:bg-[#c9ddf5] text-slate-700 text-[10px] flex items-center justify-center border-r border-[#8ea6c7] cursor-pointer"
              title={isMaximized ? "Восстановить окно" : "Развернуть окно"}
            >
              {isMaximized ? <Minimize2 className="w-2.5 h-2.5" /> : <Maximize2 className="w-2.5 h-2.5" />}
            </button>
            <button
              type="button"
              className="w-6 h-full bg-[#e4eefb] hover:bg-rose-500 hover:text-white text-slate-700 text-[10px] flex items-center justify-center cursor-pointer transition-colors"
              title="Закрыть"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main WinForms Menu Strip */}
      <div className="flex items-center px-1.5 py-0.5 bg-[#f5f6f8] text-[11px] text-slate-700 border-b border-[#c8cfd9] gap-2">
        <span className="hover:bg-[#e4ebf5] px-1.5 py-0.5 rounded cursor-pointer">Файл</span>
        <span className="hover:bg-[#e4ebf5] px-1.5 py-0.5 rounded cursor-pointer">Правка</span>
        <span className="hover:bg-[#e4ebf5] px-1.5 py-0.5 rounded cursor-pointer">Вид</span>
        <span className="hover:bg-[#e4ebf5] px-1.5 py-0.5 rounded cursor-pointer">Проект</span>
        <span className="hover:bg-[#e4ebf5] px-1.5 py-0.5 rounded cursor-pointer">Клип</span>
        <span className="hover:bg-[#e4ebf5] px-1.5 py-0.5 rounded cursor-pointer">Таймлайн</span>
        <span className="hover:bg-[#e4ebf5] px-1.5 py-0.5 rounded cursor-pointer">Справка</span>
      </div>
    </div>
  );
};
