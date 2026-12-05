export type MediaType = 'image' | 'video' | 'audio' | 'overlay' | 'text';

export type TrackType = 'main-video' | 'background-audio' | 'overlay' | 'voice-audio' | 'backdrop' | 'custom';

export type TransitionType = 
  | 'none'
  | 'crossfade'
  | 'fade-to-black'
  | 'slide-left'
  | 'slide-right'
  | 'zoom-in'
  | 'wipe';

export interface TransitionItem {
  id: string;
  name: string;
  type: TransitionType;
  description: string;
  durationSec: number;
  previewGradient: string;
}

export interface MediaLibraryItem {
  id: string;
  name: string;
  type: MediaType;
  subType?: 'music' | 'voice';
  durationSec: number;
  url: string;
  thumbnailUrl: string;
  resolution?: string;
  usedOnTimeline?: boolean;
}

export interface ClipTransformConfig {
  xPercent: number; // 0 - 100 (горизонтальное положение центра или угла)
  yPercent: number; // 0 - 100 (вертикальное положение)
  widthPercent: number; // 10 - 100 (ширина в процентах от экрана)
  heightPercent: number; // 10 - 100 (высота в процентах от экрана)
}

export interface OverlayPlacementConfig {
  mode: 'frame' | 'full-length';
  xPercent: number;
  yPercent: number;
  widthPercent: number;
  heightPercent: number;
  opacity: number;
  title?: string;
  preset?: 'top-left' | 'top-right' | 'bottom-right' | 'center' | 'fullscreen' | 'custom';
}

export interface TextClipConfig {
  mode: 'static' | 'scrolling'; // 'static' = Т Надпись, 'scrolling' = Прокручиваемый текст
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  isBold?: boolean;
  isItalic?: boolean;
  align?: 'left' | 'center' | 'right';
  xPercent: number; // 0 - 100
  yPercent: number; // 0 - 100
  widthPercent: number; // 10 - 100
  heightPercent: number; // 10 - 100
  backgroundColor?: string;
  hasOutline?: boolean;
  outlineColor?: string;
  appearanceAnimation?: 'fade' | 'none' | 'slide-left' | 'slide-right';
  appearanceDurationSec?: number;
  disappearanceAnimation?: 'fade' | 'none';
  disappearanceDurationSec?: number;
  scrollSpeedLinesPerSec?: number;
  marginsPercent?: number;
  isMultiColor?: boolean;
}

export interface TimelineClip {
  id: string;
  libraryItemId: string;
  name: string;
  type: MediaType;
  trackType: TrackType;
  trackId?: string;
  startTimeSec: number;
  durationSec: number;
  url: string;
  thumbnailUrl: string;
  transitionIn?: TransitionType;
  transitionInDurationSec?: number;
  transitionOut?: TransitionType;
  transitionOutDurationSec?: number;
  // Настройки громкости и затухания аудиофайла (Fade in / Fade out)
  fadeInSec?: number;
  fadeOutSec?: number;
  volume?: number;
  isMuted?: boolean;
  pitchShift?: number;
  noiseSuppressed?: boolean;
  overlayConfig?: OverlayPlacementConfig;
  // ТРЕБОВАНИЕ: Настройка фото на экране плеера (шире, выше, меньше, уже, перетаскивание в уголок)
  transform?: ClipTransformConfig;
  // ТРЕБОВАНИЕ: Текстовый титр или надпись (T Надпись / Прокручиваемый текст)
  textConfig?: TextClipConfig;
}

export interface TimelineTrack {
  id: string;
  type: TrackType;
  title: string;
  color: string;
  bg: string;
  isLocked?: boolean;
  isVisible?: boolean;
}

export interface AudioMixSettings {
  musicVolume: number;
  voiceVolume: number;
}

export interface ProjectSettings {
  name: string;
  width: number;
  height: number;
  fps: number;
}

export type VideoResolutionId = '1920x1080' | '1280x720' | '1080x720' | '720x1280' | '800x480';


export interface VideoResolutionConfig {
  id: VideoResolutionId;
  label: string; // "1920х1080 16:9", "1280х720 16:9", etc.
  description: string;
  width: number;
  height: number;
  aspectRatio: '16:9' | '3:2' | '9:16' | '5:3';

  ratioCss: string; // '16/9', '3/2', '9/16'
  technicalPromptKeywords: string;
  isVertical: boolean;
  fps: number;
}

export const AVAILABLE_RESOLUTIONS: VideoResolutionConfig[] = [
    {
    id: '800x480',
    label: '800x480 5:3 (ЭКРАН / АВТО / AVI)',
    description: '800x480 5:3 (Автомагнитолы, дисплеи, формат AVI)',
    width: 800,
    height: 480,
    aspectRatio: '5:3',
    ratioCss: '5/3',
    technicalPromptKeywords: '800x480, wvga, wide screen, crisp display, avi format',
    isVertical: false,
    fps: 25
  },

  {
    id: '1920x1080',
    label: '1920х1080 16:9',
    description: '1920х1080 16:9 (Full HD, Widescreen)',
    width: 1920,
    height: 1080,
    aspectRatio: '16:9',
    ratioCss: '16/9',
    technicalPromptKeywords: 'high_definition, 1080p, widescreen format, sharp_focus',
    isVertical: false,
    fps: 25
  },
  {
    id: '1280x720',
    label: '1280х720 16:9',
    description: '1280х720 16:9 (HD, Widescreen)',
    width: 1280,
    height: 720,
    aspectRatio: '16:9',
    ratioCss: '16/9',
    technicalPromptKeywords: 'high_definition, 720p, widescreen format, sharp_focus',
    isVertical: false,
    fps: 25
  },
  {
    id: '1080x720',
    label: '1080х720 3:2',
    description: '1080х720 3:2 (Classic Photo / Widescreen Container)',
    width: 1080,
    height: 720,
    aspectRatio: '3:2',
    ratioCss: '3/2',
    technicalPromptKeywords: 'high_definition, 720p, 3:2 aspect ratio, sharp_focus',
    isVertical: false,
    fps: 25
  },
  {
    id: '720x1280',
    label: '720х1280 9:16',
    description: '720х1280 9:16 (Vertical Mobile / Reels / Shorts / Stories)',
    width: 720,
    height: 1280,
    aspectRatio: '9:16',
    ratioCss: '9/16',
    technicalPromptKeywords: 'vertical mobile format, portrait mode, 720p, 9:16 ratio, sharp_focus',
    isVertical: true,
    fps: 25
  }
];
