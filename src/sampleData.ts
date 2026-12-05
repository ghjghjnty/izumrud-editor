import { MediaLibraryItem, TimelineClip, TransitionItem, TimelineTrack } from './types';

// Библиотека переходов на русском языке
export const TRANSITIONS_LIBRARY: TransitionItem[] = [
  {
    id: 'tr-crossfade',
    name: 'Плавное растворение (Наплыв)',
    type: 'crossfade',
    description: 'Мягкий кинематографический наплыв одного кадра на другой',
    durationSec: 1.0,
    previewGradient: 'from-blue-600 via-indigo-500 to-purple-600'
  },
  {
    id: 'tr-fade-black',
    name: 'Затемнение в черный',
    type: 'fade-to-black',
    description: 'Классическое угасание в темный экран и появление следующего фото',
    durationSec: 1.0,
    previewGradient: 'from-slate-800 via-slate-900 to-black'
  },
  {
    id: 'tr-slide-left',
    name: 'Сдвиг влево',
    type: 'slide-left',
    description: 'Динамичное вытеснение кадра слева направо',
    durationSec: 0.8,
    previewGradient: 'from-emerald-600 via-teal-500 to-cyan-600'
  },
  {
    id: 'tr-slide-right',
    name: 'Сдвиг вправо',
    type: 'slide-right',
    description: 'Плавный сдвиг кадра в правую сторону экрана',
    durationSec: 0.8,
    previewGradient: 'from-cyan-600 via-teal-500 to-emerald-600'
  },
  {
    id: 'tr-zoom-in',
    name: 'Наезд (Приближение)',
    type: 'zoom-in',
    description: 'Эффект приближения из глубины кадра',
    durationSec: 1.0,
    previewGradient: 'from-rose-600 via-pink-500 to-orange-500'
  },
  {
    id: 'tr-wipe',
    name: 'Шторка (Вытеснение)',
    type: 'wipe',
    description: 'Горизонтальное открытие следующего изображения шторкой',
    durationSec: 0.8,
    previewGradient: 'from-amber-500 via-orange-500 to-rose-600'
  }
];

// ТРЕБОВАНИЕ: Больше не загружать тестовые образцы (картинки, аудио, голосовое) - поля остаются пустыми
export const SAMPLE_MEDIA_LIBRARY: MediaLibraryItem[] = [];

// Начальные дорожки таймлайна (чистые, готовые к загрузке файлов пользователем)
export const INITIAL_TRACKS: TimelineTrack[] = [
  { id: 'track-video', type: 'main-video', title: '🎬 Основное видео / фото', color: '#2980b9', bg: '#f4f7fb' },
  { id: 'track-audio', type: 'background-audio', title: '🎵 Фоновое аудио (Музыка)', color: '#27ae60', bg: '#f0faf3' },
  { id: 'track-backdrop', type: 'backdrop', title: '🖼️ Дорожка для фона', color: '#8e44ad', bg: '#fbf5fd' }
];

// Начальное состояние таймлайна - полностью пустое
export const INITIAL_TIMELINE_CLIPS: TimelineClip[] = [];
