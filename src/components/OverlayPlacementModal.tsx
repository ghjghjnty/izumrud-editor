import React, { useState } from 'react';
import { MediaLibraryItem, OverlayPlacementConfig } from '../types';
import { Layers, X, Sparkles, Move, Clock, Maximize, Check } from 'lucide-react';

interface OverlayPlacementModalProps {
  isOpen: boolean;
  onClose: () => void;
  libraryItems: MediaLibraryItem[];
  currentTimeSec: number;
  totalDurationSec: number;
  onApplyOverlay: (
    item: MediaLibraryItem,
    startTimeSec: number,
    durationSec: number,
    config: OverlayPlacementConfig
  ) => void;
}

export const OverlayPlacementModal: React.FC<OverlayPlacementModalProps> = ({
  isOpen,
  onClose,
  libraryItems,
  currentTimeSec,
  totalDurationSec,
  onApplyOverlay
}) => {
  const overlayMediaCandidates = libraryItems.filter(
    (item) => item.type === 'overlay' || item.type === 'image'
  );

  const [selectedItemId, setSelectedItemId] = useState<string>(
    overlayMediaCandidates[0]?.id || libraryItems[0]?.id || ''
  );

  const [placementMode, setPlacementMode] = useState<'frame' | 'full-length'>('frame');
  const [startSec, setStartSec] = useState<number>(Math.round(currentTimeSec * 10) / 10);
  const [durationSec, setDurationSec] = useState<number>(10);
  const [opacity, setOpacity] = useState<number>(0.95);

  const [preset, setPreset] = useState<'top-left' | 'top-right' | 'bottom-right' | 'center' | 'fullscreen' | 'custom'>('top-left');
  const [xPercent, setXPercent] = useState<number>(5);
  const [yPercent, setYPercent] = useState<number>(6);
  const [widthPercent, setWidthPercent] = useState<number>(20);
  const [heightPercent, setHeightPercent] = useState<number>(12);

  if (!isOpen) return null;

  const handlePresetSelect = (newPreset: typeof preset) => {
    setPreset(newPreset);
    switch (newPreset) {
      case 'top-left':
        setXPercent(5);
        setYPercent(6);
        setWidthPercent(20);
        setHeightPercent(12);
        break;
      case 'top-right':
        setXPercent(75);
        setYPercent(6);
        setWidthPercent(20);
        setHeightPercent(12);
        break;
      case 'bottom-right':
        setXPercent(74);
        setYPercent(80);
        setWidthPercent(22);
        setHeightPercent(14);
        break;
      case 'center':
        setXPercent(25);
        setYPercent(25);
        setWidthPercent(50);
        setHeightPercent(50);
        break;
      case 'fullscreen':
        setXPercent(0);
        setYPercent(0);
        setWidthPercent(100);
        setHeightPercent(100);
        break;
    }
  };

  const handleSubmit = () => {
    const item = libraryItems.find((i) => i.id === selectedItemId) || overlayMediaCandidates[0];
    if (!item) return;

    const actualStart = placementMode === 'full-length' ? 0 : startSec;
    const actualDuration = placementMode === 'full-length' ? totalDurationSec : durationSec;

    const config: OverlayPlacementConfig = {
      mode: placementMode,
      xPercent,
      yPercent,
      widthPercent,
      heightPercent,
      opacity,
      preset,
      title: item.name
    };

    onApplyOverlay(item, actualStart, actualDuration, config);
    onClose();
  };

  const selectedItem = libraryItems.find((i) => i.id === selectedItemId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 select-none">
      <div className="bg-[#1e222b] border border-slate-700 w-full max-w-xl rounded-xl shadow-2xl p-5 text-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm">
                Накладывание и позиционирование фото/логотипа
              </h3>
              <p className="text-[11px] text-slate-400">
                Размещение на выбранном кадре или на всю длину видео
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="py-3.5 space-y-4 text-xs">
          {/* 1. Выбор изображения */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">
              1. Выберите изображение оверлея:
            </label>
            <div className="grid grid-cols-4 gap-2 max-h-28 overflow-y-auto p-1 bg-slate-900/60 rounded-lg border border-slate-700">
              {overlayMediaCandidates.length === 0 ? (
                <div className="col-span-4 p-2 text-center text-slate-400 text-[11px]">
                  Нет изображений в библиотеке. Загрузите фото во вкладке «Фото/Видео».
                </div>
              ) : (
                overlayMediaCandidates.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedItemId(item.id)}
                    className={`p-1 rounded border transition-all cursor-pointer flex flex-col items-center gap-1 ${
                      selectedItemId === item.id
                        ? 'bg-indigo-600/30 border-indigo-500 ring-1 ring-indigo-400'
                        : 'bg-slate-800/60 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    <div className="w-full h-12 bg-black rounded overflow-hidden flex items-center justify-center">
                      <img src={item.thumbnailUrl} alt={item.name} className="w-full h-full object-cover" />
                    </div>
                    <span className="text-[10px] text-slate-300 truncate w-full text-center">
                      {item.name}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 2. Режим наложения: На кадре или На всю длину */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">
              2. Режим хронометража:
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPlacementMode('frame')}
                className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                  placementMode === 'frame'
                    ? 'bg-indigo-600/30 border-indigo-500 text-white'
                    : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" />
                  <span>На выбранном кадре / отрезке</span>
                </div>
                <span className="text-[10px] text-slate-400">
                  Появляется на текущей секунде ({startSec}s) на заданную длительность
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPlacementMode('full-length')}
                className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                  placementMode === 'full-length'
                    ? 'bg-indigo-600/30 border-indigo-500 text-white'
                    : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <Maximize className="w-3.5 h-3.5 text-emerald-400" />
                  <span>На всю длину видеофайла</span>
                </div>
                <span className="text-[10px] text-slate-400">
                  Постоянный водяной знак от 0:00 до конца видео ({totalDurationSec.toFixed(1)}s)
                </span>
              </button>
            </div>

            {placementMode === 'frame' && (
              <div className="grid grid-cols-2 gap-3 mt-2 p-2.5 bg-slate-900/50 rounded-lg border border-slate-800">
                <div>
                  <span className="text-slate-400 text-[10px]">Начало появления (сек):</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max={totalDurationSec}
                    value={startSec}
                    onChange={(e) => setStartSec(parseFloat(e.target.value) || 0)}
                    className="w-full mt-1 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
                  />
                </div>
                <div>
                  <span className="text-slate-400 text-[10px]">Длительность показа (сек):</span>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max={totalDurationSec}
                    value={durationSec}
                    onChange={(e) => setDurationSec(parseFloat(e.target.value) || 5)}
                    className="w-full mt-1 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 3. Позиционирование на экране */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">
              3. Расположение на экране:
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'top-left', label: 'Верхний левый (HITS)' },
                { id: 'top-right', label: 'Верхний правый (Логотип)' },
                { id: 'bottom-right', label: 'Нижний правый' },
                { id: 'center', label: 'Центр (PIP)' },
                { id: 'fullscreen', label: 'На весь экран' }
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePresetSelect(p.id as typeof preset)}
                  className={`px-2.5 py-1 rounded text-[11px] border cursor-pointer transition-colors ${
                    preset === p.id
                      ? 'bg-indigo-600 text-white border-indigo-500 font-semibold'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Прозрачность */}
            <div className="flex items-center justify-between mt-2.5 px-2 py-1 bg-slate-900/40 rounded border border-slate-800">
              <span className="text-slate-400 text-[11px]">Прозрачность оверлея:</span>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0.2"
                  max="1.0"
                  step="0.05"
                  value={opacity}
                  onChange={(e) => setOpacity(parseFloat(e.target.value))}
                  className="w-24 accent-indigo-500"
                />
                <span className="font-mono text-[11px] text-slate-300 w-10 text-right">
                  {Math.round(opacity * 100)}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 pt-3 border-t border-slate-700">
          <button
            onClick={onClose}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs cursor-pointer"
          >
            Отмена
          </button>
          <button
            onClick={handleSubmit}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-semibold shadow-md transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Применить на таймлайн</span>
          </button>
        </div>
      </div>
    </div>
  );
};
