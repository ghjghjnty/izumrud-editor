import React, { useState, useEffect, useRef } from 'react';
import { Volume2, TrendingUp, TrendingDown, Mic, Sparkles, X, Check, RotateCcw } from 'lucide-react';
import { AudioMixSettings, TimelineClip } from '../types';

interface AudioSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  audioMix: AudioMixSettings;
  onMusicVolumeChange: (val: number) => void;
  onVoiceVolumeChange: (val: number) => void;
  bgAudioClip?: TimelineClip | null;
  onUpdateAudioFades?: (clipId: string, fadeInSec: number, fadeOutSec: number, volume: number) => void;
  onApplyAutoFades?: () => void;
}

export const AudioSettingsModal: React.FC<AudioSettingsModalProps> = ({
  isOpen,
  onClose,
  audioMix,
  onMusicVolumeChange,
  onVoiceVolumeChange,
  bgAudioClip,
  onUpdateAudioFades,
  onApplyAutoFades
}) => {
  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 120, y: 80 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ mouseX: number; mouseY: number; initialX: number; initialY: number }>({
    mouseX: 0,
    mouseY: 0,
    initialX: 120,
    initialY: 80
  });

  const [musicVol, setMusicVol] = useState<number>(audioMix.musicVolume);
  const [voiceVol, setVoiceVol] = useState<number>(audioMix.voiceVolume);
  const [fadeIn, setFadeIn] = useState<number>(bgAudioClip?.fadeInSec || 0);
  const [fadeOut, setFadeOut] = useState<number>(bgAudioClip?.fadeOutSec || 0);
  const [voiceClarity, setVoiceClarity] = useState<boolean>(true);
  const [ducking, setDucking] = useState<boolean>(true);

  useEffect(() => {
    if (isOpen) {
      setMusicVol(audioMix.musicVolume);
      setVoiceVol(audioMix.voiceVolume);
      setFadeIn(bgAudioClip?.fadeInSec || 0);
      setFadeOut(bgAudioClip?.fadeOutSec || 0);
    }
  }, [isOpen, audioMix, bgAudioClip]);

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

  const handleApply = () => {
    onMusicVolumeChange(musicVol);
    onVoiceVolumeChange(voiceVol);
    if (bgAudioClip && onUpdateAudioFades) {
      onUpdateAudioFades(bgAudioClip.id, fadeIn, fadeOut, musicVol);
    }
    onClose();
  };

  const handleQuickAutoFades = () => {
    setFadeIn(2.0);
    setFadeOut(3.0);
    if (onApplyAutoFades) {
      onApplyAutoFades();
    } else if (bgAudioClip && onUpdateAudioFades) {
      onUpdateAudioFades(bgAudioClip.id, 2.0, 3.0, musicVol);
    }
  };

  return (
    <div className="fixed inset-0 z-50 pointer-events-none select-none">
      <div
        style={{
          transform: `translate3d(${position.x}px, ${position.y}px, 0)`
        }}
        className="pointer-events-auto absolute top-0 left-0 bg-[#f0f2f5] text-slate-800 border-2 border-[#8fa0b5] w-96 rounded-lg shadow-[0_12px_36px_rgba(0,0,0,0.55)] overflow-hidden flex flex-col font-sans text-xs animate-in fade-in duration-150"
      >
        {/* Заголовок «Работа со звуком» с перемещением за шапку */}
        <div
          onMouseDown={handleHeaderMouseDown}
          className="flex items-center justify-between px-3 py-1.5 bg-gradient-to-r from-[#d9e2ec] to-[#cbd5e1] border-b border-[#a8b5c4] cursor-move"
          title="Зажмите для перемещения окна"
        >
          <div className="flex items-center gap-1.5 font-bold text-slate-800 text-xs pointer-events-none">
            <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Работа со звуком</span>
            <span className="text-[10px] font-normal text-slate-500">(микширование и затухание)</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-300 rounded text-slate-600 hover:text-black cursor-pointer transition-colors"
            title="Закрыть"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-3 bg-white flex flex-col gap-3 max-h-[420px] overflow-y-auto">
          {/* 1. Фоновая музыка */}
          <div className="bg-[#f8fafc] border border-slate-200 rounded p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 text-[11px]">
                <Volume2 className="w-3 h-3 text-emerald-600" />
                <span>Громкость фоновой музыки</span>
              </div>
              <span className="font-mono text-emerald-700 font-bold text-[11px]">
                {Math.round(musicVol * 100)}%
              </span>
            </div>

            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={musicVol}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                setMusicVol(val);
                onMusicVolumeChange(val);
              }}
              className="w-full h-1.5 bg-slate-200 rounded cursor-pointer accent-emerald-600"
            />

            {/* Нарастание и затухание (Fade In / Fade Out) */}
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200/80">
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="flex items-center gap-1 text-slate-600">
                    <TrendingUp className="w-2.5 h-2.5 text-sky-500" />
                    Нарастание (Fade In):
                  </span>
                  <span className="font-mono text-sky-700 font-semibold">{fadeIn.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={0.5}
                  value={fadeIn}
                  onChange={(e) => setFadeIn(parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded cursor-pointer accent-sky-500"
                />
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="flex items-center gap-1 text-slate-600">
                    <TrendingDown className="w-2.5 h-2.5 text-amber-500" />
                    Затухание (Fade Out):
                  </span>
                  <span className="font-mono text-amber-700 font-semibold">{fadeOut.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={0.5}
                  value={fadeOut}
                  onChange={(e) => setFadeOut(parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded cursor-pointer accent-amber-500"
                />
              </div>
            </div>
          </div>

          {/* 2. Голосовая дорожка / Диктор */}
          <div className="bg-[#f8fafc] border border-slate-200 rounded p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 text-[11px]">
                <Mic className="w-3 h-3 text-indigo-600" />
                <span>Громкость голоса (диктор / запись)</span>
              </div>
              <span className="font-mono text-indigo-700 font-bold text-[11px]">
                {Math.round(voiceVol * 100)}%
              </span>
            </div>

            <input
              type="range"
              min={0}
              max={1.5}
              step={0.01}
              value={voiceVol}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                setVoiceVol(val);
                onVoiceVolumeChange(val);
              }}
              className="w-full h-1.5 bg-slate-200 rounded cursor-pointer accent-indigo-600"
            />

            <div className="flex items-center justify-between text-[10px] text-slate-600 pt-0.5">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={voiceClarity}
                  onChange={(e) => setVoiceClarity(e.target.checked)}
                  className="rounded text-indigo-600 accent-indigo-600 cursor-pointer"
                />
                <span>Улучшение разборчивости речи (+3dB)</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ducking}
                  onChange={(e) => setDucking(e.target.checked)}
                  className="rounded text-emerald-600 accent-emerald-600 cursor-pointer"
                />
                <span>Приглушать музыку при голосе</span>
              </label>
            </div>
          </div>

          {/* 3. Быстрая авто-настройка */}
          <button
            type="button"
            onClick={handleQuickAutoFades}
            className="w-full py-1.5 px-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-400/80 rounded text-emerald-900 font-medium text-[10.5px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-xs"
          >
            <Sparkles className="w-3 h-3 text-emerald-600" />
            <span>Автоматическая установка нарастания (2с) и затухания (3с)</span>
          </button>
        </div>

        {/* Подвал с кнопками Применить и Закрыть */}
        <div className="flex items-center justify-between px-3 py-2 bg-[#e4e8ee] border-t border-[#c6d0dc]">
          <button
            type="button"
            onClick={() => {
              setMusicVol(0.75);
              setVoiceVol(0.9);
              setFadeIn(0);
              setFadeOut(0);
              onMusicVolumeChange(0.75);
              onVoiceVolumeChange(0.9);
            }}
            className="flex items-center gap-1 px-2 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded text-slate-700 text-[10px] cursor-pointer"
            title="Сбросить громкость на стандартную"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            <span>По умолчанию</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-400 rounded text-slate-800 text-[11px] font-medium cursor-pointer"
            >
              Закрыть
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold cursor-pointer shadow-xs"
            >
              <Check className="w-3 h-3" />
              <span>Применить</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
