import React, { useState, useEffect, useRef } from 'react';
import { TimelineClip, TimelineTrack, VideoResolutionConfig, AudioMixSettings } from '../types';
import { Film, Download, CheckCircle, AlertCircle, X, Sparkles, Volume2, VolumeX, Eye } from 'lucide-react';
import confetti from 'canvas-confetti';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  clips: TimelineClip[];
  tracks?: TimelineTrack[];
  totalDurationSec: number;
  resolution?: VideoResolutionConfig;
  audioMix?: AudioMixSettings;
  onExportStateChange?: (isExporting: boolean) => void;
}

type ModalResolutionOption = '800x480-avi' | '1920x1080' | '1280x720' | '1080x720' | '720x1280';

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  clips,
  tracks = [],
  totalDurationSec,
  resolution,
  audioMix,
  onExportStateChange
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentRenderTimeSec, setCurrentRenderTimeSec] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadExt, setDownloadExt] = useState<string>('avi');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewMuted, setPreviewMuted] = useState(true);

  const [selectedResOption, setSelectedResOption] = useState<ModalResolutionOption>('800x480-avi');

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortExportRef = useRef<boolean>(false);

  useEffect(() => {
    if (resolution && selectedResOption !== '800x480-avi') {
      if (resolution.id === '720x1280') setSelectedResOption('720x1280');
      else if (resolution.id === '1080x720') setSelectedResOption('1080x720');
      else if (resolution.id === '1280x720') setSelectedResOption('1280x720');
      else setSelectedResOption('1920x1080');
    }
  }, [resolution]);

  useEffect(() => {
    if (!isOpen) {
      abortExportRef.current = true;
      setIsExporting(false);
      onExportStateChange?.(false);
      setProgress(0);
      setCurrentRenderTimeSec(0);
      setDownloadUrl(null);
      setErrorMsg(null);
    }
  }, [isOpen, onExportStateChange]);

  if (!isOpen) return null;

  const getResolutionMeta = (opt: ModalResolutionOption) => {
    switch (opt) {
      case '800x480-avi':
        return {
          w: 800,
          h: 480,
          aspect_ratio: '5:3',
          prompt: 'standard_definition, 800x480, AVI container, car_player_compatible',
          label: '800х480 AVI (Стандарт / Авто)'
        };
      case '1920x1080':
        return {
          w: 1920,
          h: 1080,
          aspect_ratio: '16:9',
          prompt: 'high_definition, 1080p, widescreen format, sharp_focus',
          label: '1920х1080 16:9 (Full HD)'
        };
      case '1280x720':
        return {
          w: 1280,
          h: 720,
          aspect_ratio: '16:9',
          prompt: 'high_definition, 720p, widescreen format, sharp_focus',
          label: '1280х720 16:9 (HD)'
        };
      case '1080x720':
        return {
          w: 1080,
          h: 720,
          aspect_ratio: '3:2',
          prompt: 'high_definition, 720p, 3:2 aspect ratio, sharp_focus',
          label: '1080х720 3:2 (Classic)'
        };
      case '720x1280':
        return {
          w: 720,
          h: 1280,
          aspect_ratio: '9:16',
          prompt: 'vertical mobile format, portrait mode, 720p, 9:16 ratio, sharp_focus',
          label: '720х1280 9:16 (Vertical)'
        };
    }
  };

  const currentMeta = getResolutionMeta(selectedResOption);

  const nonBackdropClips = clips.filter(c => c.trackType !== 'backdrop' && c.trackId !== 'track-backdrop');
  const projectFullDurationSec = nonBackdropClips.length > 0
    ? Math.max(...nonBackdropClips.map(c => c.startTimeSec + c.durationSec))
    : (clips.length > 0 ? Math.max(...clips.map(c => c.startTimeSec + c.durationSec)) : Math.max(10, totalDurationSec));
  const exportDurationSec = Math.max(3, projectFullDurationSec);

  const handleStartExport = async () => {
    setIsExporting(true);
    abortExportRef.current = false;
    onExportStateChange?.(true);
    setProgress(0);
    setCurrentRenderTimeSec(0);
    setErrorMsg(null);
    setDownloadUrl(null);

    const { w, h } = getResolutionMeta(selectedResOption);
    const isAviSelected = selectedResOption === '800x480-avi';

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = w;
    exportCanvas.height = h;
    const ctx = exportCanvas.getContext('2d');

    if (!ctx) {
      setErrorMsg('Не удалось создать Canvas Context для видео');
      setIsExporting(false);
      onExportStateChange?.(false);
      return;
    }

    const previewCanvas = previewCanvasRef.current;
    const previewCtx = previewCanvas ? previewCanvas.getContext('2d') : null;

    const loadedVideos: { [clipId: string]: HTMLVideoElement } = {};
    const stopCallbacks: (() => void)[] = [];

    try {
      const loadedImages: { [url: string]: HTMLImageElement } = {};
      const mediaPromises = clips.map((clip) => {
        if (clip.type === 'video' && clip.url) {
          return new Promise<void>((resolve) => {
            const vid = document.createElement('video');
            if (!clip.url.startsWith('blob:') && !clip.url.startsWith('data:')) {
              vid.crossOrigin = 'anonymous';
            }
            vid.src = clip.url;
            vid.muted = true;
            vid.playsInline = true;
            vid.preload = 'auto';
            vid.onloadeddata = () => {
              loadedVideos[clip.id] = vid;
              resolve();
            };
            vid.onerror = () => resolve();
            setTimeout(() => {
              loadedVideos[clip.id] = vid;
              resolve();
            }, 2000);
          });
        }

        const url = clip.thumbnailUrl || clip.url;
        if (!url || clip.type === 'audio' || clip.type === 'text') return Promise.resolve();
        return new Promise<void>((resolve) => {
          const img = new Image();
          if (!url.startsWith('blob:') && !url.startsWith('data:')) {
            img.crossOrigin = 'anonymous';
          }
          img.onload = () => {
            loadedImages[url] = img;
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        });
      });
      await Promise.all(mediaPromises);

      if (abortExportRef.current) return;

      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const exportAudioCtx = new AudioCtxClass();
      if (exportAudioCtx.state === 'suspended') {
        await exportAudioCtx.resume();
      }

      const audioDest = exportAudioCtx.createMediaStreamDestination();
      const monitorGain = exportAudioCtx.createGain();
      monitorGain.gain.value = previewMuted ? 0 : 0.7;
      monitorGain.connect(exportAudioCtx.destination);

      const audioClips = clips.filter(c => c.type === 'audio' || c.trackType === 'background-audio' || c.trackType === 'voice-audio');
      let hasAnyAudio = false;

      for (const aClip of audioClips) {
        const url = aClip.url;
        if (!url) continue;

        try {
          const resp = await fetch(url);
          const ab = await resp.arrayBuffer();
          const buffer = await exportAudioCtx.decodeAudioData(ab);

          const srcNode = exportAudioCtx.createBufferSource();
          srcNode.buffer = buffer;

          const gainNode = exportAudioCtx.createGain();
          const isVoice = aClip.trackType === 'voice-audio';
          gainNode.gain.value = isVoice ? (audioMix?.voiceVolume ?? 0.9) : (audioMix?.musicVolume ?? 0.7);

          srcNode.connect(gainNode);
          gainNode.connect(audioDest);
          gainNode.connect(monitorGain);

          const startOffset = Math.max(0, aClip.startTimeSec);
          srcNode.start(exportAudioCtx.currentTime + startOffset);
          stopCallbacks.push(() => {
            try { srcNode.stop(); } catch {}
          });
          hasAnyAudio = true;
        } catch {}
      }

      Object.entries(loadedVideos).forEach(([clipId, vidEl]) => {
        const vClip = clips.find(c => c.id === clipId);
        if (!vClip) return;
        try {
          const audioVid = document.createElement('video');
          audioVid.src = vidEl.src;
          audioVid.muted = false;
          audioVid.volume = audioMix?.musicVolume ?? 0.8;
          const srcNode = exportAudioCtx.createMediaElementSource(audioVid);
          srcNode.connect(audioDest);
          srcNode.connect(monitorGain);

          const startTimer = setTimeout(() => {
            audioVid.currentTime = 0;
            audioVid.play().catch(() => {});
          }, Math.max(0, vClip.startTimeSec * 1000));

          stopCallbacks.push(() => {
            clearTimeout(startTimer);
            try { audioVid.pause(); } catch {}
          });
          hasAnyAudio = true;
        } catch {}
      });

      if (!hasAnyAudio) {
        const osc = exportAudioCtx.createOscillator();
        const silentGain = exportAudioCtx.createGain();
        silentGain.gain.value = 0.00001;
        osc.connect(silentGain);
        silentGain.connect(audioDest);
        osc.start();
        stopCallbacks.push(() => {
          try { osc.stop(); } catch {}
        });
      }

      const canvasStream = exportCanvas.captureStream(30);
      const videoTrack = canvasStream.getVideoTracks()[0];
      const audioTrack = audioDest.stream.getAudioTracks()[0];

      const combinedTracks: MediaStreamTrack[] = [];
      if (videoTrack) combinedTracks.push(videoTrack);
      if (audioTrack) combinedTracks.push(audioTrack);

      const combinedStream = new MediaStream(combinedTracks);

      const preferredMimes = [
        'video/mp4;codecs=avc1,mp4a.40.2',
'video/mp4;codecs=avc1',
'video/mp4',
'video/webm;codecs=vp9,opus',
'video/webm;codecs=vp8,opus',
'video/webm'
];
let selectedMime = 'video/webm';
for (const m of preferredMimes) {
if (MediaRecorder.isTypeSupported(m)) {
selectedMime = m;
break;
}
}
const extension = isAviSelected ? 'avi' : (selectedMime.includes('mp4') ? 'mp4' : 'webm');
setDownloadExt(extension);
const recorder = new MediaRecorder(combinedStream, {
mimeType: selectedMime,
videoBitsPerSecond: isAviSelected ? 3500000 : (selectedResOption === '1920x1080' ? 12000000 : 8000000)
});
const chunks: Blob[] = [];
recorder.ondataavailable = (e) => {
if (e.data && e.data.size > 0) chunks.push(e.data);
};
recorder.onstop = () => {
stopCallbacks.forEach(fn => fn());
Object.values(loadedVideos).forEach(v => { try { v.pause(); } catch {} });
try { exportAudioCtx.close(); } catch {}
if (chunks.length > 0) {
const blob = new Blob(chunks, { type: isAviSelected ? 'video/x-msvideo' : selectedMime });
const url = URL.createObjectURL(blob);
setDownloadUrl(url);
setProgress(100);
setIsExporting(false);
onExportStateChange?.(false);
try {
confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
} catch {}
} else {
setErrorMsg('Файл не скомпилирован: поток данных пуст');
setIsExporting(false);
onExportStateChange?.(false);
}
};
recorder.start(250);
const startTime = performance.now();
const durationMs = exportDurationSec * 1000;
const visualTracks = (tracks && tracks.length > 0 ? tracks : [
{ id: 'track-video', type: 'main-video' as const, title: 'Video', isVisible: true }
]).filter(t => t.type !== 'background-audio' && t.type !== 'voice-audio' && t.type !== 'backdrop' && t.isVisible !== false);
const backdropClip = clips.find(c => c.trackType === 'backdrop' || c.trackId === 'track-backdrop');
const renderFrame = () => {
if (abortExportRef.current) {
stopCallbacks.forEach(fn => fn());
Object.values(loadedVideos).forEach(v => { try { v.pause(); } catch {} });
try { exportAudioCtx.close(); } catch {}
if (recorder.state === 'recording') recorder.stop();
return;
}
const now = performance.now();
const elapsedMs = now - startTime;
const timeSec = elapsedMs / 1000;
setCurrentRenderTimeSec(Math.min(exportDurationSec, timeSec));
setProgress(Math.min(99, Math.round((timeSec / exportDurationSec) * 100)));
ctx.fillStyle = '#05070a';
ctx.fillRect(0, 0, w, h);
if (backdropClip) {
const bgUrl = backdropClip.thumbnailUrl || backdropClip.url;
const bgImg = bgUrl ? loadedImages[bgUrl] : null;
if (bgImg) {
const naturalW = bgImg.naturalWidth || w;
const naturalH = bgImg.naturalHeight || h;
const imgAspect = naturalW / naturalH;
const canvasAspect = w / h;
let drawW = w, drawH = h, drawX = 0, drawY = 0;
if (imgAspect > canvasAspect) {
drawH = w / imgAspect;
drawY = (h - drawH) / 2;
} else {
drawW = h * imgAspect;
drawX = (w - drawW) / 2;
}
ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);
}
}
visualTracks.forEach((track) => {
const activeClip = clips.find(c =>
(c.trackId ? c.trackId === track.id : c.trackType === track.type) &&
timeSec >= c.startTimeSec && timeSec < (c.startTimeSec + c.durationSec)
);
if (!activeClip) return;
let source: CanvasImageSource | null = null;
let naturalW = 640;
let naturalH = 360;
if (activeClip.type === 'video' && loadedVideos[activeClip.id]) {
const vid = loadedVideos[activeClip.id];
if (vid.paused) vid.play().catch(() => {});
if (vid.readyState >= 2 && vid.videoWidth > 0) {
source = vid;
naturalW = vid.videoWidth;
naturalH = vid.videoHeight;
}
}
if (!source) {
const clipUrl = activeClip.thumbnailUrl || activeClip.url;
const img = clipUrl ? loadedImages[clipUrl] : null;
if (img && img.naturalWidth > 0) {
source = img;
naturalW = img.naturalWidth;
naturalH = img.naturalHeight;
}
}
if (!source) return;
const imgAspect = naturalW / naturalH;
const canvasAspect = w / h;
let drawW = w, drawH = h, drawX = 0, drawY = 0;
if (activeClip.transform) {
const tr = activeClip.transform;
const boxW = w * (tr.widthPercent / 100);
const boxH = h * (tr.heightPercent / 100);
const boxAspect = boxW / boxH;
if (imgAspect > boxAspect) {
drawW = boxW;
drawH = boxW / imgAspect;
} else {
drawH = boxH;
drawW = boxH * imgAspect;
}
drawX = (w * (tr.xPercent / 100)) - drawW / 2;
drawY = (h * (tr.yPercent / 100)) - drawH / 2;
} else {
if (imgAspect > canvasAspect) {
drawH = h;
drawW = h * imgAspect;
drawX = (w - drawW) / 2;
} else {
drawW = w;
drawH = w / imgAspect;
drawY = (h - drawH) / 2;
}
}
let alpha = 1.0;
const timeInClip = timeSec - activeClip.startTimeSec;
const inDur = activeClip.transitionInDurationSec || 0.8;
const timeLeft = (activeClip.startTimeSec + activeClip.durationSec) - timeSec;
const outDur = activeClip.transitionOutDurationSec || 0.8;
if (activeClip.transitionIn && activeClip.transitionIn !== 'none' && timeInClip < inDur) {
alpha = Math.max(0, Math.min(1, timeInClip / inDur));
} else if (activeClip.transitionOut && activeClip.transitionOut !== 'none' && timeLeft < outDur) {
alpha = Math.max(0, Math.min(1, timeLeft / outDur));
}
ctx.save();
ctx.globalAlpha = alpha;
ctx.drawImage(source, drawX, drawY, drawW, drawH);
ctx.restore();
});
const activeOverlays = clips.filter(c =>
c.trackType === 'overlay' &&
(c.overlayConfig?.mode === 'full-length' || (timeSec >= c.startTimeSec && timeSec < (c.startTimeSec + c.durationSec)))
);
activeOverlays.forEach(oClip => {
const oUrl = oClip.thumbnailUrl || oClip.url;
const oImg = oUrl ? loadedImages[oUrl] : null;
if (!oImg) return;
const conf = oClip.overlayConfig || { xPercent: 5, yPercent: 6, widthPercent: 20, heightPercent: 12, opacity: 0.95 };
ctx.save();
ctx.globalAlpha = conf.opacity ?? 0.95;
ctx.drawImage(oImg, (conf.xPercent / 100) * w, (conf.yPercent / 100) * h, (conf.widthPercent / 100) * w, (conf.heightPercent / 100) * h);
ctx.restore();
});
const activeTextClips = clips.filter(c =>
c.type === 'text' && c.textConfig &&
timeSec >= c.startTimeSec && timeSec < (c.startTimeSec + c.durationSec)
);
activeTextClips.forEach(tClip => {
const cfg = tClip.textConfig!;
const scaleFactor = w / 640;
const fontSize = Math.max(12, Math.round((cfg.fontSize || 36) * scaleFactor));
ctx.save();
ctx.font = (cfg.isItalic ? 'italic ' : '') + (cfg.isBold ? 'bold ' : '') + fontSize + 'px ' + (cfg.fontFamily || 'Segoe UI');
ctx.textBaseline = 'middle';
const tx = (w * (cfg.xPercent / 100));
const ty = (h * (cfg.yPercent / 100));
const boxW = w * (cfg.widthPercent / 100);
const pad = 16 * scaleFactor;
let textX = tx;
if (cfg.align === 'left') { ctx.textAlign = 'left'; textX = tx - boxW / 2 + pad; }
else if (cfg.align === 'right') { ctx.textAlign = 'right'; textX = tx + boxW / 2 - pad; }
else { ctx.textAlign = 'center'; textX = tx; }
const lines = (cfg.text || '').split('\n');
const lineH = fontSize * 1.25;
const startLineY = ty - ((lines.length - 1) * lineH) / 2;
lines.forEach((line, lIdx) => {
const lineY = startLineY + lIdx * lineH;
if (line) {
if (cfg.hasOutline) {
ctx.strokeStyle = cfg.outlineColor || '#000000';
ctx.lineWidth = 4 * scaleFactor;
ctx.strokeText(line, textX, lineY);
}
ctx.fillStyle = cfg.color || '#ffffff';
ctx.fillText(line, textX, lineY);
}
});
ctx.restore();
});
if (previewCtx && previewCanvas) {
previewCtx.drawImage(exportCanvas, 0, 0, previewCanvas.width, previewCanvas.height);
}
if (elapsedMs < durationMs) {
requestAnimationFrame(renderFrame);
} else {
if (recorder.state === 'recording') recorder.stop();
}
};
requestAnimationFrame(renderFrame);
} catch (err: unknown) {
console.error('Export error:', err);
setErrorMsg(err instanceof Error ? err.message : 'Ошибка компиляции видео');
setIsExporting(false);
onExportStateChange?.(false);
}
};
const handleDownloadAndReturn = () => {
if (!downloadUrl) return;
const a = document.createElement('a');
a.href = downloadUrl;
const filePrefix = selectedResOption === '800x480-avi' ? 'izumrud_800x480' : ('video_export_' + selectedResOption);
a.download = filePrefix + '.' + downloadExt;
document.body.appendChild(a);
a.click();
document.body.removeChild(a);
setTimeout(() => {
onClose();
}, 400);
};
const handleCancelExport = () => {
abortExportRef.current = true;
setIsExporting(false);
onExportStateChange?.(false);
setProgress(0);
setCurrentRenderTimeSec(0);
};
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 select-none">
      <div className="bg-[#1f242d] border border-slate-700 w-full max-w-lg rounded-xl shadow-2xl p-5 text-slate-200">
        
        <div className="flex items-center justify-between pb-3 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center">
              <Film className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm">Экспорт готового видео</h3>
              <p className="text-[11px] text-slate-400">Сохранение в AVI 800x480 или MP4 HD со звуком</p>
            </div>
          </div>
          <button 
            onClick={isExporting ? handleCancelExport : onClose} 
            className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-4 space-y-3.5 text-xs">
          <div className="relative rounded-lg overflow-hidden border border-slate-700 bg-black aspect-video flex items-center justify-center">
            <canvas ref={previewCanvasRef} width={320} height={180} className="w-full h-full object-contain" />
            {!isExporting && !downloadUrl && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/70 text-slate-300 gap-1.5 p-4 text-center">
                <Eye className="w-6 h-6 text-slate-400 opacity-80" />
                <span className="text-[11px] font-medium">Экран мониторинга компиляции</span>
                <span className="text-[9.5px] text-slate-400">Нажмите «Начать экспорт» для записи ролика</span>
              </div>
            )}
            {isExporting && (
              <div className="absolute top-2 left-2 flex items-center gap-2 bg-black/75 px-2 py-0.5 rounded border border-rose-500/40 text-[10px] text-rose-300 font-mono">
                <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                <span>REC • {currentRenderTimeSec.toFixed(1)}s / {exportDurationSec.toFixed(1)}s</span>
              </div>
            )}
          </div>

          <div className="bg-slate-800/80 p-3.5 rounded-lg border border-slate-700/80 space-y-2.5">
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400">Длительность записи:</span>
              <span className="font-mono text-amber-300 font-bold bg-slate-900/60 px-2 py-0.5 rounded border border-slate-700">
                {exportDurationSec.toFixed(1)} сек
              </span>
            </div>

            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400">Выбранный формат:</span>
              <span className="font-mono text-emerald-400 font-medium">{currentMeta.label}</span>
            </div>

            <div className="pt-1.5 border-t border-slate-700/60 flex flex-col gap-1.5">
              <span className="text-slate-400 text-[10.5px]">Выберите формат и разрешение:</span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: '800x480-avi' as const, label: '800х480 .AVI (Стандарт)' },
                  { id: '1920x1080' as const, label: '1920х1080 16:9 (Full HD)' },
                  { id: '1280x720' as const, label: '1280х720 16:9 (HD)' },
                  { id: '1080x720' as const, label: '1080х720 3:2' },
                  { id: '720x1280' as const, label: '720х1280 9:16' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isExporting}
                    onClick={() => setSelectedResOption(opt.id)}
                    className={
                      'px-2 py-1.5 rounded text-[11px] font-medium cursor-pointer text-center border ' +
                      (selectedResOption === opt.id
                        ? 'bg-rose-600 text-white border-rose-500 font-bold'
                        : 'bg-slate-700/70 hover:bg-slate-700 text-slate-300 border-slate-600')
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {isExporting && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] text-slate-300">
                <span>Рендеринг видео: {currentRenderTimeSec.toFixed(1)}s / {exportDurationSec.toFixed(1)}s</span>
                <span className="font-mono text-amber-400 font-bold">{progress}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                <div style={{ width: progress + '%' }} className="h-full bg-emerald-500" />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-2.5 bg-rose-950/50 border border-rose-800/80 rounded-lg text-rose-300 flex items-center gap-2 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {downloadUrl && (
            <div className="p-3 bg-emerald-950/70 border border-emerald-600/80 rounded-lg flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-300">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
                <div>
                  <div className="font-semibold text-xs">Видео скомпилировано</div>
                  <div className="text-[10px] text-emerald-400/80">Формат .{downloadExt.toUpperCase()} • {currentMeta.w}x{currentMeta.h}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDownloadAndReturn}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Скачать файл</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex justify-between items-center pt-3 border-t border-slate-700">
          <button
            type="button"
            onClick={() => setPreviewMuted(prev => !prev)}
            className="text-[10px] text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
          >
            {previewMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
            <span>{previewMuted ? 'Звук предпросмотра выкл' : 'Звук предпросмотра вкл'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={isExporting ? handleCancelExport : onClose}
              className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs cursor-pointer"
            >
              {isExporting ? 'Отмена' : 'Закрыть'}
            </button>

            {!downloadUrl && (
              <button
                type="button"
                onClick={handleStartExport}
                disabled={isExporting}
                className={
                  'flex items-center gap-1.5 px-4 py-1.5 rounded text-xs font-semibold text-white cursor-pointer ' +
                  (isExporting ? 'bg-slate-700 text-slate-400 cursor-not-allowed' : 'bg-rose-600 hover:bg-rose-500')
                }
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isExporting ? 'Идет рендеринг...' : 'Начать экспорт'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};




);
};
