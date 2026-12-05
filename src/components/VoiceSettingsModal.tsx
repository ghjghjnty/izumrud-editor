import React, { useState, useEffect, useRef } from 'react';
import { X, Mic, MicOff, Volume2, VolumeX, Sparkles, Wind, Disc, Square, Play } from 'lucide-react';

interface VoiceSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialVoiceVolume?: number;
  initialIsVoiceMuted?: boolean;
  onSave: (params: {
    voiceVolume: number;
    isVoiceMuted: boolean;
    boostVoice: boolean;
    breathSuppression: boolean;
  }) => void;
  onAddRecordedAudio?: (blobUrl: string, durationSec: number, name: string) => void;
}

export const VoiceSettingsModal: React.FC<VoiceSettingsModalProps> = ({
  isOpen,
  onClose,
  initialVoiceVolume = 0.90,
  initialIsVoiceMuted = false,
  onSave,
  onAddRecordedAudio
}) => {
  const [voiceVolume, setVoiceVolume] = useState(initialVoiceVolume);
  const [isVoiceMuted, setIsVoiceMuted] = useState(initialIsVoiceMuted);
  const [boostVoice, setBoostVoice] = useState(false);
  const [breathSuppression, setBreathSuppression] = useState(true);

  // Микрофонная запись
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<any>(null);

  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 160, y: 120 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ mouseX: number; mouseY: number; initialX: number; initialY: number }>({
    mouseX: 0,
    mouseY: 0,
    initialX: 160,
    initialY: 120
  });

  useEffect(() => {
    if (isOpen) {
      setVoiceVolume(initialVoiceVolume);
      setIsVoiceMuted(initialIsVoiceMuted);
      setRecordedUrl(null);
      setRecordSeconds(0);
    }
  }, [isOpen, initialVoiceVolume, initialIsVoiceMuted]);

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

  // Запуск записи с микрофона
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedUrl(url);
        stream.getTracks().forEach(t => t.stop());
      };

      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Mic access error:', err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(recordTimerRef.current);
    }
  };

  const handleApply = () => {
    onSave({
      voiceVolume,
      isVoiceMuted,
      boostVoice,
      breathSuppression
    });
    if (recordedUrl && onAddRecordedAudio) {
      onAddRecordedAudio(recordedUrl, Math.max(1, recordSeconds), `Запись_голоса_${Date.now().toString().slice(-4)}.webm`);
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 pointer-events-none select-none">
      <div
        style={{
          transform: `translate3d(${position.x}px, ${position.y}px, 0)`
        }}
        className="pointer-events-auto absolute top-0 left-0 bg-[#f4f6fa] text-slate-800 border-2 border-emerald-500/80 w-full max-w-sm rounded-lg shadow-[0_12px_40px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col font-sans text-xs animate-in fade-in duration-150"
      >
        {/* Заголовок */}
        <div
          onMouseDown={handleHeaderMouseDown}
          className="flex items-center justify-between px-3 py-1.5 bg-gradient-to-r from-[#d9e5f7] to-[#c7daf3] border-b border-[#a9c0e2] cursor-move shadow-xs"
          title="Зажмите левую кнопку мыши для перемещения окна"
        >
          <div className="flex items-center gap-1.5 font-bold text-slate-800 text-xs pointer-events-none">
            <Mic className="w-3.5 h-3.5 text-amber-600" />
            <span>Работа с голосом и диктором</span>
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
          {/* Регулировка громкости голоса */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
              <span className="flex items-center gap-1">
                <Volume2 className="w-3 h-3 text-amber-600" />
                <span>Громкость голосовой дорожки:</span>
              </span>
              <span className="font-mono text-amber-700 font-bold bg-amber-50 px-1.5 py-0.5 rounded border border-amber-300">
                {Math.round(voiceVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.05}
              value={voiceVolume}
              onChange={(e) => setVoiceVolume(parseFloat(e.target.value))}
              className="w-full h-1.5 bg-slate-200 rounded cursor-pointer accent-amber-600"
            />
            <div className="flex justify-between text-[8.5px] text-slate-400 font-mono">
              <span>0% (Без звука)</span>
              <span>100% (Норма)</span>
              <span>150% (Усиление диктора)</span>
            </div>
          </div>

          {/* Фильтры голоса */}
          <div className="p-2.5 bg-[#f8fafc] border border-slate-200 rounded-lg space-y-2">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-700">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Усиление голоса / диктора:</span>
              </span>
              <input
                type="checkbox"
                checked={boostVoice}
                onChange={(e) => setBoostVoice(e.target.checked)}
                className="w-3.5 h-3.5 accent-emerald-600 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer">
              <span className="flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-700">
                <Wind className="w-3.5 h-3.5 text-sky-500" />
                <span>Подавление эха и дыхания:</span>
              </span>
              <input
                type="checkbox"
                checked={breathSuppression}
                onChange={(e) => setBreathSuppression(e.target.checked)}
                className="w-3.5 h-3.5 accent-emerald-600 cursor-pointer"
              />
            </label>
          </div>

          {/* Отключение звука голоса */}
          <div className="flex items-center justify-between p-2 rounded-lg border border-slate-200 bg-slate-50">
            <div className="flex items-center gap-2">
              {isVoiceMuted ? (
                <VolumeX className="w-4 h-4 text-rose-600" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-600" />
              )}
              <span className="font-semibold text-slate-800 text-[10.5px]">Отключить звук голоса</span>
            </div>
            <button
              type="button"
              onClick={() => setIsVoiceMuted(prev => !prev)}
              className={`px-2.5 py-1 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                isVoiceMuted
                  ? 'bg-rose-100 text-rose-800 border-rose-400'
                  : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
              }`}
            >
              {isVoiceMuted ? 'Выключен ✕' : 'Включен ✓'}
            </button>
          </div>

          {/* Запись голоса с микрофона */}
          <div className="p-2.5 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-300 rounded-lg flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Disc className={`w-4 h-4 ${isRecording ? 'text-rose-500 animate-spin' : 'text-emerald-600'}`} />
              <div>
                <div className="font-semibold text-emerald-950 text-[10.5px]">Запись с микрофона</div>
                <div className="text-[9px] text-emerald-700 font-mono">
                  {isRecording ? `Идет запись: ${recordSeconds}s` : recordedUrl ? `Готово (${recordSeconds}s)` : 'Нажмите для старта'}
                </div>
              </div>
            </div>

            {isRecording ? (
              <button
                type="button"
                onClick={stopRecording}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-[10px] font-bold cursor-pointer flex items-center gap-1 shadow-xs"
              >
                <Square className="w-3 h-3 fill-white" />
                <span>Стоп</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={startRecording}
                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold cursor-pointer flex items-center gap-1 shadow-xs"
              >
                <Mic className="w-3 h-3" />
                <span>Записать</span>
              </button>
            )}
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
            Сохранить
          </button>
        </div>
      </div>
    </div>
  );
};
