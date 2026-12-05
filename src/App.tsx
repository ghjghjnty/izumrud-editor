import { useState, useEffect, useRef, useCallback } from 'react';
import { 
  MediaLibraryItem, TimelineClip, TimelineTrack, TrackType, 
  TransitionItem, TransitionType, OverlayPlacementConfig, AudioMixSettings,
  ClipTransformConfig, VideoResolutionConfig, AVAILABLE_RESOLUTIONS, TextClipConfig 
} from './types';
import { SAMPLE_MEDIA_LIBRARY, INITIAL_TIMELINE_CLIPS, INITIAL_TRACKS } from './sampleData';
import { 
  startAudioPlayback, stopAudioPlayback, setMusicVolume, setVoiceVolume, 
  updateAudioEnvelope, seekAudioPlayback, setOnAudioEnded 
} from './audioEngine';
import { WinFormsHeader } from './components/WinFormsHeader';
import { MediaLibrary } from './components/MediaLibrary';
import { VideoPlayerPreview } from './components/VideoPlayerPreview';
import { TimelineToolbar } from './components/TimelineToolbar';
import { Timeline } from './components/Timeline';
import { StatusStrip } from './components/StatusStrip';
import { CodeViewerModal } from './components/CodeViewerModal';
import { ExportModal } from './components/ExportModal';
import { OverlayPlacementModal } from './components/OverlayPlacementModal';
import { TextParamsModal } from './components/TextParamsModal';
import { ScrollingTextModal } from './components/ScrollingTextModal';
import { CSHARP_FILES } from './csharpCode';
import { GripHorizontal, Maximize2, Minimize2 } from 'lucide-react';
import JSZip from 'jszip';

