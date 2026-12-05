import React, { useRef, useEffect, useState, useCallback } from 'react';
import { TimelineClip, TimelineTrack, AudioMixSettings, ClipTransformConfig, VideoResolutionConfig, TextClipConfig } from '../types';
import { 
  Play, Pause, Square, SkipBack, SkipForward, Music, Mic, Maximize2, Columns, Rows, Monitor, Type 
} from 'lucide-react';

interface VideoPlayerPreviewProps {
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  currentTimeSec: number;
  totalDurationSec: number;
  isPlaying: boolean;
  audioMix: AudioMixSettings;
  resolution: VideoResolutionConfig;
  selectedClipId?: string | null;
  isTextEditing?: boolean;
  onTogglePlayPause: () => void;
  onStop: () => void;
  onSeek: (timeSec: number) => void;
  onMusicVolumeChange: (vol: number) => void;
  onVoiceVolumeChange: (vol: number) => void;
  onUpdateClipTransform?: (clipId: string, transform: ClipTransformConfig) => void;
  onUpdateTextConfig?: (clipId: string, config: TextClipConfig) => void;
  onEditTextClip?: (clip: TimelineClip) => void;
  editingTextClip?: TimelineClip | null;
}

export const VideoPlayerPreview: React.FC<VideoPlayerPreviewProps> = ({
  tracks,
  clips,
  currentTimeSec,
  totalDurationSec,
  isPlaying,
  audioMix,
  resolution,
  selectedClipId: propSelectedClipId,
  isTextEditing = false,
  editingTextClip,
  onTogglePlayPause,
  onStop,
  onSeek,
  onMusicVolumeChange,
  onVoiceVolumeChange,
  onUpdateClipTransform,
  onUpdateTextConfig,
  onEditTextClip
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const screenContainerRef = useRef<HTMLDivElement>(null);

  // Кэш HTML5 <video> элементов и картинок для живого предпросмотра без мерцания
  const videoElementsRef = useRef<{ [clipId: string]: HTMLVideoElement }>({});
  const imageElementsRef = useRef<{ [url: string]: HTMLImageElement }>({});

  const [splitMode, setSplitMode] = useState<'none' | 'vertical' | 'horizontal'>('none');
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [isBackdropSelected, setIsBackdropSelected] = useState(false);
  const [isFrameDismissed, setIsFrameDismissed] = useState(false);

  useEffect(() => {
    if (isTextEditing) {
      setIsFrameDismissed(false);
    }
  }, [isTextEditing]);

  const effectiveSelectedClipId = propSelectedClipId !== undefined ? propSelectedClipId : selectedClipId;

  const [dragAction, setDragAction] = useState<'move' | 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'se' | 'sw' | null>(null);
  const [dragStartMouse, setDragStartMouse] = useState<{ x: number; y: number } | null>(null);
  const [initialTransform, setInitialTransform] = useState<ClipTransformConfig | null>(null);
  const [imageSizes, setImageSizes] = useState<{ [id: string]: { width: number; height: number } }>({});

  const visibleVisualTracks = tracks.filter(
    t => t.type !== 'background-audio' && t.type !== 'voice-audio' && t.type !== 'backdrop' && t.isVisible !== false
  );

  const activeTrackClips: { track: TimelineTrack; clip: TimelineClip; trackIndex: number }[] = [];
  visibleVisualTracks.forEach((track, idx) => {
    const c = clips.find(clip => 
      (clip.trackId ? clip.trackId === track.id : clip.trackType === track.type) &&
      currentTimeSec >= clip.startTimeSec && currentTimeSec < (clip.startTimeSec + clip.durationSec)
    );
    if (c) {
      activeTrackClips.push({ track, clip: c, trackIndex: idx });
    }
  });

  // Синхронизация скрытых <video> элементов с текущим временем и Play/Pause
  useEffect(() => {
    const videoClips = clips.filter(c => c.type === 'video' && c.url);
    const activeIds = new Set(videoClips.map(c => c.id));

    // Удаляем старые <video> для удаленных клипов
    Object.keys(videoElementsRef.current).forEach(id => {
      if (!activeIds.has(id)) {
        try {
          videoElementsRef.current[id].pause();
          videoElementsRef.current[id].src = '';
        } catch {}
        delete videoElementsRef.current[id];
      }
    });

    videoClips.forEach(vClip => {
      let vid = videoElementsRef.current[vClip.id];
      if (!vid) {
        vid = document.createElement('video');
        vid.src = vClip.url;
        vid.muted = false;
        vid.playsInline = true;
        vid.preload = 'auto';
        videoElementsRef.current[vClip.id] = vid;
      }

      const isClipActive = currentTimeSec >= vClip.startTimeSec && currentTimeSec < (vClip.startTimeSec + vClip.durationSec);
      if (isClipActive) {
        const localTime = Math.max(0, currentTimeSec - vClip.startTimeSec);
        vid.volume = audioMix.musicVolume;
        if (Math.abs(vid.currentTime - localTime) > 0.35) {
          try { vid.currentTime = localTime; } catch {}
        }
        if (isPlaying && vid.paused) {
          vid.play().catch(() => {});
        } else if (!isPlaying && !vid.paused) {
          vid.pause();
        }
      } else {
        if (!vid.paused) vid.pause();
      }
    });
  }, [clips, currentTimeSec, isPlaying, audioMix.musicVolume]);

  // Очистка при размонтировании
  useEffect(() => {
    return () => {
      Object.values(videoElementsRef.current).forEach(v => {
        try { v.pause(); v.src = ''; } catch {}
      });
    };
  }, []);

  const backdropClip = clips.find(c => 
    (c.trackType === 'backdrop' || c.trackId === 'track-backdrop') &&
    currentTimeSec >= c.startTimeSec && currentTimeSec < (c.startTimeSec + c.durationSec)
  ) || clips.find(c => c.trackType === 'backdrop' || c.trackId === 'track-backdrop');

  const activeTextClips = clips.filter(c => 
    c.type === 'text' && c.textConfig &&
    (
      (currentTimeSec >= c.startTimeSec && currentTimeSec < (c.startTimeSec + c.durationSec)) ||
      (effectiveSelectedClipId ? c.id === effectiveSelectedClipId : false)
    )
  );
  const activeTextClip = activeTextClips[0] || null;

  const [initialTextConfig, setInitialTextConfig] = useState<TextClipConfig | null>(null);

  const getTextBounds = useCallback((clip: TimelineClip | null): { widthPercent: number; heightPercent: number } => {
    if (!clip || !clip.textConfig) return { widthPercent: 50, heightPercent: 20 };
    const cfg = clip.textConfig;
    if (cfg.mode === 'scrolling') {
      return {
        widthPercent: cfg.widthPercent || 85,
        heightPercent: cfg.heightPercent || 70
      };
    }
    const displayText = cfg.text !== undefined && cfg.text !== null && cfg.text !== '' ? cfg.text : 'Enter text\nhere';
    const lines = displayText.split('\n');

    const scaleFactor = resolution.width / 640;
    const fontSize = Math.max(12, Math.round((cfg.fontSize || 36) * scaleFactor));
    const lineHeight = fontSize * 1.25;

    const offscreen = document.createElement('canvas');
    const ctx = offscreen.getContext('2d');
    let maxW = 40 * scaleFactor;
    if (ctx) {
      ctx.font = `${cfg.isItalic ? 'italic ' : ''}${cfg.isBold ? 'bold ' : ''}${fontSize}px ${cfg.fontFamily || 'Segoe UI'}`;
      lines.forEach(l => {
        const w = ctx.measureText(l || ' ').width;
        if (w > maxW) maxW = w;
      });
    }

    const padX = 32 * scaleFactor;
    const padY = 20 * scaleFactor;
    const boxW = maxW + padX;
    const boxH = Math.max(lineHeight, lines.length * lineHeight) + padY;

    return {
      widthPercent: Math.max(12, Math.min(96, (boxW / resolution.width) * 100)),
      heightPercent: Math.max(6, Math.min(90, (boxH / resolution.height) * 100))
    };
  }, [resolution]);

  const getEffectiveTransform = useCallback((clip: TimelineClip, trackIndex: number): ClipTransformConfig => {
    if (clip.transform) return clip.transform;

    if (splitMode === 'vertical') {
      if (trackIndex === 0) {
        return { xPercent: 25, yPercent: 50, widthPercent: 50, heightPercent: 100 };
      } else {
        return { xPercent: 75, yPercent: 50, widthPercent: 50, heightPercent: 100 };
      }
    } else if (splitMode === 'horizontal') {
      if (trackIndex === 0) {
        return { xPercent: 50, yPercent: 25, widthPercent: 100, heightPercent: 50 };
      } else {
        return { xPercent: 50, yPercent: 75, widthPercent: 100, heightPercent: 50 };
      }
    }

    return { xPercent: 50, yPercent: 50, widthPercent: 100, heightPercent: 100 };
  }, [splitMode]);

  const currentlyEditingClip: TimelineClip | null = (() => {
    if (isTextEditing) {
      if (editingTextClip) return editingTextClip;
      if (activeTextClip) return activeTextClip;
      const anyText = clips.find(c => c.type === 'text' && c.textConfig);
      if (anyText) return anyText;
    }
    if (activeTextClip && effectiveSelectedClipId === activeTextClip.id) {
      return activeTextClip;
    }
    const foundText = clips.find(c => c.id === effectiveSelectedClipId && c.type === 'text');
    if (foundText) {
      return foundText;
    }
    if (activeTextClip && (!selectedClipId || selectedClipId === activeTextClip.id)) {
      return activeTextClip;
    }
    if (isBackdropSelected) {
      return backdropClip || null;
    }
    const foundPhoto = activeTrackClips.find(item => item.clip.id === effectiveSelectedClipId)?.clip;
    if (foundPhoto) {
      return foundPhoto;
    }
    if (activeTextClip) {
      return activeTextClip;
    }
    return activeTrackClips[0]?.clip || null;
  })();

  const editingTrackIndex = activeTrackClips.findIndex(item => item.clip.id === currentlyEditingClip?.id);
  const currentTransform: ClipTransformConfig = currentlyEditingClip 
    ? (currentlyEditingClip.type === 'text' && currentlyEditingClip.textConfig
        ? {
            xPercent: currentlyEditingClip.textConfig.xPercent ?? 50,
            yPercent: currentlyEditingClip.textConfig.yPercent ?? 50,
            widthPercent: currentlyEditingClip.textConfig.widthPercent ?? 50,
            heightPercent: currentlyEditingClip.textConfig.heightPercent ?? 30
          }
        : getEffectiveTransform(currentlyEditingClip, editingTrackIndex >= 0 ? editingTrackIndex : 0))
    : { xPercent: 50, yPercent: 50, widthPercent: 100, heightPercent: 100 };

const formatTimecode = (sec: number) => {
const safeSec = Math.max(0, sec);
const m = Math.floor(safeSec / 60);
const s = Math.floor(safeSec % 60);
return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};
// Отрисовка кадра на холсте (поддерживает и живое , и фото)
useEffect(() => {
const canvas = canvasRef.current;
if (!canvas) return;
const ctx = canvas.getContext('2d');
if (!ctx) return;
const width = canvas.width;
const height = canvas.height;
const getCachedImage = (url: string) => {
let img = imageElementsRef.current[url];
if (!img) {
img = new Image();
if (!url.startsWith('blob:') && !url.startsWith('data:')) {
img.crossOrigin = 'anonymous';
}
img.src = url;
imageElementsRef.current[url] = img;
}
return img;
};
// 1. Отрисовка фона
if (backdropClip && (backdropClip.thumbnailUrl || backdropClip.url)) {
const bgUrl = backdropClip.thumbnailUrl || backdropClip.url;
const bgImg = getCachedImage(bgUrl);
const bgTr = backdropClip.transform;
const drawBackdrop = () => {
const naturalW = bgImg.naturalWidth || width;
const naturalH = bgImg.naturalHeight || height;
if (!imageSizes[backdropClip.id] && bgImg.naturalWidth) {
setImageSizes(prev => ({ ...prev, [backdropClip.id]: { width: naturalW, height: naturalH } }));
}
ctx.save();
ctx.imageSmoothingEnabled = true;
ctx.imageSmoothingQuality = 'high';
if (!bgTr) {
const imgAspect = naturalW / naturalH;
const canvasAspect = width / height;
if (Math.abs(imgAspect - canvasAspect) > 0.04) {
ctx.save();
ctx.filter = 'blur(16px) brightness(0.65)';
ctx.drawImage(bgImg, -20, -20, width + 40, height + 40);
ctx.restore();
}
let drawW = width;
let drawH = height;
let drawX = 0;
let drawY = 0;
if (imgAspect > canvasAspect) {
drawW = width;
drawH = width / imgAspect;
drawX = 0;
drawY = (height - drawH) / 2;
} else {
drawH = height;
drawW = height * imgAspect;
drawX = (width - drawW) / 2;
drawY = 0;
}
ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);
} else {
const bgW = width * (bgTr.widthPercent / 100);
const bgH = height * (bgTr.heightPercent / 100);
const bgX = (width * (bgTr.xPercent / 100)) - bgW / 2;
const bgY = (height * (bgTr.yPercent / 100)) - bgH / 2;
ctx.drawImage(bgImg, bgX, bgY, bgW, bgH);
}
ctx.restore();
};
if (bgImg.complete && bgImg.naturalWidth > 0) {
drawBackdrop();
} else {
bgImg.onload = drawBackdrop;
}
} else {
const grad = ctx.createLinearGradient(0, 0, width, height);
grad.addColorStop(0, '#10141e');
grad.addColorStop(1, '#1a202c');
ctx.fillStyle = grad;
ctx.fillRect(0, 0, width, height);
}
// 2. Отрисовка всех подключенных дорожек (живое видео или фото)
activeTrackClips.forEach(({ clip, trackIndex }) => {
const vidEl = clip.type === 'video' ? videoElementsRef.current[clip.id] : null;
const hasReadyVideo = vidEl && vidEl.readyState >= 2 && vidEl.videoWidth > 0;
const mediaUrl = clip.thumbnailUrl || clip.url;
if (!hasReadyVideo && !mediaUrl) return;
const img = (!hasReadyVideo && mediaUrl) ? getCachedImage(mediaUrl) : null;
const drawVisualSource = (source: CanvasImageSource, naturalW: number, naturalH: number, alpha = 1.0) => {
if (!imageSizes[clip.id] && naturalW > 0) {
setImageSizes(prev => ({ ...prev, [clip.id]: { width: naturalW, height: naturalH } }));
}
const imgAspect = naturalW / naturalH;
const tr = getEffectiveTransform(clip, trackIndex);
let drawW: number;
let drawH: number;
let drawX: number;
let drawY: number;
if (!clip.transform && splitMode === 'none') {
const targetAspect = width / height;
if (imgAspect > targetAspect) {
drawH = height;
drawW = height * imgAspect;
drawX = (width - drawW) / 2;
drawY = 0;
} else {
drawW = width;
drawH = width / imgAspect;
drawX = 0;
drawY = (height - drawH) / 2;
}
} else {
const boxW = width * (tr.widthPercent / 100);
const boxH = height * (tr.heightPercent / 100);
const boxAspect = boxW / boxH;
if (imgAspect > boxAspect) {
drawW = boxW;
drawH = boxW / imgAspect;
} else {
drawH = boxH;
drawW = boxH * imgAspect;
}
const centerX = width * (tr.xPercent / 100);
const centerY = height * (tr.yPercent / 100);
drawX = centerX - drawW / 2;
drawY = centerY - drawH / 2;
}
ctx.save();
ctx.globalAlpha = alpha;
if (tr.widthPercent < 98 || tr.heightPercent < 98) {
ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
ctx.shadowBlur = 8;
ctx.shadowOffsetX = 1;
ctx.shadowOffsetY = 2;
}
ctx.drawImage(source, drawX, drawY, drawW, drawH);
ctx.restore();
};
const timeInClip = currentTimeSec - clip.startTimeSec;
const inDuration = clip.transitionInDurationSec || 1.0;
const inType = clip.transitionIn;
const timeLeftInClip = (clip.startTimeSec + clip.durationSec) - currentTimeSec;
const outDuration = clip.transitionOutDurationSec || 1.0;
const outType = clip.transitionOut;
let alpha = 1.0;
if (inType && inType !== 'none' && timeInClip < inDuration) {
alpha = Math.max(0, Math.min(1, timeInClip / inDuration));
} else if (outType && outType !== 'none' && timeLeftInClip < outDuration) {
alpha = Math.max(0, Math.min(1, timeLeftInClip / outDuration));
}
if (hasReadyVideo && vidEl) {
drawVisualSource(vidEl, vidEl.videoWidth, vidEl.videoHeight, alpha);
} else if (img) {
if (img.complete && img.naturalWidth > 0) {
drawVisualSource(img, img.naturalWidth, img.naturalHeight, alpha);
} else {
img.onload = () => drawVisualSource(img, img.naturalWidth || 640, img.naturalHeight || 360, alpha);
}
}
});
// 3. Отрисовка текстовых надписей и бегущих титров
const renderTextClips = clips.filter(c =>
c.type === 'text' && c.textConfig &&
(
(currentTimeSec >= c.startTimeSec && currentTimeSec < (c.startTimeSec + c.durationSec)) ||
(effectiveSelectedClipId ? c.id === effectiveSelectedClipId : false) ||
(isTextEditing && (c.id === selectedClipId || c.id === propSelectedClipId || (editingTextClip && c.id === editingTextClip.id)))
)
);
if (isTextEditing && editingTextClip && editingTextClip.textConfig && !renderTextClips.some(c => c.id === editingTextClip.id)) {
renderTextClips.push(editingTextClip);
}
renderTextClips.forEach(tClip => {
const cfg = tClip.textConfig!;
const isThisBeingEdited = isTextEditing && (tClip.id === (editingTextClip?.id || selectedClipId || propSelectedClipId));
const timeIn = currentTimeSec - tClip.startTimeSec;
const timeLeft = (tClip.startTimeSec + tClip.durationSec) - currentTimeSec;
let alpha = 1.0;
if (!isThisBeingEdited) {
if (cfg.appearanceAnimation === 'fade' && cfg.appearanceDurationSec && timeIn < cfg.appearanceDurationSec) {
alpha = Math.max(0, Math.min(1, timeIn / cfg.appearanceDurationSec));
} else if (cfg.disappearanceAnimation === 'fade' && cfg.disappearanceDurationSec && timeLeft < cfg.disappearanceDurationSec) {
alpha = Math.max(0, Math.min(1, timeLeft / cfg.disappearanceDurationSec));
}
}
ctx.save();
ctx.globalAlpha = alpha;
const tx = (width * (cfg.xPercent / 100));
const ty = (height * (cfg.yPercent / 100));
if (cfg.mode === 'scrolling') {
const displayText = cfg.text !== undefined && cfg.text !== null ? cfg.text : '';
const lines = displayText.split('\n');
const speed = cfg.scrollSpeedLinesPerSec || 5;
const fontSize = Math.round((cfg.fontSize || 14) * (width / 640));
const lineHeight = fontSize * 1.4;
let startY: number;
if (isPlaying) {
const scrollDistance = (timeIn * speed * (fontSize * 0.8));
startY = height - scrollDistance;
} else if (isThisBeingEdited) {
const totalTextHeight = lines.length * lineHeight;
startY = ty - totalTextHeight / 2;
} else {
const scrollDistance = (timeIn * speed * (fontSize * 0.8));
startY = height - scrollDistance;
}
ctx.font = `${cfg.isItalic ? 'italic ' : ''}${cfg.isBold ? 'bold ' : ''}${fontSize}px ${cfg.fontFamily || 'Arial'}`;
ctx.textBaseline = 'middle';
const marginX = width * ((cfg.marginsPercent || 5) / 100);
let textX = marginX;
if (cfg.align === 'center') {
ctx.textAlign = 'center';
textX = width / 2;
} else if (cfg.align === 'right') {
ctx.textAlign = 'right';
textX = width - marginX;
} else {
ctx.textAlign = 'left';
textX = marginX;
}
lines.forEach((line, lIdx) => {
const lineY = startY + lIdx * lineHeight;
if (lineY > -50 && lineY < height + 50) {
if (cfg.hasOutline) {
ctx.strokeStyle = cfg.outlineColor || '#000000';
ctx.lineWidth = 3;
ctx.strokeText(line, textX, lineY);
}
ctx.fillStyle = cfg.color || '#ffffff';
ctx.fillText(line, textX, lineY);
}
});
} else {
const scaleFactor = width / 640;
const fontSize = Math.max(12, Math.round((cfg.fontSize || 36) * scaleFactor));
ctx.font = `${cfg.isItalic ? 'italic ' : ''}${cfg.isBold ? 'bold ' : ''}${fontSize}px ${cfg.fontFamily || 'Segoe UI'}`;
ctx.textBaseline = 'middle';
const displayText = cfg.text !== undefined && cfg.text !== null ? cfg.text : 'Enter text\nhere';
const bounds = getTextBounds(tClip);
const actualWPercent = cfg.widthPercent || bounds.widthPercent;
const actualHPercent = cfg.heightPercent || bounds.heightPercent;
const boxW = width * (actualWPercent / 100);
const boxH = height * (actualHPercent / 100);
const boxLeft = tx - boxW / 2;
const boxRight = tx + boxW / 2;
const boxTop = ty - boxH / 2;
if (cfg.backgroundColor && cfg.backgroundColor !== 'transparent') {
ctx.fillStyle = cfg.backgroundColor;
ctx.fillRect(boxLeft, boxTop, boxW, boxH);
}
const pad = 16 * scaleFactor;
if (cfg.isMultiColor && displayText.trim() === 'Enter text\nhere') {
const parts = [
{ t: 'Enter ', c: '#ffffff' },
{ t: 't', c: '#ff3333' },
{ t: 'e', c: '#22cc44' },
{ t: 'x', c: '#00ccff' },
{ t: 't', c: '#ffdd00' }
];
let line1W = 0;
parts.forEach(p => { line1W += ctx.measureText(p.t).width; });
const line2W = ctx.measureText('here').width;
let line1X: number;
let line2X: number;
if (cfg.align === 'left') {
line1X = boxLeft + pad;
line2X = boxLeft + pad;
} else if (cfg.align === 'right') {
line1X = boxRight - pad - line1W;
line2X = boxRight - pad - line2W;
} else {
line1X = tx - line1W / 2;
line2X = tx - line2W / 2;
}
const line1Y = ty - fontSize * 0.65;
const line2Y = ty + fontSize * 0.65;
ctx.textAlign = 'left';
let curX = line1X;
parts.forEach(p => {
const pw = ctx.measureText(p.t).width;
ctx.fillStyle = p.c;
ctx.strokeStyle = '#000000';
ctx.lineWidth = 4;
ctx.strokeText(p.t, curX, line1Y);
ctx.fillText(p.t, curX, line1Y);
curX += pw;
});
ctx.fillStyle = '#ffffff';
ctx.strokeStyle = '#000000';
ctx.lineWidth = 4;
ctx.strokeText('here', line2X, line2Y);
ctx.fillText('here', line2X, line2Y);
} else {
const lines = displayText.split('\n');
const lineH = fontSize * 1.25;
const startLineY = ty - ((lines.length - 1) * lineH) / 2;
lines.forEach((line, lIdx) => {
const lineY = startLineY + lIdx * lineH;
if (line) {
let textX = tx;
if (cfg.align === 'left') {
ctx.textAlign = 'left';
textX = boxLeft + pad;
} else if (cfg.align === 'right') {
ctx.textAlign = 'right';
textX = boxRight - pad;
} else {
ctx.textAlign = 'center';
textX = tx;
}
if (cfg.hasOutline) {
ctx.strokeStyle = cfg.outlineColor || '#000000';
ctx.lineWidth = 4;
ctx.strokeText(line, textX, lineY);
}
ctx.fillStyle = cfg.color || '#ffffff';
ctx.fillText(line, textX, lineY);
}
});
}
}
ctx.restore();
});
ctx.font = '10px monospace';
ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
ctx.textAlign = 'right';
ctx.fillText(`${resolution.label} • Изумруд Engine`, width - 12, height - 12);
}, [clips, currentTimeSec, backdropClip, activeTrackClips, imageSizes, getEffectiveTransform, resolution, effectiveSelectedClipId, isPlaying, isTextEditing, editingTextClip, getTextBounds, propSelectedClipId, selectedClipId, splitMode]);
const getRenderedOutline = (clip: TimelineClip | null, trackIndex: number) => {
if (!clip) return null;
if (clip.type === 'text') {
const bounds = getTextBounds(clip);
const w = clip.textConfig?.widthPercent || bounds.widthPercent;
const h = clip.textConfig?.heightPercent || bounds.heightPercent;
const x = clip.textConfig?.xPercent ?? 50;
const y = clip.textConfig?.yPercent ?? 50;
return {
left: Math.max(0, x - w / 2),
top: Math.max(0, y - h / 2),
width: w,
height: h
};
}
const tr = getEffectiveTransform(clip, trackIndex);
if (clip.trackType === 'backdrop') {
return {
left: Math.max(0, tr.xPercent - tr.widthPercent / 2),
top: Math.max(0, tr.yPercent - tr.heightPercent / 2),
width: tr.widthPercent,
height: tr.heightPercent
};
}
const natural = imageSizes[clip.id] || { width: resolution.width, height: resolution.height };
const imgAspect = natural.width / natural.height;
const canvasW = resolution.width;
const canvasH = resolution.height;
let drawW: number;
let drawH: number;
let drawX: number;
let drawY: number;
if (!clip.transform && splitMode === 'none') {
const targetAspect = canvasW / canvasH;
if (imgAspect > targetAspect) {
drawH = canvasH;
drawW = canvasH * imgAspect;
drawX = (canvasW - drawW) / 2;
drawY = 0;
} else {
drawW = canvasW;
drawH = canvasW / imgAspect;
drawX = 0;
drawY = (canvasH - drawH) / 2;
}
} else {
const boxW = canvasW * (tr.widthPercent / 100);
const boxH = canvasH * (tr.heightPercent / 100);
const boxAspect = boxW / boxH;
if (imgAspect > boxAspect) {
drawW = boxW;
drawH = boxW / imgAspect;
} else {
drawH = boxH;
drawW = boxH * imgAspect;
}
const centerX = canvasW * (tr.xPercent / 100);
const centerY = canvasH * (tr.yPercent / 100);
drawX = centerX - drawW / 2;
drawY = centerY - drawH / 2;
}
return {
left: (drawX / canvasW) * 100,
top: (drawY / canvasH) * 100,
width: (drawW / canvasW) * 100,
height: (drawH / canvasH) * 100
};
};
const activeOutline = currentlyEditingClip
? getRenderedOutline(currentlyEditingClip, editingTrackIndex >= 0 ? editingTrackIndex : 0)
: null;
const startDrag = (action: 'move' | 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'se' | 'sw', e: React.MouseEvent) => {
e.stopPropagation();
if (!currentlyEditingClip) return;
setDragAction(action);
setDragStartMouse({ x: e.clientX, y: e.clientY });
if (currentlyEditingClip.type === 'text' && currentlyEditingClip.textConfig) {
const bounds = getTextBounds(currentlyEditingClip);
setInitialTransform({
xPercent: currentlyEditingClip.textConfig.xPercent ?? 50,
yPercent: currentlyEditingClip.textConfig.yPercent ?? 50,
widthPercent: currentlyEditingClip.textConfig.widthPercent ?? bounds.widthPercent,
heightPercent: currentlyEditingClip.textConfig.heightPercent ?? bounds.heightPercent
});
setInitialTextConfig({ ...currentlyEditingClip.textConfig });
} else {
setInitialTransform({ ...currentTransform });
}
};
const handleMouseMove = useCallback((e: MouseEvent) => {
if (!dragAction || !dragStartMouse || !initialTransform || !currentlyEditingClip || !screenContainerRef.current) return;
const rect = screenContainerRef.current.getBoundingClientRect();
if (rect.width <= 0 || rect.height <= 0) return;
const deltaXPercent = ((e.clientX - dragStartMouse.x) / rect.width) * 100;
const deltaYPercent = ((e.clientY - dragStartMouse.y) / rect.height) * 100;
if (currentlyEditingClip.type === 'text' && currentlyEditingClip.textConfig && onUpdateTextConfig) {
let updated = { ...currentlyEditingClip.textConfig };
if (dragAction === 'move') {
const initX = initialTransform.xPercent;
const initY = initialTransform.yPercent;
updated.xPercent = Math.max(5, Math.min(95, Math.round(initX + deltaXPercent)));
updated.yPercent = Math.max(5, Math.min(95, Math.round(initY + deltaYPercent)));
} else {
const delta = (Math.abs(deltaXPercent) > Math.abs(deltaYPercent) ? deltaXPercent : deltaYPercent);
const factor = (dragAction === 'se' || dragAction === 'e' || dragAction === 's' || dragAction === 'ne') ? 1 : -1;
const initSize = initialTextConfig?.fontSize ?? currentlyEditingClip.textConfig.fontSize ?? 36;
const newSize = Math.max(12, Math.min(120, Math.round(initSize + delta * factor * 0.4)));
updated.fontSize = newSize;
if (dragAction === 'e' || dragAction === 'w' || dragAction === 'se' || dragAction === 'sw' || dragAction === 'ne' || dragAction === 'nw') {
const initW = initialTransform.widthPercent;
const wFactor = (dragAction === 'e' || dragAction === 'se' || dragAction === 'ne') ? 1 : -1;
updated.widthPercent = Math.max(15, Math.min(95, Math.round(initW + deltaXPercent * wFactor * 2)));
}
}
onUpdateTextConfig(currentlyEditingClip.id, updated);
return;
}
if (onUpdateClipTransform) {
let updated = { ...initialTransform };
if (dragAction === 'move') {
let newX = Math.round(initialTransform.xPercent + deltaXPercent);
let newY = Math.round(initialTransform.yPercent + deltaYPercent);
if (Math.abs(newX - 25) < 3) newX = 25;
if (Math.abs(newX - 75) < 3) newX = 75;
if (Math.abs(newX - 50) < 3) newX = 50;
if (Math.abs(newY - 50) < 3) newY = 50;
updated.xPercent = Math.max(0, Math.min(100, newX));
updated.yPercent = Math.max(0, Math.min(100, newY));
} else if (dragAction === 'e') {
let newW = Math.round(initialTransform.widthPercent + deltaXPercent * 2);
if (Math.abs(newW - 50) < 3) newW = 50;
if (Math.abs(newW - 100) < 3) newW = 100;
updated.widthPercent = Math.max(10, Math.min(180, newW));
} else if (dragAction === 'w') {
let newW = Math.round(initialTransform.widthPercent - deltaXPercent * 2);
if (Math.abs(newW - 50) < 3) newW = 50;
if (Math.abs(newW - 100) < 3) newW = 100;
updated.widthPercent = Math.max(10, Math.min(180, newW));
} else if (dragAction === 's') {
let newH = Math.round(initialTransform.heightPercent + deltaYPercent * 2);
if (Math.abs(newH - 50) < 3) newH = 50;
if (Math.abs(newH - 100) < 3) newH = 100;
updated.heightPercent = Math.max(10, Math.min(180, newH));
} else if (dragAction === 'n') {
let newH = Math.round(initialTransform.heightPercent - deltaYPercent * 2);
if (Math.abs(newH - 50) < 3) newH = 50;
if (Math.abs(newH - 100) < 3) newH = 100;
updated.heightPercent = Math.max(10, Math.min(180, newH));
} else if (dragAction === 'se' || dragAction === 'sw' || dragAction === 'ne' || dragAction === 'nw') {
const deltaScale = (deltaXPercent + deltaYPercent) / 2;
const factor = (dragAction === 'se' || dragAction === 'ne') ? 1 : -1;
const newW = Math.max(10, Math.min(180, Math.round(initialTransform.widthPercent + deltaScale * factor * 1.5)));
const newH = Math.max(10, Math.min(180, Math.round(initialTransform.heightPercent + deltaScale * factor * 1.5)));
updated.widthPercent = newW;
updated.heightPercent = newH;
}
onUpdateClipTransform(currentlyEditingClip.id, updated);
}
}, [dragAction, dragStartMouse, initialTransform, initialTextConfig, currentlyEditingClip, onUpdateClipTransform, onUpdateTextConfig]);
const stopDrag = useCallback(() => {
setDragAction(null);
setDragStartMouse(null);
setInitialTransform(null);
setInitialTextConfig(null);
}, []);
useEffect(() => {
if (dragAction) {
window.addEventListener('mousemove', handleMouseMove);
window.addEventListener('mouseup', stopDrag);
window.addEventListener('blur', stopDrag);
return () => {
window.removeEventListener('mousemove', handleMouseMove);
window.removeEventListener('mouseup', stopDrag);
window.removeEventListener('blur', stopDrag);
};
}
}, [dragAction, handleMouseMove, stopDrag]);
const handleScreenClick = (e: React.MouseEvent) => {
e.stopPropagation();
setIsFrameDismissed(false);
if (!screenContainerRef.current) return;
const rect = screenContainerRef.current.getBoundingClientRect();
const clickXPercent = ((e.clientX - rect.left) / rect.width) * 100;
const clickYPercent = ((e.clientY - rect.top) / rect.height) * 100;
if (splitMode === 'vertical') {
if (clickXPercent < 50 && activeTrackClips[0]) {
setSelectedClipId(activeTrackClips[0].clip.id);
setIsBackdropSelected(false);
return;
} else if (clickXPercent >= 50 && activeTrackClips.length > 1) {
setSelectedClipId(activeTrackClips[1].clip.id);
setIsBackdropSelected(false);
return;
}
}
if (activeTextClip && activeTextClip.textConfig) {
const tb = getTextBounds(activeTextClip);
const tw = activeTextClip.textConfig.widthPercent || tb.widthPercent;
const th = activeTextClip.textConfig.heightPercent || tb.heightPercent;
const tx = activeTextClip.textConfig.xPercent ?? 50;
const ty = activeTextClip.textConfig.yPercent ?? 50;
const insideText =
clickXPercent >= (tx - tw / 2) && clickXPercent <= (tx + tw / 2) &&
clickYPercent >= (ty - th / 2) && clickYPercent <= (ty + th / 2);
if (insideText) {
setSelectedClipId(activeTextClip.id);
setIsBackdropSelected(false);
return;
}
}
if (activeTrackClips.length > 0) {
if (!selectedClipId || selectedClipId === activeTextClip?.id) {
setSelectedClipId(activeTrackClips[0].clip.id);
} else {
const currentIdx = activeTrackClips.findIndex(i => i.clip.id === selectedClipId);
const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % activeTrackClips.length : 0;
setSelectedClipId(activeTrackClips[nextIdx].clip.id);
}
setIsBackdropSelected(false);
} else if (backdropClip) {
setIsBackdropSelected(true);
setSelectedClipId(null);
}
};
const handleScreenDoubleClick = (e: React.MouseEvent) => {
e.stopPropagation();
setIsFrameDismissed(true);
setSelectedClipId(null);
setIsBackdropSelected(false);
};
  return (
    <div className="flex flex-col h-full bg-[#181b20] select-none overflow-hidden">
      <div className="flex-1 flex items-center justify-center p-2 bg-[#121418] overflow-hidden relative min-h-0">



<div
ref={screenContainerRef}
onClick={handleScreenClick}
onDoubleClick={handleScreenDoubleClick}
className="relative max-h-full shadow-2xl border border-slate-800 rounded overflow-hidden cursor-pointer transition-all"

style={{
aspectRatio: resolution.ratioCss || (resolution.isVertical ? '9/16' : '16/9')
}}
title="Клик — открыть рамку фото/текста/фона. Двойной клик — скрыть рамку."
>
<canvas
ref={canvasRef}
width={resolution.width}
height={resolution.height}
style={{ objectFit: 'contain', backgroundColor: '#000000' }}
className="w-full h-full object-contain block bg-black"
/>
{!isFrameDismissed && currentlyEditingClip && activeOutline && (
<div

              style={{
                left: activeOutline.left + '%',
                top: activeOutline.top + '%',
                width: activeOutline.width + '%',
                height: activeOutline.height + '%'
              }}


onClick={(e) => e.stopPropagation()}
onDoubleClick={(e) => {
e.stopPropagation();
setIsFrameDismissed(true);
setSelectedClipId(null);
setIsBackdropSelected(false);
}}
className="absolute border-[1.5px] border-yellow-400 bg-yellow-400/5 shadow-[0_0_8px_rgba(250,204,21,0.4)] pointer-events-auto"
title={currentlyEditingClip.type === 'text' ? 'Текст: потяните за + для перемещения или за стрелки для изменения размера. Двойной клик — скрыть рамку.' : 'Потяните в любое место или за стрелочки. Двойной клик — скрыть рамку.'}
>
{currentlyEditingClip.type === 'text' && onEditTextClip && (
<button
type="button"
onClick={(e) => {
e.stopPropagation();
onEditTextClip(currentlyEditingClip);
}}
                  className="absolute -top-6 right-0 bg-yellow-400 hover:bg-yellow-300 text-slate-900 font-semibold text-[10px] px-2 py-0.5 rounded shadow flex items-center gap-1 cursor-pointer pointer-events-auto z-40 transition-colors"
                >
                  <Type className="w-3 h-3" />
                  <span>{currentlyEditingClip.textConfig?.mode === 'scrolling' ? 'Параметры титров' : 'Параметры'}</span>
                </button>
              )}

              <div
                onMouseDown={(e) => startDrag('move', e)}
                className="absolute inset-2 cursor-move flex items-center justify-center group/center"
                title="Потянуть в любое место экрана"
              >
                <span className="opacity-0 group-hover/center:opacity-100 text-yellow-300 font-light text-lg transition-opacity pointer-events-none drop-shadow-sm select-none">
                  +
                </span>
              </div>

              <div onMouseDown={(e) => startDrag('n', e)} className="absolute -top-1.5 left-2 right-2 h-3 cursor-ns-resize flex items-center justify-center group/n z-10">
                <div className="opacity-0 group-hover/n:opacity-100 text-yellow-300 font-bold text-xs select-none pointer-events-none drop-shadow-md">↕</div>
              </div>
              <div onMouseDown={(e) => startDrag('s', e)} className="absolute -bottom-1.5 left-2 right-2 h-3 cursor-ns-resize flex items-center justify-center group/s z-10">
                <div className="opacity-0 group-hover/s:opacity-100 text-yellow-300 font-bold text-xs select-none pointer-events-none drop-shadow-md">↕</div>
              </div>
              <div onMouseDown={(e) => startDrag('w', e)} className="absolute -left-1.5 top-2 bottom-2 w-3 cursor-ew-resize flex items-center justify-center group/w z-10">
                <div className="opacity-0 group-hover/w:opacity-100 text-yellow-300 font-bold text-xs select-none pointer-events-none drop-shadow-md">↔</div>
              </div>
              <div onMouseDown={(e) => startDrag('e', e)} className="absolute -right-1.5 top-2 bottom-2 w-3 cursor-ew-resize flex items-center justify-center group/e z-10">
                <div className="opacity-0 group-hover/e:opacity-100 text-yellow-300 font-bold text-xs select-none pointer-events-none drop-shadow-md">↔</div>
              </div>
              <div onMouseDown={(e) => startDrag('nw', e)} className="absolute -top-1.5 -left-1.5 w-3.5 h-3.5 cursor-nwse-resize flex items-center justify-center group/nw z-20">
                <div className="opacity-0 group-hover/nw:opacity-100 text-yellow-300 font-bold text-[10px] select-none pointer-events-none drop-shadow-md">↖</div>
              </div>
              <div onMouseDown={(e) => startDrag('ne', e)} className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 cursor-nesw-resize flex items-center justify-center group/ne z-20">
                <div className="opacity-0 group-hover/ne:opacity-100 text-yellow-300 font-bold text-[10px] select-none pointer-events-none drop-shadow-md">↗</div>
              </div>
              <div onMouseDown={(e) => startDrag('se', e)} className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 cursor-nwse-resize flex items-center justify-center group/se z-20">
                <div className="opacity-0 group-hover/se:opacity-100 text-yellow-300 font-bold text-[10px] select-none pointer-events-none drop-shadow-md">↘</div>
              </div>
              <div onMouseDown={(e) => startDrag('sw', e)} className="absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 cursor-nesw-resize flex items-center justify-center group/sw z-20">
                <div className="opacity-0 group-hover/sw:opacity-100 text-yellow-300 font-bold text-[10px] select-none pointer-events-none drop-shadow-md">↙</div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="px-2 pt-0.5 bg-[#1c1f26] border-t border-[#2a2e3a]">
        <input
          type="range"
          min={0}
          max={Math.max(1, totalDurationSec)}
          step={0.1}
          value={currentTimeSec}
          onChange={(e) => onSeek(parseFloat(e.target.value))}
          className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
        />
      </div>

      <div className="flex items-center justify-between px-2.5 py-1 bg-gradient-to-b from-[#242832] to-[#1c1f27] border-t border-[#313642] text-xs">
        <div className="flex items-center gap-1">
          <button onClick={() => onSeek(Math.max(0, currentTimeSec - 1))} className="p-1 hover:bg-slate-700 rounded text-slate-300 hover:text-white cursor-pointer" title="Кадр назад (-1 сек)">
            <SkipBack className="w-3.5 h-3.5 fill-slate-400" />
          </button>

          <button
            onClick={onTogglePlayPause}
            className={
              'px-2.5 py-1 rounded flex items-center justify-center cursor-pointer shadow-xs transition-colors ' +
              (isPlaying ? 'bg-amber-600 hover:bg-amber-500 text-white' : 'bg-emerald-600 hover:bg-emerald-500 text-white')
            }
            title={isPlaying ? 'Пауза (Space)' : 'Воспроизведение (Space)'}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 fill-white" /> : <Play className="w-3.5 h-3.5 fill-white translate-x-0.5" />}
          </button>

          <button onClick={onStop} className="p-1 hover:bg-slate-700 rounded text-slate-300 hover:text-white cursor-pointer" title="Остановить">
            <Square className="w-3.5 h-3.5 fill-slate-400" />
          </button>

          <button onClick={() => onSeek(Math.min(totalDurationSec, currentTimeSec + 1))} className="p-1 hover:bg-slate-700 rounded text-slate-300 hover:text-white cursor-pointer" title="Кадр вперед (+1 сек)">
            <SkipForward className="w-3.5 h-3.5 fill-slate-400" />
          </button>
        </div>

        <div className="flex items-center gap-1 px-1.5 border-l border-r border-slate-700/60">
          <button
            onClick={() => setSplitMode(prev => prev === 'vertical' ? 'none' : 'vertical')}
            className={
              'flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] cursor-pointer transition-colors ' +
              (splitMode === 'vertical' ? 'bg-indigo-600 text-white font-bold shadow-xs' : 'bg-slate-800 hover:bg-slate-700 text-slate-300')
            }
          >
            <Columns className="w-3 h-3 text-indigo-400" />
            <span>Вертикально</span>
          </button>

          <button
            onClick={() => setSplitMode(prev => prev === 'horizontal' ? 'none' : 'horizontal')}
            className={
              'flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] cursor-pointer transition-colors ' +
              (splitMode === 'horizontal' ? 'bg-indigo-600 text-white font-bold shadow-xs' : 'bg-slate-800 hover:bg-slate-700 text-slate-300')
            }
          >


            <Rows className="w-3 h-3 text-indigo-400" />
            <span>Горизонтально</span>
          </button>

          {splitMode !== 'none' && (
            <button onClick={() => setSplitMode('none')} className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white cursor-pointer">
              <Monitor className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5 px-2 border-r border-slate-700/60">
          <div className="flex items-center gap-1">
            <Music className="w-3 h-3 text-emerald-400 shrink-0" />
            <input type="range" min={0} max={1} step={0.05} value={audioMix.musicVolume} onChange={(e) => onMusicVolumeChange(parseFloat(e.target.value))} className="w-12 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500" />
          </div>

          <div className="flex items-center gap-1">
            <Mic className="w-3 h-3 text-amber-400 shrink-0" />
            <input type="range" min={0} max={1} step={0.05} value={audioMix.voiceVolume} onChange={(e) => onVoiceVolumeChange(parseFloat(e.target.value))} className="w-12 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500" />
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="font-mono text-[11px] font-semibold text-slate-200 bg-black/50 px-1.5 py-0.5 rounded border border-slate-700/50">
            <span className="text-emerald-400">{formatTimecode(currentTimeSec)}</span>
            <span className="text-slate-500 mx-1">/</span>
            <span className="text-slate-400">{formatTimecode(totalDurationSec)}</span>
          </div>

          <button
            onClick={() => {
              if (canvasRef.current?.requestFullscreen) {
                canvasRef.current.requestFullscreen();
              }
            }}
            className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white cursor-pointer"
            title="Во весь экран"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};

