import React, { useState, useRef, useEffect } from 'react';
import { 
  Film, Zap, Layers, Scissors, Trash2, ZoomIn, ZoomOut, 
  ChevronDown, Check, Volume2, VolumeX, Undo2, Redo2, 
  Activity, Sliders, Mic, Sparkles, Wind
} from 'lucide-react';
import { VideoResolutionConfig, AVAILABLE_RESOLUTIONS } from '../types';

interface TimelineToolbarProps {
  currentResolution: VideoResolutionConfig;
  onSelectResolution: (res: VideoResolutionConfig) => void;
  onExport: () => void;
  isExporting?: boolean;
  onAutoFitPhotosToAudio: () => void;
  onAddOverlayClip: () => void;
  onOpenTextParams: () => void;
  onOpenScrollingText: () => void;
  onSplitClip: () => void;
  onDeleteSelectedClip: () => void;
  hasSelectedClip: boolean;
  zoomLevel: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  // Новые функции работы со звуком, голосом и отменой/повтором
  onOpenAudioVolume?: () => void;
  onOpenVoiceSettings?: () => void;
  onToggleMuteBlock?: () => void;
  onApplyDenoiseNormalize?: () => void;
  onOpenPitchShift?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  isBlockMuted?: boolean;
}

export const TimelineToolbar: React.FC<TimelineToolbarProps> = ({
  currentResolution,
  onSelectResolution,
  onExport,
  isExporting = false,
  onAutoFitPhotosToAudio,
  onAddOverlayClip,
  onOpenTextParams,
  onOpenScrollingText,
  onSplitClip,
  onDeleteSelectedClip,
  hasSelectedClip,
  zoomLevel,
  onZoomIn,
  onZoomOut,
  onOpenAudioVolume,
  onOpenVoiceSettings,
  onToggleMuteBlock,
  onApplyDenoiseNormalize,
  onOpenPitchShift,
  onUndo,
  onRedo,
  canUndo = true,
  canRedo = false,
  isBlockMuted = false
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isExportHovered, setIsExportHovered] = useState(false);
  const [isTextDropdownOpen, setIsTextDropdownOpen] = useState(false);
  const [isSoundDropdownOpen, setIsSoundDropdownOpen] = useState(false);
  const [isVoiceDropdownOpen, setIsVoiceDropdownOpen] = useState(false);
  const [isSoundHovered, setIsSoundHovered] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const textDropdownRef = useRef<HTMLDivElement>(null);
  const soundDropdownRef = useRef<HTMLDivElement>(null);
  const voiceDropdownRef = useRef<HTMLDivElement>(null);

  // Закрытие выпадающих меню при клике снаружи
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setIsDropdownOpen(false);
      }
      if (textDropdownRef.current && !textDropdownRef.current.contains(target)) {
        setIsTextDropdownOpen(false);
      }
      if (soundDropdownRef.current && !soundDropdownRef.current.contains(target)) {
        setIsSoundDropdownOpen(false);
      }
      if (voiceDropdownRef.current && !voiceDropdownRef.current.contains(target)) {
        setIsVoiceDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Хоткей Ctrl+A для быстрого вызова окна настройки громкости (из скриншота пользователя)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A' || e.key === 'ф' || e.key === 'Ф')) {
        e.preventDefault();
        onOpenAudioVolume?.();
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z' || e.key === 'я' || e.key === 'Я')) {
        if (!e.shiftKey) {
          e.preventDefault();
          onUndo?.();
        } else {
          e.preventDefault();
          onRedo?.();
        }
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y' || e.key === 'н' || e.key === 'Н')) {
        e.preventDefault();
        onRedo?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onOpenAudioVolume, onUndo, onRedo]);

  // Стиль подсветки кнопок слегка изумрудным цветом (чуть поярче, чем сейчас)
  const emeraldBtnClass = "bg-[#d1fae5] hover:bg-[#a7f3d0] active:bg-[#6ee7b7] border border-[#10b981] text-emerald-950 shadow-[0_0_8px_rgba(16,185,129,0.5)] transition-all";

  return (
    <div className="h-7 min-h-[28px] max-h-[28px] flex items-center justify-between px-2 bg-[#e8ecf3] border-t border-b border-[#bcc4d0] select-none text-[10px]">
      <div className="flex items-center gap-1">
        
        {/* Выбор формата и разрешения */}
        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setIsDropdownOpen(prev => !prev)}
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-semibold cursor-pointer group ${emeraldBtnClass}`}
            title="Формат и разрешение видео проекта"
          >
            <Film className="w-3 h-3 text-emerald-700" />
            <span>{currentResolution.label}</span>
            <ChevronDown className="w-2.5 h-2.5 text-emerald-800" />
          </button>

          {isDropdownOpen && (
            <div className="absolute top-full left-0 mt-1 z-50 bg-[#1e232d] text-slate-200 border border-emerald-500/60 rounded shadow-2xl p-1.5 min-w-[270px] flex flex-col gap-1 backdrop-blur-md animate-in fade-in zoom-in-95 duration-100">
              <div className="text-[8.5px] font-bold text-emerald-400 px-1.5 py-0.5 border-b border-slate-700/80 uppercase tracking-wider flex items-center justify-between">
                <span>Формат и разрешение:</span>
                <span className="text-[8px] font-normal text-slate-400">25 fps</span>
              </div>
              {AVAILABLE_RESOLUTIONS.map(res => {
                const isActive = currentResolution.id === res.id;
                return (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => {
                      onSelectResolution(res);
                      setIsDropdownOpen(false);
                    }}
                    className={`flex items-center justify-between px-2 py-1.5 rounded text-[9.5px] font-medium transition-colors cursor-pointer text-left ${
                      isActive
                        ? 'bg-emerald-600/30 text-emerald-300 font-bold border border-emerald-500/60'
                        : 'hover:bg-slate-700/60 hover:text-white text-slate-200'
                    }`}
                  >
                    <span className="flex-1 pr-2">{res.description}</span>
                    {isActive && (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Красная кнопка «Сохранить» */}
        <div className="relative">
          <button
            onClick={onExport}
            onMouseEnter={() => setIsExportHovered(true)}
            onMouseLeave={() => setIsExportHovered(false)}
            className="flex items-center gap-1 px-1.5 py-0.5 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-semibold rounded shadow-xs cursor-pointer transition-all text-[9px]"
            title="Сохранить как видеофайл (MP4)"
          >
            <div className={`w-1.5 h-1.5 rounded-full bg-white shrink-0 ${isExporting ? 'animate-ping' : 'opacity-90'}`} />
            <span>Сохранить</span>
          </button>

          {isExportHovered && (
            <div className="absolute left-1/2 -translate-x-1/2 -top-7 px-2 py-0.5 bg-slate-900 text-white text-[9px] font-medium rounded shadow-lg whitespace-nowrap pointer-events-none z-50 border border-slate-700">
              Сохранить видео (MP4)
              <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
            </div>
          )}
        </div>

        <div className="h-3 w-[1px] bg-slate-300 mx-0.5" />

        {/* Кнопка «Склейка фото» */}
        <button
          onClick={onAutoFitPhotosToAudio}
          className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium cursor-pointer ${emeraldBtnClass}`}
          title="Равномерно подогнать фото под длину аудио"
        >
          <Zap className="w-2.5 h-2.5 text-emerald-700 fill-emerald-700/20" />
          <span>Склейка фото</span>
        </button>

        {/* Кнопка «Оверлей» */}
        <button
          onClick={onAddOverlayClip}
          className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium cursor-pointer ${emeraldBtnClass}`}
          title="Наложить фото/логотип на выбранном кадре или на всю длину видео"
        >
          <Layers className="w-2.5 h-2.5 text-emerald-700" />
          <span>Оверлей</span>
        </button>

        {/* ТРЕБОВАНИЕ 1: Кнопку Т сделать меньше, в названии оставить только букву Т рядом с такой же стрелочкой */}
        <div ref={textDropdownRef} className="relative flex items-center">
          <div className={`flex items-center rounded overflow-hidden ${emeraldBtnClass}`}>
            <button
              type="button"
              onClick={onOpenTextParams}
              className="px-1.5 py-0.5 text-[10px] font-bold cursor-pointer hover:bg-emerald-200/50 flex items-center justify-center min-w-[18px]"
              title="Параметры текста и надписи (шрифт, высота, цвет)"
            >
              <span className="font-serif font-black text-emerald-800 text-[11px] leading-none">T</span>
            </button>

            <button
              type="button"
              onClick={() => setIsTextDropdownOpen(prev => !prev)}
              className="px-1 py-0.5 border-l border-emerald-400/70 hover:bg-emerald-200/60 cursor-pointer text-emerald-800 transition-colors"
              title="Выбрать: Т Надпись или Прокручиваемый текст"
            >
              <span className="text-[7px] leading-none block">▼</span>
            </button>
          </div>

          {/* Меню текста */}
          {isTextDropdownOpen && (
            <div className="absolute top-full left-0 mt-1 z-50 bg-[#1e232d] text-slate-200 border border-emerald-500/60 rounded shadow-2xl p-1 w-52 flex flex-col gap-0.5 backdrop-blur-md animate-in fade-in duration-100">
              <button
                type="button"
                onClick={() => {
                  setIsTextDropdownOpen(false);
                  onOpenTextParams();
                }}
                className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-700 text-left cursor-pointer transition-colors group"
              >
                <div className="w-5 h-5 rounded bg-emerald-600/30 border border-emerald-500/40 text-emerald-400 flex items-center justify-center font-bold text-xs shrink-0 font-serif">
                  T
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-white group-hover:text-emerald-300">Т Надпись</div>
                  <div className="text-[8px] text-slate-400 leading-tight">Статический заголовок на видео</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsTextDropdownOpen(false);
                  onOpenScrollingText();
                }}
                className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-700 text-left cursor-pointer transition-colors group"
              >
                <div className="w-5 h-5 rounded bg-indigo-600/30 border border-indigo-500/40 text-indigo-400 flex items-center justify-center font-bold text-xs shrink-0">
                  📜
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-white group-hover:text-indigo-300">Прокручиваемый текст</div>
                  <div className="text-[8px] text-slate-400 leading-tight">Титры / бегущие строки</div>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* ТРЕБОВАНИЕ 2: Кнопка в виде динамика и стрелочки рядом со звуковым меню как на скриншоте */}
        <div ref={soundDropdownRef} className="relative flex items-center">
          <div className={`flex items-center rounded overflow-hidden ${emeraldBtnClass}`}>
            
            {/* Кнопка с динамиком */}
            <button
              type="button"
              onClick={() => {
                setIsSoundDropdownOpen(prev => !prev);
                setIsVoiceDropdownOpen(false);
              }}
              onMouseEnter={() => setIsSoundHovered(true)}
              onMouseLeave={() => setIsSoundHovered(false)}
              className="px-1.5 py-0.5 cursor-pointer hover:bg-emerald-200/50 flex items-center justify-center min-w-[18px]"
              title="Работа со звуком"
            >
              {isBlockMuted ? (
                <VolumeX className="w-3 h-3 text-rose-600" />
              ) : (
                <Volume2 className="w-3 h-3 text-emerald-800" />
              )}
            </button>

            {/* Стрелочка рядом с динамиком — вызов меню «Работа с голосом» */}
            <button
              type="button"
              onClick={() => {
                setIsVoiceDropdownOpen(prev => !prev);
                setIsSoundDropdownOpen(false);
              }}
              className="px-1 py-0.5 border-l border-emerald-400/70 hover:bg-emerald-200/60 cursor-pointer text-emerald-800 transition-colors"
              title="Работа с голосом и диктором"
            >
              <span className="text-[7px] leading-none block">▼</span>
            </button>
          </div>

          {/* Всплывающая подсказка при наведении */}
          {isSoundHovered && !isSoundDropdownOpen && !isVoiceDropdownOpen && (
            <div className="absolute left-1/2 -translate-x-1/2 -top-7 px-2 py-0.5 bg-slate-900 text-white text-[9px] font-medium rounded shadow-lg whitespace-nowrap pointer-events-none z-50 border border-slate-700">
              Работа со звуком
              <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
            </div>
          )}

          {/* ВСПЛЫВАЮЩЕЕ ОКНО РАБОТЫ СО ЗВУКОМ (ТОЧНО КАК НА СКРИНШОТЕ ПОЛЬЗОВАТЕЛЯ photo_2026-10-07_11-26-08.jpg) */}
          {isSoundDropdownOpen && (
            <div className="absolute top-full left-0 mt-1 z-50 bg-[#f9fafc] text-[#1c2430] border-2 border-[#8ba3c7] rounded-sm shadow-[0_8px_24px_rgba(0,0,0,0.45)] min-w-[245px] py-1 font-sans animate-in fade-in duration-100 divide-y divide-slate-200/80">
              <div className="px-1 space-y-0.5">
                {/* 1. Шумоподавление и нормализация */}
                <button
                  type="button"
                  onClick={() => {
                    setIsSoundDropdownOpen(false);
                    onApplyDenoiseNormalize?.();
                  }}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 hover:bg-[#e4ecf7] text-left cursor-pointer transition-colors rounded-xs group"
                >
                  <Activity className="w-3.5 h-3.5 text-indigo-700 shrink-0 stroke-[2.2]" />
                  <span className="text-[10px] font-medium text-slate-900 group-hover:text-black">
                    Шумоподавление и нормализация
                  </span>
                </button>

                {/* 2. Настроить громкость (Ctrl+A) */}
                <button
                  type="button"
                  onClick={() => {
                    setIsSoundDropdownOpen(false);
                    onOpenAudioVolume?.();
                  }}
                  className="w-full flex items-center justify-between px-2 py-1.5 hover:bg-[#e4ecf7] text-left cursor-pointer transition-colors rounded-xs group"
                >
                  <div className="flex items-center gap-2.5">
                    <Sliders className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="text-[10px] font-medium text-slate-900 group-hover:text-black">
                      Настроить громкость
                    </span>
                  </div>
                  <span className="font-mono text-[9px] text-slate-500 font-semibold pl-2">
                    Ctrl+A
                  </span>
                </button>

                {/* 3. Изменение тональности (PSH) */}
                <button
                  type="button"
                  onClick={() => {
                    setIsSoundDropdownOpen(false);
                    onOpenPitchShift?.();
                  }}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 hover:bg-[#e4ecf7] text-left cursor-pointer transition-colors rounded-xs group"
                >
                  <span className="font-mono font-bold text-[9px] text-emerald-700 bg-emerald-100 px-1 py-0.2 rounded border border-emerald-300 shrink-0">
                    PSH
                  </span>
                  <span className="text-[10px] font-medium text-slate-900 group-hover:text-black">
                    Изменение тональности
                  </span>
                </button>

                {/* 4. Отключить звук для блока */}
                <button
                  type="button"
                  onClick={() => {
                    setIsSoundDropdownOpen(false);
                    onToggleMuteBlock?.();
                  }}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 hover:bg-[#fee2e2] text-left cursor-pointer transition-colors rounded-xs group border-t border-slate-200 mt-1"
                >
                  <VolumeX className="w-3.5 h-3.5 text-rose-600 shrink-0 stroke-[2.2]" />
                  <span className="text-[10px] font-bold text-rose-900 group-hover:text-rose-950">
                    {isBlockMuted ? 'Включить звук для блока' : 'Отключить звук для блока'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* ВСПЛЫВАЮЩЕЕ МЕНЮ «РАБОТА С ГОЛОСОМ» (при клике на стрелочку динамика) */}
          {isVoiceDropdownOpen && (
            <div className="absolute top-full left-0 mt-1 z-50 bg-[#f9fafc] text-[#1c2430] border-2 border-[#8ba3c7] rounded-sm shadow-[0_8px_24px_rgba(0,0,0,0.45)] min-w-[240px] py-1 font-sans animate-in fade-in duration-100">
              <div className="px-2 py-1 border-b border-slate-200 bg-[#eef3fb] flex items-center justify-between">
                <span className="font-bold text-[9px] text-slate-800 uppercase tracking-wider">Работа с голосом</span>
                <span className="text-[8px] text-slate-500 font-mono">Микрофон / Аудио</span>
              </div>

              <div className="p-1 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsVoiceDropdownOpen(false);
                    onOpenVoiceSettings?.();
                  }}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 hover:bg-[#e4ecf7] text-left cursor-pointer transition-colors rounded-xs group"
                >
                  <Volume2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="text-[10px] font-medium text-slate-900 group-hover:text-black">
                    Настройка громкости голоса
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsVoiceDropdownOpen(false);
                    onOpenVoiceSettings?.();
                  }}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 hover:bg-[#e4ecf7] text-left cursor-pointer transition-colors rounded-xs group"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="text-[10px] font-medium text-slate-900 group-hover:text-black">
                    Усиление голоса / диктора
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsVoiceDropdownOpen(false);
                    onOpenVoiceSettings?.();
                  }}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 hover:bg-[#e4ecf7] text-left cursor-pointer transition-colors rounded-xs group"
                >
                  <Wind className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span className="text-[10px] font-medium text-slate-900 group-hover:text-black">
                    Подавление эха и дыхания
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsVoiceDropdownOpen(false);
                    onOpenVoiceSettings?.();
                  }}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 hover:bg-[#e4ecf7] text-left cursor-pointer transition-colors rounded-xs group"
                >
                  <Mic className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="text-[10px] font-medium text-slate-900 group-hover:text-black">
                    Запись с микрофона
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsVoiceDropdownOpen(false);
                    onToggleMuteBlock?.();
                  }}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 hover:bg-[#fee2e2] text-left cursor-pointer transition-colors rounded-xs group border-t border-slate-200 mt-0.5"
                >
                  <VolumeX className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span className="text-[10px] font-bold text-rose-900 group-hover:text-rose-950">
                    Отключить звук голоса
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* ТРЕБОВАНИЕ 7: Круглая стрелка влево и круглая стрелка вправо для возврата и продолжения настроек (Undo / Redo) */}
          <div className="flex items-center gap-0.5 ml-2">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className={`p-1 rounded cursor-pointer transition-all ${
                canUndo ? emeraldBtnClass : 'bg-slate-100 border border-slate-300 text-slate-400 cursor-not-allowed opacity-60'
              }`}
              title="Назад (Ctrl+Z)"
            >
              <Undo2 className="w-3 h-3 text-emerald-800" />
            </button>

            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className={`p-1 rounded cursor-pointer transition-all ${
                canRedo ? emeraldBtnClass : 'bg-slate-100 border border-slate-300 text-slate-400 cursor-not-allowed opacity-60'
              }`}
              title="Вперёд (Ctrl+Y)"
            >
              <Redo2 className="w-3 h-3 text-emerald-800" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1">
        {/* ТРЕБОВАНИЕ 8: Кнопку разрезать сделать меньше и оставить только изображение ножниц без загрузки/текста */}
        <button
          type="button"
          onClick={onSplitClip}
          disabled={!hasSelectedClip}
          className={`p-1 rounded cursor-pointer transition-all ${
            hasSelectedClip
              ? emeraldBtnClass
              : 'bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed'
          }`}
          title="Разрезать клип по положению курсора"
        >
          <Scissors className="w-3 h-3 text-emerald-800" />
        </button>

        {/* Удалить выбранный клип */}
        <button
          type="button"
          onClick={onDeleteSelectedClip}
          disabled={!hasSelectedClip}
          className={`p-1 border rounded shadow-xs transition-colors ${
            hasSelectedClip
              ? 'bg-white hover:bg-rose-50 border-[#b5c0cf] text-rose-700 cursor-pointer'
              : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
          }`}
          title="Удалить выбранный клип"
        >
          <Trash2 className="w-3 h-3" />
        </button>

        <div className="h-3 w-[1px] bg-slate-300 mx-0.5" />

        {/* Масштаб таймлайна */}
        <div className={`flex items-center gap-0.5 rounded px-1 py-0.5 shadow-xs ${emeraldBtnClass}`}>
          <button
            onClick={onZoomOut}
            className="p-0.5 hover:bg-emerald-200 rounded text-emerald-900 cursor-pointer"
            title="Уменьшить масштаб (Zoom Out)"
          >
            <ZoomOut className="w-2.5 h-2.5" />
          </button>
          
          <span className="font-mono text-[9px] font-semibold text-emerald-950 w-8 text-center">
            {zoomLevel < 0.6 ? '00:00' : `${Math.round(zoomLevel * 100)}%`}
          </span>

          <button
            onClick={onZoomIn}
            className="p-0.5 hover:bg-emerald-200 rounded text-emerald-900 cursor-pointer"
            title="Увеличить масштаб (Zoom In)"
          >
            <ZoomIn className="w-2.5 h-2.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