export default function App() {
  const [libraryItems, setLibraryItems] = useState<MediaLibraryItem[]>(SAMPLE_MEDIA_LIBRARY);
  const [timelineClips, setTimelineClips] = useState<TimelineClip[]>(INITIAL_TIMELINE_CLIPS);
  const [tracks, setTracks] = useState<TimelineTrack[]>(INITIAL_TRACKS);
  const [selectedLibraryId, setSelectedLibraryId] = useState<string | null>(SAMPLE_MEDIA_LIBRARY[0]?.id || null);
  const [selectedTimelineClipId, setSelectedTimelineClipId] = useState<string | null>(null);

  // ТРЕБОВАНИЕ: Компактный размер окна приложения с возможностью растягивать и уменьшать
  const [windowHeight, setWindowHeight] = useState<number>(570);
  const [isMaximized, setIsMaximized] = useState<boolean>(false);
  const [isResizingWindow, setIsResizingWindow] = useState<boolean>(false);

  // Плеер и воспроизведение
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1.0);
  const [isTimeInMinutes, setIsTimeInMinutes] = useState(false);

  // Раздельная регулировка звука
  const [audioMix, setAudioMix] = useState<AudioMixSettings>({
    musicVolume: 0.75,
    voiceVolume: 0.90
  });

  // Разрешение и формат видео проекта (1920х1080 16:9, 1280х720 16:9, 1080х720 16:9, 720х1280 9:16)
  const [selectedResolution, setSelectedResolution] = useState<VideoResolutionConfig>(AVAILABLE_RESOLUTIONS[0]);

  // Модальные окна
  const [isCodeModalOpen, setIsCodeModalOpen] = useState<boolean>(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [isOverlayModalOpen, setIsOverlayModalOpen] = useState<boolean>(false);
  const [isTextModalOpen, setIsTextModalOpen] = useState<boolean>(false);
  const [isScrollingTextModalOpen, setIsScrollingTextModalOpen] = useState<boolean>(false);
  const [editingTextClip, setEditingTextClip] = useState<TimelineClip | null>(null);
  const [isExportingVideo, setIsExportingVideo] = useState<boolean>(false);

  // Общая длительность проекта (контентные клипы определяют реальный хронометраж трека)
  const contentClips = timelineClips.filter(c => c.trackType !== 'backdrop' && c.trackId !== 'track-backdrop');
  const totalDurationSec = Math.max(
    10,
    contentClips.length > 0 
      ? Math.max(...contentClips.map(c => c.startTimeSec + c.durationSec))
      : (timelineClips.length > 0 ? Math.max(...timelineClips.map(c => c.startTimeSec + c.durationSec)) : 10)
  );

  useEffect(() => {
    setIsTimeInMinutes(totalDurationSec > 60);
    // Fit content to screen width roughly
    const targetPxPerSec = 1100 / Math.max(totalDurationSec, 10);
    setZoomLevel(Math.max(0.4, Math.min(1.0, targetPxPerSec / 26)));
  }, [totalDurationSec]);

  // ТРЕБОВАНИЕ: Счётчик времени после окончания аудиофайла/трека автоматически возвращается в положение 0
  useEffect(() => {
    setOnAudioEnded(() => {
      setIsPlaying(false);
      stopAudioPlayback();
      seekAudioPlayback(0);
      setCurrentTimeSec(0);
    });
    return () => {
      setOnAudioEnded(null);
    };
  }, []);

  const handleMusicVolumeChange = (newVol: number) => {
    setAudioMix(prev => ({ ...prev, musicVolume: newVol }));
    setMusicVolume(newVol);
  };

  const handleVoiceVolumeChange = (newVol: number) => {
    setAudioMix(prev => ({ ...prev, voiceVolume: newVol }));
    setVoiceVolume(newVol);
  };

  const togglePlayPause = () => {
    if (isPlaying) {
      setIsPlaying(false);
      stopAudioPlayback();
    } else {
      if (currentTimeSec >= totalDurationSec) {
        setCurrentTimeSec(0);
      }
      setIsPlaying(true);
      const bgAudio = timelineClips.find(c => c.trackType === 'background-audio') || timelineClips.find(c => c.type === 'audio');
      const voiceAudio = timelineClips.find(c => c.trackType === 'voice-audio');
      startAudioPlayback(currentTimeSec, audioMix.musicVolume, audioMix.voiceVolume, bgAudio?.url, voiceAudio?.url);
    }
  };

  const handleStop = () => {
    setIsPlaying(false);
    stopAudioPlayback();
    setCurrentTimeSec(0);
  };

  const handleSeek = (newTime: number) => {
    const clamped = Math.max(0, Math.min(totalDurationSec, newTime));
    setCurrentTimeSec(clamped);
    seekAudioPlayback(clamped);
    if (isPlaying) {
      stopAudioPlayback();
      const bgAudio = timelineClips.find(c => c.trackType === 'background-audio') || timelineClips.find(c => c.type === 'audio');
      const voiceAudio = timelineClips.find(c => c.trackType === 'voice-audio');
      startAudioPlayback(clamped, audioMix.musicVolume, audioMix.voiceVolume, bgAudio?.url, voiceAudio?.url);
    }
  };

  // Таймер воспроизведения
  const lastTimeRef = useRef<number>(performance.now());
  useEffect(() => {
    let animId: number;

    const loop = (now: number) => {
      if (isPlaying) {
        const delta = (now - lastTimeRef.current) / 1000;
        setCurrentTimeSec((prev) => {
          const next = prev + delta;
          if (next >= totalDurationSec) {
            setIsPlaying(false);
            stopAudioPlayback();
            seekAudioPlayback(0);
            return 0; // ТРЕБОВАНИЕ: Счётчик времени после окончания трека автоматически возвращается в положение 0
          }

          // Применение нарастания и затухания аудиофайла (Fade in / Fade out)
          const bgAudio = timelineClips.find(c => c.trackType === 'background-audio') || timelineClips.find(c => c.type === 'audio');
          if (bgAudio) {
            updateAudioEnvelope(next, bgAudio.durationSec, bgAudio.fadeInSec || 0, bgAudio.fadeOutSec || 0, audioMix.musicVolume);
          }

          return next;
        });
      }
      lastTimeRef.current = now;
      animId = requestAnimationFrame(loop);
    };

    lastTimeRef.current = performance.now();
    animId = requestAnimationFrame(loop);

    return () => cancelAnimationFrame(animId);
  }, [isPlaying, totalDurationSec]);

  // Пробел для Play/Pause
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying, currentTimeSec, totalDurationSec, audioMix]);

  // ТРЕБОВАНИЕ: Добавление дорожки ВВЕРХ или ВНИЗ (каждая новая дорожка автоматически видима для плеера)
  const handleAddTrackAbove = (index: number) => {
    const count = tracks.length + 1;
    const newTrack: TimelineTrack = {
      id: 'track-custom-' + Date.now(),
      type: 'custom',
      title: `Слой дорожки ${count}`,
      color: '#d35400',
      bg: '#fdf7f2',
      isVisible: true
    };
    setTracks(prev => {
      const copy = [...prev];
      copy.splice(index, 0, newTrack);
      return copy;
    });
  };

  const handleAddTrackBelow = (index: number) => {
    const count = tracks.length + 1;
    const newTrack: TimelineTrack = {
      id: 'track-custom-' + Date.now(),
      type: 'custom',
      title: `Слой дорожки ${count}`,
      color: '#16a085',
      bg: '#f2fbf9',
      isVisible: true
    };
    setTracks(prev => {
      const copy = [...prev];
      copy.splice(index + 1, 0, newTrack);
      return copy;
    });
  };

  const handleToggleTrackVisibility = (trackId: string) => {
    setTracks(prev => prev.map(t => t.id === trackId ? { ...t, isVisible: t.isVisible === false ? true : false } : t));
  };

  const handleRemoveTrack = (trackId: string) => {
    setTracks(prev => prev.filter(t => t.id !== trackId));
    setTimelineClips(prev => prev.filter(c => c.trackId !== trackId));
  };

  // ТРЕБОВАНИЕ: Drag & Drop на любую дорожку (включая мгновенную смену фона при перетаскивании на дорожку фона)
  const handleDropMediaOnTrack = (mediaId: string, targetTrack: TrackType, targetTrackId: string, dropTimeSec: number) => {
    const media = libraryItems.find(i => i.id === mediaId);
    if (!media) return;

    // Перетаскивание картинки на дорожку фона сразу меняет фон проекта без ущерба для других файлов
    if (targetTrack === 'backdrop' || targetTrackId === 'track-backdrop') {
      const newBackdropClip: TimelineClip = {
        id: 'backdrop-' + Date.now(),
        libraryItemId: media.id,
        name: media.name,
        type: 'image',
        trackType: 'backdrop',
        trackId: targetTrackId || 'track-backdrop',
        startTimeSec: dropTimeSec,
        durationSec: Math.max(totalDurationSec, 10),
        url: media.url,
        thumbnailUrl: media.thumbnailUrl
      };

      setTimelineClips(prev => [
        ...prev.filter(c => c.trackType !== 'backdrop' && c.trackId !== 'track-backdrop'),
        newBackdropClip
      ]);
      setLibraryItems(prev => prev.map(m => m.id === media.id ? { ...m, usedOnTimeline: true } : m));
      setSelectedTimelineClipId(newBackdropClip.id);
      return;
    }

    let finalTrackType: TrackType = targetTrack;
    if (media.type === 'audio') {
      finalTrackType = media.subType === 'voice' ? 'voice-audio' : 'background-audio';
    }

    const newClip: TimelineClip = {
      id: 'clip-' + Date.now(),
      libraryItemId: media.id,
      name: media.name,
      type: media.type,
      trackType: finalTrackType,
      trackId: targetTrackId,
      startTimeSec: dropTimeSec,
      durationSec: media.durationSec || 6,
      url: media.url,
      thumbnailUrl: media.thumbnailUrl
    };

    setTimelineClips(prev => [...prev, newClip]);
    setLibraryItems(prev => prev.map(m => m.id === media.id ? { ...m, usedOnTimeline: true } : m));
    setSelectedTimelineClipId(newClip.id);
  };

  // Наложение фото на кадре или на всю длину
  const handleApplyOverlay = (
    item: MediaLibraryItem,
    startTimeSec: number,
    durationSec: number,
    config: OverlayPlacementConfig
  ) => {
    // Если дорожки оверлеев еще нет в tracks, добавляем её наверх
    if (!tracks.some(t => t.type === 'overlay')) {
      const overlayTrack: TimelineTrack = {
        id: 'track-overlay',
        type: 'overlay',
        title: '⭐ Оверлеи / Фото поверх видео',
        color: '#f39c12',
        bg: '#fdf8ee'
      };
      setTracks(prev => [overlayTrack, ...prev]);
    }

    const newClip: TimelineClip = {
      id: 'overlay-' + Date.now(),
      libraryItemId: item.id,
      name: item.name + (config.mode === 'full-length' ? ' (На всё видео)' : ' (Оверлей)'),
      type: 'overlay',
      trackType: 'overlay',
      startTimeSec,
      durationSec,
      url: item.url,
      thumbnailUrl: item.thumbnailUrl,
      overlayConfig: config
    };

    setTimelineClips(prev => [...prev, newClip]);
    setSelectedTimelineClipId(newClip.id);
  };

  // Переходы
  const handleApplyTransitionToClip = (clipId: string, transitionType: TransitionType) => {
    setTimelineClips(prev => prev.map(c => c.id === clipId ? { ...c, transitionIn: transitionType, transitionDurationSec: 1.0 } : c));
  };

  const handleApplyTransitionToAll = (transition: TransitionItem) => {
    setTimelineClips(prev => prev.map(c => c.trackType === 'main-video' ? { ...c, transitionIn: transition.type, transitionInDurationSec: transition.durationSec } : c));
  };

  // ТРЕБОВАНИЕ 3: Установка перехода узенькой полоской в начало или конец файла каждого фото
  const handleApplyTransitionEdge = (clipId: string, edge: 'start' | 'end', transitionType: TransitionType) => {
    setTimelineClips(prev => prev.map(c => {
      if (c.id === clipId) {
        if (edge === 'start') {
          return {
            ...c,
            transitionIn: transitionType,
            transitionInDurationSec: transitionType === 'none' ? undefined : 1.0
          };
        } else {
          return {
            ...c,
            transitionOut: transitionType,
            transitionOutDurationSec: transitionType === 'none' ? undefined : 1.0
          };
        }
      }
      return c;
    }));
  };

  // ТРЕБОВАНИЕ 4: Обновление нарастания и затухания громкости аудиофайла
  const handleUpdateAudioFades = (clipId: string, fadeInSec: number, fadeOutSec: number, volume: number) => {
    setTimelineClips(prev => prev.map(c => {
      if (c.id === clipId) {
        return {
          ...c,
          fadeInSec,
          fadeOutSec,
          volume
        };
      }
      return c;
    }));
  };

  // ТРЕБОВАНИЕ: Настройка фото на экране плеера (шире, выше, меньше, уже, перетаскивание в уголочек)
  const handleUpdateClipTransform = (clipId: string, transform: ClipTransformConfig) => {
    setTimelineClips(prev => prev.map(c => c.id === clipId ? { ...c, transform } : c));
  };

  // ТРЕБОВАНИЕ: Установка своего фото/картинки как фон проекта на дорожку фона
  const handleSetBackdropFromImage = (imageUrl: string, name = 'Пользовательский_Фон.jpg') => {
    if (!tracks.some(t => t.type === 'backdrop')) {
      const backdropTrack: TimelineTrack = {
        id: 'track-backdrop',
        type: 'backdrop',
        title: '🖼️ Дорожка для фона',
        color: '#8e44ad',
        bg: '#fbf5fd'
      };
      setTracks(prev => [...prev, backdropTrack]);
    }

    const newBackdropClip: TimelineClip = {
      id: 'backdrop-' + Date.now(),
      libraryItemId: 'user-bg-' + Date.now(),
      name,
      type: 'image',
      trackType: 'backdrop',
      trackId: 'track-backdrop',
      startTimeSec: 0,
      durationSec: Math.max(totalDurationSec, 10),
      url: imageUrl,
      thumbnailUrl: imageUrl
    };

    setTimelineClips(prev => [
      ...prev.filter(c => c.trackType !== 'backdrop' && c.trackId !== 'track-backdrop'),
      newBackdropClip
    ]);
  };

  // ТРЕБОВАНИЕ: Создание или редактирование надписи (Параметры текста — Скриншот 5 и 10)
  const handleOpenTextParams = (clipToEdit?: TimelineClip) => {
    if (clipToEdit) {
      if (clipToEdit.textConfig?.mode === 'scrolling') {
        handleOpenScrollingText(clipToEdit);
        return;
      }
      setEditingTextClip(clipToEdit);
      setSelectedTimelineClipId(clipToEdit.id);
    } else {
      const existing = timelineClips.find(c => c.id === selectedTimelineClipId && c.type === 'text')
        || timelineClips.find(c => c.type === 'text' && currentTimeSec >= c.startTimeSec && currentTimeSec < (c.startTimeSec + c.durationSec));

      if (existing) {
        if (existing.textConfig?.mode === 'scrolling') {
          handleOpenScrollingText(existing);
          return;
        }
        setEditingTextClip(existing);
        setSelectedTimelineClipId(existing.id);
      } else {
        // Создаем надпись с образцом написания "Enter text here" как на Скриншотах 4, 5, 10
        const newClip: TimelineClip = {
          id: 'clip-text-' + Date.now(),
          libraryItemId: '',
          name: 'Enter text',
          type: 'text',
          trackType: 'custom',
          trackId: tracks.find(t => t.type === 'custom')?.id || tracks[0].id,
          startTimeSec: currentTimeSec,
          durationSec: 8,
          url: '',
          thumbnailUrl: '',
          textConfig: {
            mode: 'static',
            text: 'Enter text\nhere',
            fontFamily: 'Segoe UI',
            fontSize: 36,
            color: '#ffffff',
            outlineColor: '#000000',
            isBold: true,
            isItalic: false,
            align: 'center',
            isMultiColor: true,
            xPercent: 50,
            yPercent: 50,
            widthPercent: 50,
            heightPercent: 30,
            appearanceAnimation: 'fade',
            appearanceDurationSec: 1.0,
            disappearanceAnimation: 'fade',
            disappearanceDurationSec: 1.0
          }
        };
        setTimelineClips(prev => [...prev, newClip]);
        setSelectedTimelineClipId(newClip.id);
        setEditingTextClip(newClip);
      }
    }
    setIsTextModalOpen(true);
  };

  // ТРЕБОВАНИЕ: Прокручиваемый текст (Скриншот 9)
  const handleOpenScrollingText = (clipToEdit?: TimelineClip) => {
    if (clipToEdit) {
      setEditingTextClip(clipToEdit);
      setSelectedTimelineClipId(clipToEdit.id);
    } else {
      const existing = timelineClips.find(c => c.id === selectedTimelineClipId && c.type === 'text' && c.textConfig?.mode === 'scrolling')
        || timelineClips.find(c => c.type === 'text' && c.textConfig?.mode === 'scrolling');

      if (existing) {
        setEditingTextClip(existing);
        setSelectedTimelineClipId(existing.id);
      } else {
        const newClip: TimelineClip = {
          id: 'clip-text-scroll-' + Date.now(),
          libraryItemId: '',
          name: 'Прокручиваемый текст',
          type: 'text',
          trackType: 'custom',
          trackId: tracks.find(t => t.type === 'custom')?.id || tracks[0].id,
          startTimeSec: currentTimeSec,
          durationSec: Math.max(15, totalDurationSec),
          url: '',
          thumbnailUrl: '',
          textConfig: {
            mode: 'scrolling',
            text: `Lorem ipsum dolor sit amet\nconsectetuer adipiscing elit.\nAenean commodo ligula eget dolor.\nAenean massa\nCum sociis natoque penatibus et\nmagnis dis parturient montes\nnascetur ridiculus mus`,
            fontFamily: 'Arial',
            fontSize: 14,
            color: '#ffffff',
            outlineColor: '#000000',
            hasOutline: true,
            scrollSpeedLinesPerSec: 5,
            marginsPercent: 5,
            xPercent: 50,
            yPercent: 50,
            widthPercent: 90,
            heightPercent: 80
          }
        };
        setTimelineClips(prev => [...prev, newClip]);
        setSelectedTimelineClipId(newClip.id);
        setEditingTextClip(newClip);
      }
    }
    setIsScrollingTextModalOpen(true);
  };

  // ТРЕБОВАНИЕ: Корректное открытие модального окна в зависимости от режима клипа (Надпись или Титры с прокруткой)
  const handleEditTextClip = (clipToEdit: TimelineClip) => {
    if (clipToEdit.textConfig?.mode === 'scrolling') {
      handleOpenScrollingText(clipToEdit);
    } else {
      handleOpenTextParams(clipToEdit);
    }
  };

  const handleSaveTextConfig = (config: TextClipConfig) => {
    if (editingTextClip) {
      setTimelineClips(prev => prev.map(c => 
        c.id === editingTextClip.id 
          ? { 
              ...c, 
              textConfig: {
                ...config,
                xPercent: c.textConfig?.xPercent ?? config.xPercent ?? 50,
                yPercent: c.textConfig?.yPercent ?? config.yPercent ?? 50,
                widthPercent: c.textConfig?.widthPercent ?? config.widthPercent,
                heightPercent: c.textConfig?.heightPercent ?? config.heightPercent
              }, 
              name: config.text.split('\n')[0] 
            } 
          : c
      ));
      setSelectedTimelineClipId(editingTextClip.id);
    }
  };

  const handleUpdateTextConfig = (clipId: string, config: TextClipConfig) => {
    setTimelineClips(prev => prev.map(c => c.id === clipId ? { ...c, textConfig: config } : c));
    if (editingTextClip && editingTextClip.id === clipId) {
      setEditingTextClip(prev => prev ? { ...prev, textConfig: config } : null);
    }
  };

  // ТРЕБОВАНИЕ: При написании текста в окнах параметров отображать текст в реальном времени в плеере
  const handleLiveUpdateText = (config: TextClipConfig) => {
    if (editingTextClip) {
      setTimelineClips(prev => prev.map(c => 
        c.id === editingTextClip.id 
          ? { 
              ...c, 
              textConfig: {
                ...c.textConfig,
                ...config,
                xPercent: c.textConfig?.xPercent ?? config.xPercent ?? 50,
                yPercent: c.textConfig?.yPercent ?? config.yPercent ?? 50,
                widthPercent: c.textConfig?.widthPercent ?? config.widthPercent,
                heightPercent: c.textConfig?.heightPercent ?? config.heightPercent
              }, 
              name: config.text.split('\n')[0] || c.name 
            } 
          : c
      ));
    }
  };

  // Автосклейка под аудио
  const handleAutoFitPhotosToAudio = () => {
    const audioClip = timelineClips.find(c => c.trackType === 'background-audio') || timelineClips.find(c => c.type === 'audio');
    if (!audioClip) {
      alert('На дорожке фонового аудио нет музыки для синхронизации!');
      return;
    }

    const mainClips = timelineClips.filter(c => c.trackType === 'main-video').sort((a, b) => a.startTimeSec - b.startTimeSec);
    if (mainClips.length === 0) {
      alert('На основной дорожке нет фотографий/клипов!');
      return;
    }

    const totalAudioDuration = audioClip.durationSec;
    const perPhotoDuration = totalAudioDuration / mainClips.length;

    let offset = 0;
    const updatedClips = timelineClips.map(clip => {
      if (clip.trackType === 'main-video') {
        const newClip = {
          ...clip,
          startTimeSec: offset,
          durationSec: perPhotoDuration
        };
        offset += perPhotoDuration;
        return newClip;
      }
      return clip;
    });

    setTimelineClips(updatedClips);
  };

  // Добавление клипа
  const handleAddToTimeline = (item: MediaLibraryItem) => {
    let targetTrack: TrackType = 'main-video';
    if (item.type === 'audio') {
      targetTrack = item.subType === 'voice' ? 'voice-audio' : 'background-audio';
    } else if (item.type === 'overlay') {
      targetTrack = 'overlay';
    }

    const trackClips = timelineClips.filter(c => c.trackType === targetTrack);
    const lastClip = trackClips.sort((a, b) => (b.startTimeSec + b.durationSec) - (a.startTimeSec + a.durationSec))[0];
    const startTimeSec = lastClip ? lastClip.startTimeSec + lastClip.durationSec : 0;

    const newClip: TimelineClip = {
      id: 'clip-' + Date.now(),
      libraryItemId: item.id,
      name: item.name,
      type: item.type,
      trackType: targetTrack,
      startTimeSec,
      durationSec: item.durationSec || 6,
      url: item.url,
      thumbnailUrl: item.thumbnailUrl
    };

    setTimelineClips(prev => [...prev, newClip]);
    setLibraryItems(prev => prev.map(m => m.id === item.id ? { ...m, usedOnTimeline: true } : m));
    setSelectedTimelineClipId(newClip.id);
  };

  const handleSplitClip = () => {
    if (!selectedTimelineClipId) return;
    const clip = timelineClips.find(c => c.id === selectedTimelineClipId);
    if (!clip) return;

    if (currentTimeSec > clip.startTimeSec && currentTimeSec < (clip.startTimeSec + clip.durationSec)) {
      const firstDuration = currentTimeSec - clip.startTimeSec;
      const secondDuration = (clip.startTimeSec + clip.durationSec) - currentTimeSec;

      const firstPart: TimelineClip = { ...clip, durationSec: firstDuration };
      const secondPart: TimelineClip = {
        ...clip,
        id: 'clip-split-' + Date.now(),
        startTimeSec: currentTimeSec,
        durationSec: secondDuration
      };

      setTimelineClips(prev => prev.map(c => c.id === clip.id ? firstPart : c).concat(secondPart));
      setSelectedTimelineClipId(secondPart.id);
    }
  };

  const handleDeleteSelectedClip = () => {
    if (!selectedTimelineClipId) return;
    setTimelineClips(prev => prev.filter(c => c.id !== selectedTimelineClipId));
    setSelectedTimelineClipId(null);
  };

  const handleUpdateClipTime = (clipId: string, newStartTimeSec: number) => {
    setTimelineClips(prev => prev.map(c => c.id === clipId ? { ...c, startTimeSec: Math.max(0, newStartTimeSec) } : c));
  };

  const handleUpdateClipDuration = (clipId: string, newDurationSec: number, newStartTimeSec?: number) => {
    setTimelineClips(prev => prev.map(c => {
      if (c.id === clipId) {
        return {
          ...c,
          durationSec: Math.max(0.5, newDurationSec),
          startTimeSec: newStartTimeSec !== undefined ? Math.max(0, newStartTimeSec) : c.startTimeSec
        };
      }
      return c;
    }));
  };

  const handleSnapClipToAudio = (clipId: string) => {
    const audio = timelineClips.find(c => c.trackType === 'background-audio') || timelineClips.find(c => c.type === 'audio');
    if (!audio) return;

    const audioEnd = audio.startTimeSec + audio.durationSec;
    setTimelineClips(prev => prev.map(c => {
      if (c.id === clipId) {
        const targetDuration = Math.max(0.5, audioEnd - c.startTimeSec);
        return {
          ...c,
          durationSec: targetDuration
        };
      }
      return c;
    }));
  };

  // ТРЕБОВАНИЕ: Интерактивное изменение высоты окна приложения БЕЗ залипания курсора
  const handleWindowResizeMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizingWindow(true);
  };

  const handleWindowMouseMove = useCallback((e: MouseEvent) => {
    if (!isResizingWindow) return;
    const newH = Math.max(460, Math.min(window.innerHeight - 10, e.clientY));
    setWindowHeight(newH);
  }, [isResizingWindow]);

  useEffect(() => {
    if (isResizingWindow) {
      const stopResize = () => setIsResizingWindow(false);
      window.addEventListener('mousemove', handleWindowMouseMove);
      window.addEventListener('mouseup', stopResize);
      window.addEventListener('mouseleave', stopResize);
      window.addEventListener('blur', stopResize);
      document.addEventListener('mouseup', stopResize);
      return () => {
        window.removeEventListener('mousemove', handleWindowMouseMove);
        window.removeEventListener('mouseup', stopResize);
        window.removeEventListener('mouseleave', stopResize);
        window.removeEventListener('blur', stopResize);
        document.removeEventListener('mouseup', stopResize);
      };
    }
  }, [isResizingWindow, handleWindowMouseMove]);

  const handleDownloadSolutionZip = async () => {
    try {
      const zip = new JSZip();
      const rootFolder = zip.folder('GhjghjntyVideoEditor') || zip;

      rootFolder.file('BolideMovieCreatorMini.csproj', CSHARP_FILES.csproj);
      rootFolder.file('Program.cs', CSHARP_FILES.programCs);
      rootFolder.file('Form1.cs', CSHARP_FILES.form1Cs);
      rootFolder.file('Form1.Designer.cs', CSHARP_FILES.form1DesignerCs);
      rootFolder.file('MediaEngine.cs', CSHARP_FILES.mediaEngineCs);
      rootFolder.file('Models.cs', CSHARP_FILES.modelsCs);
      rootFolder.file('BolideMovieCreatorMini.sln', CSHARP_FILES.solutionSln);
      rootFolder.file('README.md', CSHARP_FILES.readmeMd);

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Ghjghjnty_VideoEditor_CSharp_WinForms.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-[#c8d1de] flex flex-col items-center justify-start p-1 sm:p-2 overflow-auto font-sans antialiased select-none">
      
      {/* Главное масштабируемое окно приложения */}
      <div 
        style={{ height: isMaximized ? 'calc(100vh - 8px)' : `${windowHeight}px` }}
        className="w-full max-w-[1400px] flex flex-col bg-[#e0e5ee] rounded shadow-2xl border border-[#9fa9b8] overflow-hidden transition-all duration-75 relative"
      >
        {/* 1. Header & Menu */}
        <div className="relative">
          <WinFormsHeader
            onOpenCodeViewer={() => setIsCodeModalOpen(true)}
            onDownloadSolutionZip={handleDownloadSolutionZip}
            isMaximized={isMaximized}
            onToggleMaximize={() => setIsMaximized(prev => !prev)}
          />
        </div>

        {/* 2. Рабочее пространство */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          
          {/* Верхняя половина: Слева Библиотека (Вкладки), Справа Плеер */}
          <div className="h-[52%] min-h-[220px] flex border-b border-[#a6b0be]">
            {/* ТРЕБОВАНИЕ: Компактная ширина панели вкладок (260px), раздвигающая плеер влево */}
             <div className="w-[300px] min-w-[280px] max-w-[330px] h-full flex flex-col shrink-0">

              <MediaLibrary
                items={libraryItems}
                selectedId={selectedLibraryId}
                onSelectItem={setSelectedLibraryId}
                onAddItem={(newItem) => setLibraryItems(prev => [newItem, ...prev])}
                onRemoveItem={(id) => {
                  setLibraryItems(prev => prev.filter(i => i.id !== id));
                  setTimelineClips(prev => prev.filter(c => c.libraryItemId !== id));
                }}
                onAddToTimeline={handleAddToTimeline}
                onApplyTransitionToAll={handleApplyTransitionToAll}
                onSetAsBackdrop={(item) => handleSetBackdropFromImage(item.url || item.thumbnailUrl, item.name)}
              />
            </div>

            {/* Правая панель: Окно предпросмотра с интерактивной трансформацией фото и установкой фона */}
            <div className="flex-1 min-w-0 h-full flex flex-col">
              <VideoPlayerPreview
                tracks={tracks}
                clips={timelineClips}
                currentTimeSec={currentTimeSec}
                totalDurationSec={totalDurationSec}
                isPlaying={isPlaying}
                audioMix={audioMix}
                resolution={selectedResolution}
                selectedClipId={selectedTimelineClipId}
                isTextEditing={isTextModalOpen || isScrollingTextModalOpen}
                editingTextClip={editingTextClip}
                onTogglePlayPause={togglePlayPause}
                onStop={handleStop}
                onSeek={handleSeek}
                onMusicVolumeChange={handleMusicVolumeChange}
                onVoiceVolumeChange={handleVoiceVolumeChange}
                onUpdateClipTransform={handleUpdateClipTransform}
                onUpdateTextConfig={handleUpdateTextConfig}
                onEditTextClip={handleEditTextClip}
              />
            </div>
          </div>

          {/* Панель инструментов над таймлайном */}
          <TimelineToolbar
            currentResolution={selectedResolution}
            onSelectResolution={setSelectedResolution}
            onExport={() => setIsExportModalOpen(true)}
            isExporting={isExportingVideo}
            onAutoFitPhotosToAudio={handleAutoFitPhotosToAudio}
            onAddOverlayClip={() => setIsOverlayModalOpen(true)}
            onOpenTextParams={() => handleOpenTextParams()}
            onOpenScrollingText={() => handleOpenScrollingText()}
            onSplitClip={handleSplitClip}
            onDeleteSelectedClip={handleDeleteSelectedClip}
            hasSelectedClip={!!selectedTimelineClipId}
            zoomLevel={zoomLevel}
            onZoomIn={() => setZoomLevel(prev => Math.min(1.0, prev * 1.25))}
            onZoomOut={() => {
              setZoomLevel(prev => Math.max(0.4, prev / 1.25));
              setIsTimeInMinutes(true);
            }}
          />

          {/* Нижняя половина: Дорожки таймлайна (Основное видео, Музыка, Дорожка для фона + Добавление дорожек вверх/вниз) */}
          <Timeline
            tracks={tracks}
            clips={timelineClips}
            currentTimeSec={currentTimeSec}
            totalDurationSec={totalDurationSec}
            selectedClipId={selectedTimelineClipId}
            zoomLevel={zoomLevel}
            onSelectClip={setSelectedTimelineClipId}
            onSeek={handleSeek}
            onUpdateClipTime={handleUpdateClipTime}
            onUpdateClipDuration={handleUpdateClipDuration}
            onSnapClipToAudio={handleSnapClipToAudio}
            onDropMediaOnTrack={handleDropMediaOnTrack}
            onApplyTransitionToClip={handleApplyTransitionToClip}
            onApplyTransitionEdge={handleApplyTransitionEdge}
            onUpdateAudioFades={handleUpdateAudioFades}
            onAddTrackAbove={handleAddTrackAbove}
            onAddTrackBelow={handleAddTrackBelow}
            onRemoveTrack={handleRemoveTrack}
            onToggleTrackVisibility={handleToggleTrackVisibility}
            onEditTextClip={handleEditTextClip}
            isTimeInMinutes={isTimeInMinutes}
          />
        </div>

        {/* 3. Status Bar */}
        <StatusStrip
          totalDurationSec={totalDurationSec}
          clipsCount={timelineClips.length}
        />

        {/* ТРЕБОВАНИЕ: Интерактивная ручка растягивания и уменьшения окна приложения */}
        {!isMaximized && (
          <div
            onMouseDown={handleWindowResizeMouseDown}
            className="h-3 w-full bg-[#cbd5e1] hover:bg-indigo-400 active:bg-indigo-600 cursor-row-resize flex items-center justify-center border-t border-[#a6b0be] transition-colors group"
            title="Потяните вниз для растягивания окна приложения или вверх для уменьшения"
          >
            <GripHorizontal className="w-5 h-3 text-slate-500 group-hover:text-white" />
          </div>
        )}
      </div>

      {/* Оверлей захвата мыши для мгновенного прекращения растягивания при отпускании кнопки */}
      {isResizingWindow && <div className="fixed inset-0 z-50 cursor-row-resize select-none" />}

      {/* C# .NET Code Viewer */}
      <CodeViewerModal
        isOpen={isCodeModalOpen}
        onClose={() => setIsCodeModalOpen(false)}
      />

      {/* MP4 Render Modal */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        clips={timelineClips}
        tracks={tracks}
        totalDurationSec={totalDurationSec}
        resolution={selectedResolution}
        audioMix={audioMix}
        onExportStateChange={setIsExportingVideo}
      />

      {/* Модальное окно размещения фото/логотипа */}
      <OverlayPlacementModal
        isOpen={isOverlayModalOpen}
        onClose={() => setIsOverlayModalOpen(false)}
        libraryItems={libraryItems}
        currentTimeSec={currentTimeSec}
        totalDurationSec={totalDurationSec}
        onApplyOverlay={handleApplyOverlay}
      />

      {/* ТРЕБОВАНИЕ: Окно «Параметры текста» (Скриншот 5 и 10) */}
      <TextParamsModal
        isOpen={isTextModalOpen}
        onClose={() => setIsTextModalOpen(false)}
        onSave={handleSaveTextConfig}
        initialConfig={editingTextClip?.textConfig}
        onLiveUpdate={handleLiveUpdateText}
      />

      {/* ТРЕБОВАНИЕ: Окно «Редактирование текста» (Скриншот 9) */}
      <ScrollingTextModal
        isOpen={isScrollingTextModalOpen}
        onClose={() => setIsScrollingTextModalOpen(false)}
        onSave={handleSaveTextConfig}
        initialConfig={editingTextClip?.textConfig}
        onLiveUpdate={handleLiveUpdateText}
      />
    </div>
  );
}
