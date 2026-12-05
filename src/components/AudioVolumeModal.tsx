import React, { useState, useEffect, useRef } from 'react';
import { X, Volume2, VolumeX, TrendingUp, TrendingDown, Wand2, Sliders, Music, Zap } from 'lucide-react';

interface AudioVolumeModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialVolume?: number;
  initialFadeIn?: number;
  initialFadeOut?: number;
  initialIsMuted?: boolean;
  initialPitch?: number;
  onSave: (params: {
    volume: number;
    fadeInSec: number;
    fadeOutSec: number;
    isMuted: boolean;
    pitchShift: number;
  }) => void;
}

export const AudioVolumeModal: React.FC<AudioVolumeModalProps> = ({
  isOpen,
  onClose,
  initialVolume = 0.75,
  initialFadeIn = 0,
  initialFadeOut = 0,
  initialIsMuted = false,
  initialPitch = 1.0,
  onSave
}) => {
  const [volume, setVolume] = useState(initialVolume);
  const [fadeInSec, setFadeInSec] = useState(initialFadeIn);
  const [fadeOutSec, setFadeOutSec] = useState(initialFadeOut);
  const [isMuted, setIsMuted] = useState(initialIsMuted);
  const [pitchShift, setPitchShift] = useState(initialPitch);

  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 120, y: 100 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ mouseX: number; mouseY: number; initialX: number; initialY: number }>({
    mouseX: 0,
    mouseY: 0,
    initialX: 120,
    initialY: 100
  });

  useEffect(() => {
    if (isOpen) {
      setVolume(initialVolume);
      setFadeInSec(initialFadeIn);
      setFadeOutSec(initialFadeOut);
      setIsMuted(initialIsMuted);
      setPitchShift(initialPitch);
    }
  }, [isOpen, initialVolume, initialFadeIn, initialFadeOut, initialIsMuted, initialPitch]);

  const handleHeaderMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).tagName === 'BUTTON' || (e.target as HTMLElement).closest('button')) return;
    setIsDragging(true);
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      initialX: position.x,
      initialY: position.y
    };
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - dragStartRef.current.mouseX;
      const dy = e.clientY - dragStartRef.current.mouseY;
      const maxX = Math.max(10, window.innerWidth - 380);
      const maxY = Math.max(10, window.innerHeight - 300);
      setPosition({
        x: Math.max(0, Math.min(maxX, dragStartRef.current.initialX + dx)),
        y: Math.max(0, Math.min(maxY, dragStartRef.current.initialY + dy))
      });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  if (!isOpen) return null;

  // Автоматическая установка нарастания и затухания
  const handleAutoFade = () => {
    setFadeInSec(2.0);
    setFadeOutSec(3.0);
  };

  const handleApply = () => {
    onSave({
      volume,
      fadeInSec,
      fadeOutSec,
      isMuted,
      pitchShift
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 pointer-events-none select-none">
      <div
        style={{
          transform: `translate3d(${position.x}px, ${position.y}px, 0)`
        }}
        className="pointer-events-auto absolute top-0 left-0 bg-[#f4f6fa] text-slate-800 border-2 border-emerald-500/80 w-full max-w-sm rounded-lg shadow-[0_12px_40px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col font-sans text-xs animate-in fade-in duration-150"
      >
        {/* Заголовок окна (WinForms / Classic Aero) */}
        <div
          onMouseDown={handleHeaderMouseDown}
          className="flex items-center justify-between px-3 py-1.5 bg-gradient-to-r from-[#d9e5f7] to-[#c7daf3] border-b border-[#a9c0e2] cursor-move shadow-xs"
          title="Зажмите левую кнопку мыши для перемещения окна"
        >
          <div className="flex items-center gap-1.5 font-bold text-slate-800 text-xs pointer-events-none">
            <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Настройка звука и громкости</span>
            <span className="text-[9.5px] font-normal text-slate-500">(Ctrl+A)</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-300 rounded text-slate-600 hover:text-black cursor-pointer transition-colors"
            title="Закрыть окно"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Тело модального окна */}
        <div className="p-3 bg-white space-y-3.5">
          {/* Регулировка громкости */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
              <span className="flex items-center gap-1">
                <Sliders className="w-3 h-3 text-emerald-600" />
                <span>Громкость воспроизведения:</span>
              </span>
              <span className="font-mono text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-300">
                {Math.round(volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-full h-1.5 bg-slate-200 rounded cursor-pointer accent-emerald-600"
            />
            <div className="flex justify-between text-[8.5px] text-slate-400 font-mono">
              <span>0% (Тихо)</span>
              <span>100% (Норма)</span>
              <span>150% (Усиление)</span>
            </div>
          </div>

          {/* Автоматическое нарастание и затухание */}
          <div className="p-2 bg-[#f8fafc] border border-slate-200 rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[10.5px] text-slate-800 flex items-center gap-1">
                <Wand2 className="w-3 h-3 text-sky-600" />
                <span>Нарастание и затухание звука:</span>
              </span>
              <button
                type="button"
                onClick={handleAutoFade}
                className="px-2 py-0.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-400 rounded text-[9px] font-bold cursor-pointer transition-all shadow-xs flex items-center gap-0.5"
                title="Автоматически установить плавный вход 2.0s и выход 3.0s"
              >
                <Zap className="w-2.5 h-2.5 fill-emerald-600 text-emerald-600" />
                <span>Авто-режим</span>
              </button>
            </div>

            {/* Нарастание (Fade In) */}
            <div className="flex items-center gap-2 text-[10px]">
              <TrendingUp className="w-3 h-3 text-sky-500 shrink-0" />
              <span className="text-slate-600 w-20">Нарастание:</span>
              <input
                type="range"
                min={0}
                max={10}
                step={0.5}
                value={fadeInSec}
                onChange={(e) => setFadeInSec(parseFloat(e.target.value))}
                className="flex-1 h-1 bg-slate-200 rounded cursor-pointer accent-sky-500"
              />
              <span className="font-mono text-slate-700 font-bold w-10 text-right">{fadeInSec.toFixed(1)}s</span>
            </div>

            {/* Затухание (Fade Out) */}
            <div className="flex items-center gap-2 text-[10px]">
              <TrendingDown className="w-3 h-3 text-amber-500 shrink-0" />
              <span className="text-slate-600 w-20">Затухание:</span>
              <input
                type="range"
                min={0}
                max={10}
                step={0.5}
                value={fadeOutSec}
                onChange={(e) => setFadeOutSec(parseFloat(e.target.value))}
                className="flex-1 h-1 bg-slate-200 rounded cursor-pointer accent-amber-500"
              />
              <span className="font-mono text-slate-700 font-bold w-10 text-right">{fadeOutSec.toFixed(1)}s</span>
            </div>
          </div>

          {/* Тональность (Pitch / PSH) */}
          <div className="flex items-center justify-between p-2 bg-[#f8fafc] border border-slate-200 rounded-lg text-[10.5px]">
            <div className="flex items-center gap-1.5 font-semibold text-slate-700">
              <span className="bg-emerald-600 text-white font-mono font-bold text-[8.5px] px-1 py-0.5 rounded">PSH</span>
              <span>Тональность трека:</span>
            </div>
            <select
              value={pitchShift}
              onChange={(e) => setPitchShift(parseFloat(e.target.value))}
              className="bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-medium text-slate-800 cursor-pointer"
            >
              <option value={1.0}>Стандартная (0)</option>
              <option value={0.94}>Глубже (-1 полутон)</option>
              <option value={0.88}>Глубокий бас (-2)</option>
              <option value={1.06}>Выше (+1 полутон)</option>
              <option value={1.12}>Высокий тембр (+2)</option>
            </select>
          </div>

          {/* Отключение звука для блока (Mute) */}
          <div className="flex items-center justify-between p-2 rounded-lg border border-slate-200 bg-slate-50">
            <div className="flex items-center gap-2">
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-rose-600" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-600" />
              )}
              <div>
                <div className="font-semibold text-slate-800 text-[10.5px]">Отключить звук для блока</div>
                <div className="text-[9px] text-slate-500">Полное выключение звука дорожки</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsMuted(prev => !prev)}
              className={`px-2.5 py-1 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                isMuted
                  ? 'bg-rose-100 text-rose-800 border-rose-400'
                  : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
              }`}
            >
              {isMuted ? 'Звук выключен ✕' : 'Включен ✓'}
            </button>
          </div>
        </div>

        {/* Футер */}
        <div className="flex items-center justify-end gap-2 px-3 py-2 bg-[#e8ecf4] border-t border-[#ccd5e2]">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-400 rounded text-slate-800 text-[11px] font-medium shadow-xs cursor-pointer transition-colors"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-4 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold shadow-xs cursor-pointer transition-colors"
          >
            Применить
          </button>
        </div>
      </div>
    </div>
  );
};
