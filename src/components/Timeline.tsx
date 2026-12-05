import React, { useRef, useState, useEffect, useCallback } from 'react';
import { TimelineClip, TimelineTrack, TrackType, TransitionType } from '../types';
import { 
  Video, Music, Sparkles, Mic, Image as ImageIcon, Plus, 
  ArrowUp, ArrowDown, Eye, EyeOff, Zap, Trash2, Volume2, TrendingUp, TrendingDown, X, VolumeX 
} from 'lucide-react';

interface TimelineProps {
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  currentTimeSec: number;
  totalDurationSec: number;
  selectedClipId: string | null;
  zoomLevel: number;
  onSelectClip: (clipId: string | null) => void;
  onSeek: (timeSec: number) => void;
  onUpdateClipTime: (clipId: string, newStartTimeSec: number) => void;
  onUpdateClipDuration: (clipId: string, newDurationSec: number, newStartTimeSec?: number) => void;
  onSnapClipToAudio: (clipId: string) => void;
  onDropMediaOnTrack: (mediaId: string, targetTrack: TrackType, targetTrackId: string, dropTimeSec: number) => void;
  onApplyTransitionToClip: (clipId: string, transitionType: TransitionType) => void;
  onApplyTransitionEdge?: (clipId: string, edge: 'start' | 'end', transitionType: TransitionType) => void;
  onUpdateAudioFades?: (clipId: string, fadeInSec: number, fadeOutSec: number, volume: number) => void;
  onToggleMuteClip?: (clipId: string) => void;
  onAddTrackAbove: (index: number) => void;
  onAddTrackBelow: (index: number) => void;
  onRemoveTrack: (trackId: string) => void;
  onToggleTrackVisibility?: (trackId: string) => void;
  onEditTextClip?: (clip: TimelineClip) => void;
  isTimeInMinutes?: boolean;
}

export const Timeline: React.FC<TimelineProps> = ({
  tracks,
  clips,
  currentTimeSec,
  totalDurationSec,
  selectedClipId,
  zoomLevel,
  isTimeInMinutes = false,
  onSelectClip,
  onSeek,
  onUpdateClipTime,
  onUpdateClipDuration,
  onSnapClipToAudio,
  onDropMediaOnTrack,
  onApplyTransitionToClip,
  onApplyTransitionEdge,
  onUpdateAudioFades,
  onToggleMuteClip,
  onAddTrackAbove,
  onAddTrackBelow,
  onRemoveTrack,
  onToggleTrackVisibility,
  onEditTextClip
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [draggingClipId, setDraggingClipId] = useState<string | null>(null);
  const [dragOffsetSec, setDragOffsetSec] = useState<number>(0);
  const [dragOverTrackId, setDragOverTrackId] = useState<string | null>(null);
  const [dragDropIndicator, setDragDropIndicator] = useState<{
    trackId: string;
    timeSec: number;
    leftPx: number;
  } | null>(null);
  const [resizingClipId, setResizingClipId] = useState<string | null>(null);
  const [resizeEdge, setResizeEdge] = useState<'left' | 'right' | null>(null);
  const [isSnappingToAudio, setIsSnappingToAudio] = useState(false);
  const [transitionSnapTarget, setTransitionSnapTarget] = useState<{
    clipId: string;
    edge: 'start' | 'end';
    transitionType: TransitionType;
  } | null>(null);
  const [availableWidth, setAvailableWidth] = useState(1100);

  useEffect(() => {
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        setAvailableWidth(entry.contentRect.width);
      }
    });
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const trackHeaderWidth = 195;
  const usableWidth = Math.max(10, availableWidth - trackHeaderWidth);
  const pxPerSec = Math.max(0.1, usableWidth / Math.max(totalDurationSec, 10));

  // Регулировка возрастания и затухания аудиофайла
  const [editingAudioClipId, setEditingAudioClipId] = useState<string | null>(null);

  // Конец аудиофайла для магнитной стыковки
  const audioClip = clips.find(c => c.trackType === 'background-audio') || clips.find(c => c.type === 'audio');
  const audioEndSec = audioClip ? audioClip.startTimeSec + audioClip.durationSec : null;

  const formatRulerTime = (sec: number, isMinutes: boolean) => {
    if (sec === 0) return '0';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    if (m === 0) return `${s}s`;
    if (s === 0) return `${m}m`;
    return `${m}m ${s}s`;
  };

  const rulerTicks: number[] = [];
  // Dynamic tick step: aim for 100px between ticks
  const minPixelsPerTick = 100;
  const rawTickStep = Math.max(1, minPixelsPerTick / pxPerSec);
  const possibleSteps = [1, 5, 10, 15, 30, 60, 120, 300];
  const tickStepSec = possibleSteps.reduce((prev, curr) => Math.abs(curr - rawTickStep) < Math.abs(prev - rawTickStep) ? curr : prev);
  
  for (let sec = 0; sec <= totalDurationSec + tickStepSec; sec += tickStepSec) {
    rulerTicks.push(sec);
  }

  const handleTimelineMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const scrollLeft = containerRef.current.scrollLeft;
    const clickX = e.clientX - rect.left + scrollLeft - 195;

    if (clickX >= 0) {
      const targetSec = Math.max(0, clickX / pxPerSec);
      onSeek(targetSec);
      setIsScrubbing(true);
    }
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const scrollLeft = containerRef.current.scrollLeft;
    const mouseX = e.clientX - rect.left + scrollLeft - 195;
    const currentMouseSec = Math.max(0, mouseX / pxPerSec);

    if (isScrubbing) {
      onSeek(currentMouseSec);
    } else if (resizingClipId && resizeEdge) {
      const clip = clips.find(c => c.id === resizingClipId);
      if (!clip) return;

      if (resizeEdge === 'right') {
        let newDuration = Math.max(0.5, currentMouseSec - clip.startTimeSec);

        // Магнитное прилипание к длине аудио
        if (audioEndSec !== null && Math.abs((clip.startTimeSec + newDuration) - audioEndSec) < 0.6) {
          newDuration = Math.max(0.5, audioEndSec - clip.startTimeSec);
          setIsSnappingToAudio(true);
        } else {
          setIsSnappingToAudio(false);
        }

        onUpdateClipDuration(resizingClipId, Math.round(newDuration * 10) / 10);
      } else if (resizeEdge === 'left') {
        const newStart = Math.min(clip.startTimeSec + clip.durationSec - 0.5, Math.max(0, currentMouseSec));
        const newDuration = (clip.startTimeSec + clip.durationSec) - newStart;
        onUpdateClipDuration(resizingClipId, Math.round(newDuration * 10) / 10, Math.round(newStart * 10) / 10);
      }
    } else if (draggingClipId) {
      const newStart = Math.max(0, currentMouseSec - dragOffsetSec);
      onUpdateClipTime(draggingClipId, Math.round(newStart * 10) / 10);
    }
  }, [isScrubbing, resizingClipId, resizeEdge, draggingClipId, dragOffsetSec, pxPerSec, clips, audioEndSec, onSeek, onUpdateClipDuration, onUpdateClipTime]);

  // ТРЕБОВАНИЕ: Курсор не должен постоянно тянуть за собой файлы — отпустил мышку и всё стало на место
  const stopAllInteractions = useCallback(() => {
    setIsScrubbing(false);
    setDraggingClipId(null);
    setResizingClipId(null);
    setResizeEdge(null);
    setIsSnappingToAudio(false);
    setTransitionSnapTarget(null);
    setDragOverTrackId(null);
    setDragDropIndicator(null);
  }, []);

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', stopAllInteractions);
    window.addEventListener('blur', stopAllInteractions);
    document.addEventListener('mouseup', stopAllInteractions);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', stopAllInteractions);
      window.removeEventListener('blur', stopAllInteractions);
      document.removeEventListener('mouseup', stopAllInteractions);
    };
  }, [handleMouseMove, stopAllInteractions]);

  // Обработка перетаскивания над дорожкой
  const handleTrackDragOver = (track: TimelineTrack, e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setDragOverTrackId(track.id);

    // Точный расчет положения мыши относительно поля клипов дорожки (track-clips-area)
    const clipsArea = e.currentTarget.querySelector('.track-clips-area') as HTMLElement;
    let rawX = 0;
    if (clipsArea) {
      const areaRect = clipsArea.getBoundingClientRect();
      rawX = e.clientX - areaRect.left;
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      rawX = e.clientX - (rect.left + 195);
    }

    // Если курсор находится над заголовком или в пределах первых 15 пикселей — фиксируем ровно 0.0s
    let dropTime = rawX <= 15 ? 0 : Math.max(0, Math.round((rawX / pxPerSec) * 10) / 10);

    // Магнитное прилипание к стыку клипов на дорожке
    const trackClips = clips.filter(c => c.trackId ? c.trackId === track.id : c.trackType === track.type);
    for (const c of trackClips) {
      const endSec = c.startTimeSec + c.durationSec;
      const endPx = endSec * pxPerSec;
      if (Math.abs(rawX - endPx) < 18) {
        dropTime = endSec;
        rawX = endPx;
        break;
      }
      const startPx = c.startTimeSec * pxPerSec;
      if (Math.abs(rawX - startPx) < 18) {
        dropTime = c.startTimeSec;
        rawX = startPx;
        break;
      }
    }

    setDragDropIndicator({
      trackId: track.id,
      timeSec: dropTime,
      leftPx: Math.max(0, dropTime * pxPerSec)
    });

    const transitionType = e.dataTransfer.getData('application/x-transition-type') as TransitionType;
    if (transitionType) {
      const targetClip = clips.find(c => 
        (c.trackId ? c.trackId === track.id : c.trackType === track.type) &&
        dropTime >= c.startTimeSec - 0.5 &&
        dropTime <= (c.startTimeSec + c.durationSec + 0.5)
      );

      if (targetClip) {
        const isNearStart = (dropTime - targetClip.startTimeSec) <= (targetClip.durationSec / 2);
        setTransitionSnapTarget({
          clipId: targetClip.id,
          edge: isNearStart ? 'start' : 'end',
          transitionType
        });
      } else {
        setTransitionSnapTarget(null);
      }
    }
  };

  const handleTrackDrop = (track: TimelineTrack, e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOverTrackId(null);
    setDragDropIndicator(null);

    // ТРЕБОВАНИЕ: При перетаскивании файлов установка происходит ровно в то место, куда подвёл файл
    const clipsArea = e.currentTarget.querySelector('.track-clips-area') as HTMLElement;
    let rawX = 0;
    if (clipsArea) {
      const areaRect = clipsArea.getBoundingClientRect();
      rawX = e.clientX - areaRect.left;
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      rawX = e.clientX - (rect.left + 195);
    }

    // Если бросили в самое начало шкалы или в заголовок — фиксируем ровно 0 секунд
    let dropTimeSec = rawX <= 15 ? 0 : Math.max(0, Math.round((rawX / pxPerSec) * 10) / 10);

    // Магнитное прилипание к концу клипа на дорожке
    const trackClips = clips.filter(c => c.trackId ? c.trackId === track.id : c.trackType === track.type);
    for (const c of trackClips) {
      const endSec = c.startTimeSec + c.durationSec;
      const endPx = endSec * pxPerSec;
      if (Math.abs(rawX - endPx) < 18) {
        dropTimeSec = endSec;
        break;
      }
      const startPx = c.startTimeSec * pxPerSec;
      if (Math.abs(rawX - startPx) < 18) {
        dropTimeSec = c.startTimeSec;
        break;
      }
    }

    // Прилипание перехода узкой красной полосочкой в начало или конец фото
    const transitionType = e.dataTransfer.getData('application/x-transition-type') as TransitionType;
    if (transitionType) {
      const clipUnderMouse = trackClips.find(c => 
        dropTimeSec >= c.startTimeSec - 0.5 &&
        dropTimeSec <= (c.startTimeSec + c.durationSec + 0.5)
      );

      if (clipUnderMouse) {
        const isNearStart = (dropTimeSec - clipUnderMouse.startTimeSec) <= (clipUnderMouse.durationSec / 2);
        if (onApplyTransitionEdge) {
          onApplyTransitionEdge(clipUnderMouse.id, isNearStart ? 'start' : 'end', transitionType);
        } else {
          onApplyTransitionToClip(clipUnderMouse.id, transitionType);
        }
        setTransitionSnapTarget(null);
        return;
      }
    }

    // Установка медиафайла строго по времени dropTimeSec
    const mediaId = e.dataTransfer.getData('text/plain');
    if (mediaId) {
      onDropMediaOnTrack(mediaId, track.type, track.id, dropTimeSec);
    }
  };

  const getTrackIcon = (type: TrackType) => {
    switch (type) {
      case 'overlay': return Sparkles;
      case 'main-video': return Video;
      case 'background-audio': return Music;
      case 'voice-audio': return Mic;
      case 'backdrop': return ImageIcon;
      default: return Plus;
    }
  };

  const editingAudioClip = clips.find(c => c.id === editingAudioClipId);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#d8dee8] select-none text-xs font-sans relative">
      
      {/* Полоса регулировки громкости на возрастание или затухание при двойном клике на аудиофайл */}
      {editingAudioClip && (
        <div className="absolute top-1 right-3 z-40 bg-[#1e232d] border border-emerald-500/80 rounded-lg p-2 shadow-2xl text-slate-200 flex items-center gap-3 text-[10px]">
          <div className="flex items-center gap-1.5 font-bold text-white pr-2 border-r border-slate-700">
            {editingAudioClip.isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-500" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
            )}
            <span className="truncate max-w-[100px]">{editingAudioClip.name}</span>
          </div>

          {/* Громкость */}
          <div className="flex items-center gap-1.5" title="Громкость аудиофайла">
            <span className="text-slate-400">Громкость:</span>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.05}
              value={editingAudioClip.isMuted ? 0 : (editingAudioClip.volume !== undefined ? editingAudioClip.volume : 1.0)}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onUpdateAudioFades?.(editingAudioClip.id, editingAudioClip.fadeInSec || 0, editingAudioClip.fadeOutSec || 0, val);
              }}
              className="w-14 h-1 bg-slate-700 rounded cursor-pointer accent-emerald-400"
            />
            <span className="font-mono text-emerald-400 w-8 font-bold">
              {Math.round((editingAudioClip.isMuted ? 0 : (editingAudioClip.volume !== undefined ? editingAudioClip.volume : 1)) * 100)}%
            </span>
          </div>

          {/* Возрастание громкости (Fade In) */}
          <div className="flex items-center gap-1.5" title="Время нарастания громкости в начале аудио">
            <TrendingUp className="w-3 h-3 text-sky-400 shrink-0" />
            <span className="text-slate-400">Нарастание:</span>
            <input
              type="range"
              min={0}
              max={Math.min(10, editingAudioClip.durationSec / 2)}
              step={0.5}
              value={editingAudioClip.fadeInSec || 0}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onUpdateAudioFades?.(editingAudioClip.id, val, editingAudioClip.fadeOutSec || 0, editingAudioClip.volume || 1);
              }}
              className="w-12 h-1 bg-slate-700 rounded cursor-pointer accent-sky-400"
            />
            <span className="font-mono text-slate-300 w-6">{(editingAudioClip.fadeInSec || 0).toFixed(1)}s</span>
          </div>

          {/* Затухание аудиофайла (Fade Out) */}
          <div className="flex items-center gap-1.5" title="Время затухания громкости в конце аудио">
            <TrendingDown className="w-3 h-3 text-amber-400 shrink-0" />
            <span className="text-slate-400">Затухание:</span>
            <input
              type="range"
              min={0}
              max={Math.min(10, editingAudioClip.durationSec / 2)}
              step={0.5}
              value={editingAudioClip.fadeOutSec || 0}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onUpdateAudioFades?.(editingAudioClip.id, editingAudioClip.fadeInSec || 0, val, editingAudioClip.volume || 1);
              }}
              className="w-12 h-1 bg-slate-700 rounded cursor-pointer accent-amber-400"
            />
            <span className="font-mono text-slate-300 w-6">{(editingAudioClip.fadeOutSec || 0).toFixed(1)}s</span>
          </div>

          {/* Кнопка Авто-режима (2.0s / 3.0s) */}
          <button
            type="button"
            onClick={() => {
              onUpdateAudioFades?.(editingAudioClip.id, 2.0, 3.0, editingAudioClip.volume || 1);
            }}
            className="px-1.5 py-0.5 bg-emerald-700/80 hover:bg-emerald-600 text-white rounded text-[8.5px] font-bold cursor-pointer"
            title="Автоматически установить нарастание 2.0s и затухание 3.0s"
          >
            Авто
          </button>

          {/* Кнопка отключения звука для блока */}
          <button
            type="button"
            onClick={() => onToggleMuteClip?.(editingAudioClip.id)}
            className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold cursor-pointer flex items-center gap-0.5 ${
              editingAudioClip.isMuted
                ? 'bg-rose-600 text-white'
                : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
            }`}
            title="Отключить/включить звук для этого блока"
          >
            {editingAudioClip.isMuted ? <VolumeX className="w-2.5 h-2.5" /> : <Volume2 className="w-2.5 h-2.5" />}
            <span>{editingAudioClip.isMuted ? 'Выкл' : 'Вкл'}</span>
          </button>

          <button
            onClick={() => setEditingAudioClipId(null)}
            className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white cursor-pointer ml-1"
            title="Закрыть"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      <div
        ref={containerRef}
        onMouseDown={handleTimelineMouseDown}
        className="flex-1 overflow-x-hidden overflow-y-auto relative"
      >
        <div className="min-h-full flex flex-col relative bg-[#d0d6e2]">
          
          {/* Узкая временная шкала (высота 18px) */}
          <div className="flex h-4.5 min-h-[18px] max-h-[18px] bg-gradient-to-b from-[#e8ecf4] to-[#d6dde8] border-b border-[#aeb8c6] sticky top-0 z-20 shadow-xs">
            <div className="w-[195px] min-w-[195px] bg-[#dce3ee] border-r border-[#aeb8c6] flex items-center justify-between px-2 font-semibold text-slate-700 text-[9px]">
              <span>Дорожки ({tracks.length})</span>
              <span className="text-[7.5px] text-slate-500 font-mono">+/-</span>
            </div>

            <div className="flex-1 relative h-full">
              {rulerTicks.map((sec) => (
                <div
                  key={sec}
                  style={{ left: sec * pxPerSec }}
                  className="absolute top-0 bottom-0 flex flex-col justify-end pointer-events-none"
                >
                  <span className="text-[7.5px] font-mono text-slate-600 pl-0.5 leading-none">
                    {formatRulerTime(sec, isTimeInMinutes)}
                  </span>
                  <div className="w-[1px] h-1 bg-slate-500 self-start" />
                </div>
              ))}

              {audioEndSec !== null && (
                <div
                  style={{ left: audioEndSec * pxPerSec }}
                  className="absolute top-0 bottom-0 flex flex-col items-center pointer-events-none z-10"
                >
                  <span className="text-[7px] font-mono bg-emerald-600 text-white px-0.5 rounded-b shadow-xs -translate-x-1/2 leading-tight">
                    Конец: {audioEndSec.toFixed(1)}s
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Дорожки таймлайна */}
          <div className="flex-1 flex flex-col relative">
            {audioEndSec !== null && (
              <div
                style={{ left: 195 + audioEndSec * pxPerSec }}
                className={`absolute top-0 bottom-0 w-[1px] pointer-events-none z-10 border-r border-dashed ${
                  isSnappingToAudio ? 'border-emerald-500 w-[2px]' : 'border-emerald-600/40'
                }`}
              />
            )}

            {tracks.map((track, trackIdx) => {
              const TrackIcon = getTrackIcon(track.type);
              // ТРЕБОВАНИЕ 1: Клипы привязываются строго к конкретной дорожке по ID
              const trackClips = clips.filter(c => c.trackId ? c.trackId === track.id : c.trackType === track.type);
              const isOver = dragOverTrackId === track.id;
              const isRemovable = tracks.length > 3 && track.type !== 'main-video' && track.type !== 'background-audio' && track.type !== 'backdrop';

              return (
                <div
                  key={track.id}
                  onDragOver={(e) => handleTrackDragOver(track, e)}
                  onDragLeave={() => {
                    setDragOverTrackId(null);
                    setTransitionSnapTarget(null);
                  }}
                  onDrop={(e) => handleTrackDrop(track, e)}
                  className={`flex h-11.5 border-b border-[#b7c1cf] relative transition-colors ${
                    isOver ? 'ring-2 ring-indigo-500 ring-inset bg-indigo-50/70' : ''
                  }`}
                  style={{ backgroundColor: isOver ? '#eef4ff' : track.bg }}
                >
                  {/* Заголовок дорожки слева с кнопками добавления вверх/вниз */}
                  <div className="w-[195px] min-w-[195px] bg-[#e6ebf3] border-r border-[#b7c1cf] flex items-center justify-between px-1.5 z-10 shadow-xs">
                    <div className="flex flex-col gap-0.5 mr-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAddTrackAbove(trackIdx)}
                        className="w-4 h-4 bg-white hover:bg-indigo-600 hover:text-white border border-[#b8c2ce] rounded-xs flex items-center justify-center text-slate-700 text-[8px] font-bold cursor-pointer transition-colors shadow-xs"
                        title="Добавить дорожку выше (ВВЕРХ)"
                      >
                        <ArrowUp className="w-2.5 h-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddTrackBelow(trackIdx)}
                        className="w-4 h-4 bg-white hover:bg-indigo-600 hover:text-white border border-[#b8c2ce] rounded-xs flex items-center justify-center text-slate-700 text-[8px] font-bold cursor-pointer transition-colors shadow-xs"
                        title="Добавить дорожку ниже (ВНИЗ)"
                      >
                        <ArrowDown className="w-2.5 h-2.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1 min-w-0 flex-1">
                      <div
                        className="w-4 h-4 rounded-xs flex items-center justify-center text-white shrink-0 shadow-xs"
                        style={{ backgroundColor: track.color }}
                      >
                        <TrackIcon className="w-2.5 h-2.5" />
                      </div>
                      <span className="font-semibold text-slate-800 text-[9.5px] truncate" title={track.title}>
                        {track.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-0.5 text-slate-400 shrink-0">
                      {isRemovable && (
                        <button
                          onClick={() => onRemoveTrack(track.id)}
                          className="hover:text-rose-600 p-0.5 cursor-pointer"
                          title="Удалить дорожку"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      )}
                      <button
                        onClick={() => onToggleTrackVisibility?.(track.id)}
                        className={`p-0.5 cursor-pointer transition-colors ${
                          track.isVisible !== false ? 'text-indigo-600 hover:text-indigo-800' : 'text-slate-400 hover:text-slate-600'
                        }`}
                        title={track.isVisible !== false ? "Дорожка включена (видима для плеера)" : "Дорожка выключена (скрыта)"}
                      >
                        {track.isVisible !== false ? <Eye className="w-2.5 h-2.5" /> : <EyeOff className="w-2.5 h-2.5 text-slate-400" />}
                      </button>
                    </div>
                  </div>

                  {/* Поле клипов */}
                  <div className="track-clips-area flex-1 relative h-full overflow-hidden">
                    {rulerTicks.map((sec) => (
                      <div
                        key={sec}
                        style={{ left: sec * pxPerSec }}
                        className="absolute top-0 bottom-0 w-[1px] bg-slate-300/40 pointer-events-none"
                      />
                    ))}

                    {/* ТРЕБОВАНИЕ: Живой маркер точного места установки файла при перетаскивании */}
                    {dragDropIndicator && dragDropIndicator.trackId === track.id && (
                      <div
                        style={{ left: `${dragDropIndicator.leftPx}px` }}
                        className="absolute top-0 bottom-0 pointer-events-none z-30 flex flex-col items-center"
                      >
                        <div className="bg-indigo-600 text-white font-mono text-[7.5px] font-bold px-1 py-0.5 rounded shadow -translate-y-1 z-30">
                          {dragDropIndicator.timeSec.toFixed(1)}s
                        </div>
                        <div className="w-[2px] flex-1 bg-indigo-500 shadow-md animate-pulse" />
                      </div>
                    )}

                    {trackClips.map((clip) => {
                      const isSelected = selectedClipId === clip.id;
                      const isResizingThis = resizingClipId === clip.id;
                      const clipLeft = clip.startTimeSec * pxPerSec;
                      const clipWidth = Math.max(20, clip.durationSec * pxPerSec);
                      const isFullLength = clip.overlayConfig?.mode === 'full-length';
                      const isPhoto = clip.type === 'image' || clip.type === 'overlay' || clip.type === 'video';
                      const isAudio = clip.type === 'audio' || clip.trackType === 'background-audio' || clip.trackType === 'voice-audio';

                      // Подсветка прилипания узкой красной полоски перехода
                      const isSnapStart = transitionSnapTarget?.clipId === clip.id && transitionSnapTarget?.edge === 'start';
                      const isSnapEnd = transitionSnapTarget?.clipId === clip.id && transitionSnapTarget?.edge === 'end';

                      return (
                        <div
                          key={clip.id}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            onSelectClip(clip.id);
                            setDraggingClipId(clip.id);
                            const clipClickSec = (e.clientX - e.currentTarget.getBoundingClientRect().left) / pxPerSec;
                            setDragOffsetSec(clipClickSec);
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            if (isAudio) {
                              onSelectClip(clip.id);
                              setEditingAudioClipId(clip.id);
                            } else if (clip.type === 'text') {
                              onSelectClip(clip.id);
                              onEditTextClip?.(clip);
                            }
                          }}
                          style={{
                            left: `${clipLeft}px`,
                            width: `${clipWidth}px`,
                            borderColor: isResizingThis && isSnappingToAudio ? '#10b981' : isSelected ? '#ff3b30' : track.color,
                            backgroundColor: isAudio ? '#27ae6018' : track.color + '22'
                          }}
                          className={`group/clip absolute top-0.5 bottom-0.5 rounded border-2 overflow-hidden flex items-center shadow-xs cursor-move transition-shadow ${
                            isSelected ? 'ring-2 ring-red-400 ring-offset-1 z-10 shadow-md' : 'hover:brightness-95'
                          } ${isResizingThis ? 'ring-2 ring-indigo-500 z-20' : ''}`}
                        >
                          {/* ЛЕВЫЙ МАРКЕР */}
                          <div
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              onSelectClip(clip.id);
                              setResizingClipId(clip.id);
                              setResizeEdge('left');
                            }}
                            className="absolute left-0 top-0 bottom-0 w-2.5 bg-black/10 hover:bg-indigo-600/80 cursor-ew-resize flex items-center justify-center z-20"
                            title="Потяните для изменения начала"
                          >
                            <div className="w-[1.5px] h-3 bg-white/70" />
                          </div>

                          {/* ТРЕБОВАНИЕ: ПЕРЕХОД УЗКОЙ КРАСНОЙ ПОЛОСКОЙ В НАЧАЛЕ ФОТО */}
                          {clip.transitionIn && clip.transitionIn !== 'none' && (
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                onApplyTransitionEdge?.(clip.id, 'start', 'none');
                              }}
                              className="absolute left-2.5 top-0 bottom-0 w-3 bg-red-600 hover:bg-red-700 border-r border-white text-white flex items-center justify-center text-[7.5px] font-bold z-20 shadow-md cursor-pointer"
                              title={`Переход в начале: ${clip.transitionIn}. Щелкните чтобы убрать.`}
                            >
                              ⧖
                            </div>
                          )}

                          {/* Подсветка прилипания перехода узкой красной полоской к началу */}
                          {isSnapStart && (
                            <div className="absolute left-2.5 top-0 bottom-0 w-3.5 bg-red-600 animate-pulse border-2 border-white z-30 shadow-lg flex items-center justify-center text-white text-[8px] font-bold">
                              ⧖
                            </div>
                          )}

                          {/* Цветовая полоска */}
                          <div
                            className="w-1.5 h-full shrink-0 ml-1.5"
                            style={{ backgroundColor: track.color }}
                          />

                          {/* Текст (надпись или бегущие титры — Скриншот 4) */}
                          {clip.type === 'text' && (
                            <div className="h-full flex-1 flex items-center px-1.5 gap-1 min-w-0 bg-indigo-50/90 relative">
                              <span className="font-serif font-black text-indigo-700 text-[11px] leading-none shrink-0">T</span>
                              <span className="font-semibold text-slate-800 text-[9.5px] truncate">
                                {clip.textConfig?.text ? clip.textConfig.text.split('\n')[0] : clip.name}
                              </span>
                              {/* Красные пунктирные полоски анимации появления и исчезания из Скриншота 4 */}
                              <div className="absolute left-2 top-0.5 bottom-0.5 border border-dashed border-red-500/70 bg-red-100/30 w-4 pointer-events-none rounded-xs" title="Зона появления" />
                              <div className="absolute right-2 top-0.5 bottom-0.5 border border-dashed border-red-500/70 bg-red-100/30 w-4 pointer-events-none rounded-xs" title="Зона исчезания" />
                            </div>
                          )}

                          {/* Миниатюра для фото и видео (аудио и текст без картинок!) */}
                          {!isAudio && clip.type !== 'text' && clip.thumbnailUrl && (
                            <img
                              src={clip.thumbnailUrl}
                              alt={clip.name}
                              className="h-full w-8 object-cover border-r border-slate-300/50 shrink-0"
                            />
                          )}

                          {/* Аудио: звуковая волна и кривая громкости */}
                          {isAudio && (
                            <div className="h-full flex-1 relative flex items-center px-1">
                              <svg className="w-full h-5 text-emerald-600/40" preserveAspectRatio="none" viewBox="0 0 100 20">
                                <path d="M0,10 Q5,2 10,10 T20,10 T30,10 T40,10 T50,10 T60,10 T70,10 T80,10 T90,10 T100,10" fill="none" stroke="currentColor" strokeWidth="2" />
                              </svg>

                              <svg className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none" viewBox="0 0 100 100">
                                {(() => {
                                  const fadeInPercent = Math.min(40, ((clip.fadeInSec || 0) / Math.max(1, clip.durationSec)) * 100);
                                  const fadeOutPercent = Math.min(40, ((clip.fadeOutSec || 0) / Math.max(1, clip.durationSec)) * 100);
                                  const startX = 0;
                                  const inX = fadeInPercent;
                                  const outX = 100 - fadeOutPercent;
                                  const endX = 100;
                                  return (
                                    <polyline
                                      points={`${startX},90 ${inX},20 ${outX},20 ${endX},90`}
                                      fill="none"
                                      stroke="#10b981"
                                      strokeWidth="3"
                                      strokeDasharray={(clip.fadeInSec || clip.fadeOutSec) ? "none" : "2,2"}
                                    />
                                  );
                                })()}
                              </svg>
                            </div>
                          )}

                          {/* Название и хронометраж */}
                          <div className="px-1.5 min-w-0 flex flex-col justify-center flex-1">
                            <div className="flex items-center gap-1">
                              <span className="font-semibold text-slate-800 text-[9px] truncate leading-tight">
                                {clip.name}
                              </span>
                              {isFullLength && (
                                <span className="bg-purple-600 text-white text-[6.5px] px-0.5 rounded font-bold shrink-0">
                                  Всё
                                </span>
                              )}
                            </div>
                            <span className="text-[8px] text-slate-600 font-mono">
                              {clip.durationSec.toFixed(1)}s
                              {isAudio && (clip.fadeInSec || clip.fadeOutSec) ? ` (↗${clip.fadeInSec || 0}s ↘${clip.fadeOutSec || 0}s)` : ''}
                            </span>
                          </div>

                          {/* Кнопка подгонки под аудио */}
                          {isPhoto && audioEndSec !== null && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSnapClipToAudio(clip.id);
                              }}
                              className="opacity-0 group-hover/clip:opacity-100 mr-2 px-1 py-0.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[7.5px] font-bold flex items-center gap-0.5 shadow-xs cursor-pointer z-10 transition-opacity"
                              title="Растянуть ровно до конца аудиофайла"
                            >
                              <Zap className="w-2 h-2" />
                              <span>К аудио</span>
                            </button>
                          )}

                          {/* ТРЕБОВАНИЕ: ПЕРЕХОД УЗКОЙ КРАСНОЙ ПОЛОСКОЙ В КОНЦЕ ФОТО */}
                          {clip.transitionOut && clip.transitionOut !== 'none' && (
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                onApplyTransitionEdge?.(clip.id, 'end', 'none');
                              }}
                              className="absolute right-3 top-0 bottom-0 w-3 bg-red-600 hover:bg-red-700 border-l border-white text-white flex items-center justify-center text-[7.5px] font-bold z-20 shadow-md cursor-pointer"
                              title={`Переход в конце: ${clip.transitionOut}. Щелкните чтобы убрать.`}
                            >
                              ⧖
                            </div>
                          )}

                          {/* Подсветка прилипания перехода узкой красной полоской к концу */}
                          {isSnapEnd && (
                            <div className="absolute right-3 top-0 bottom-0 w-3.5 bg-red-600 animate-pulse border-2 border-white z-30 shadow-lg flex items-center justify-center text-white text-[8px] font-bold">
                              ⧖
                            </div>
                          )}

                          {/* ПРАВЫЙ МАРКЕР */}
                          <div
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              onSelectClip(clip.id);
                              setResizingClipId(clip.id);
                              setResizeEdge('right');
                            }}
                            className="absolute right-0 top-0 bottom-0 w-3 bg-black/15 hover:bg-indigo-600 active:bg-emerald-600 cursor-ew-resize flex items-center justify-center z-20 shadow-xs"
                            title="Потяните для растягивания или уменьшения длительности фото"
                          >
                            <div className="w-[1.5px] h-3 bg-white" />
                          </div>

                          {isResizingThis && (
                            <div className="absolute top-0 right-3 bg-black/85 text-white text-[8px] px-1 py-0.5 rounded font-mono pointer-events-none z-30">
                              {clip.durationSec.toFixed(1)}s {isSnappingToAudio ? '★ (Стык с аудио)' : ''}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Playhead */}
            <div
              style={{
                left: 195 + currentTimeSec * pxPerSec,
                transform: 'translateX(-50%)'
              }}
              className="absolute top-0 bottom-0 pointer-events-none z-30 flex flex-col items-center"
            >
              <div className="w-2.5 h-2.5 bg-red-600 shadow-md flex items-center justify-center -translate-y-4">
                <div className="w-0.5 h-1 bg-white rounded-xs" />
              </div>
              <div className="w-[1.5px] flex-1 bg-red-600 shadow-sm" />
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
