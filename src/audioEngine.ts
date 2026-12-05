// Движок воспроизведения аудио с поддержкой реальных аудиофайлов пользователя и микширования громкости

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let voiceGain: GainNode | null = null;

// Реальные HTML5 аудио элементы для воспроизведения загруженных пользователем mp3/wav/ogg файлов
let realMusicAudio: HTMLAudioElement | null = null;
let realVoiceAudio: HTMLAudioElement | null = null;
let onAudioEndedCallback: (() => void) | null = null;

export function setOnAudioEnded(callback: (() => void) | null) {
  onAudioEndedCallback = callback;
}

export function initAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioContextClass();
    
    masterGain = audioCtx.createGain();
    masterGain.connect(audioCtx.destination);
    masterGain.gain.value = 1.0;

    musicGain = audioCtx.createGain();
    musicGain.connect(masterGain);
    musicGain.gain.value = 0.7;

    voiceGain = audioCtx.createGain();
    voiceGain.connect(masterGain);
    voiceGain.gain.value = 0.9;
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

export function setMusicVolume(volume0to1: number) {
  initAudioContext();
  const val = Math.max(0, Math.min(1, volume0to1));
  if (musicGain && audioCtx) {
    musicGain.gain.setValueAtTime(val, audioCtx.currentTime);
  }
  if (realMusicAudio) {
    realMusicAudio.volume = val;
  }
}

export function setVoiceVolume(volume0to1: number) {
  initAudioContext();
  const val = Math.max(0, Math.min(1, volume0to1));
  if (voiceGain && audioCtx) {
    voiceGain.gain.setValueAtTime(val, audioCtx.currentTime);
  }
  if (realVoiceAudio) {
    realVoiceAudio.volume = val;
  }
}

export function setMusicMuted(muted: boolean) {
  if (realMusicAudio) {
    realMusicAudio.muted = muted;
  }
}

export function setVoiceMuted(muted: boolean) {
  if (realVoiceAudio) {
    realVoiceAudio.muted = muted;
  }
}

export function setMusicPlaybackRate(rate: number) {
  if (realMusicAudio) {
    try {
      realMusicAudio.playbackRate = Math.max(0.5, Math.min(2.0, rate));
    } catch {}
  }
}

// Плавное нарастание (Fade In) и затухание (Fade Out) аудиофайла
export function updateAudioEnvelope(currentTimeSec: number, audioDurationSec: number, fadeInSec = 0, fadeOutSec = 0, baseVol = 0.75) {
  initAudioContext();
  let multiplier = 1.0;
  if (fadeInSec > 0 && currentTimeSec < fadeInSec) {
    multiplier = Math.max(0.01, currentTimeSec / fadeInSec);
  } else if (fadeOutSec > 0 && currentTimeSec > (audioDurationSec - fadeOutSec)) {
    multiplier = Math.max(0.01, (audioDurationSec - currentTimeSec) / fadeOutSec);
  }
  const effectiveVol = Math.max(0, Math.min(1, baseVol * multiplier));
  
  if (musicGain && audioCtx) {
    musicGain.gain.setValueAtTime(effectiveVol, audioCtx.currentTime);
  }
  if (realMusicAudio) {
    realMusicAudio.volume = effectiveVol;
  }
}

// Запуск воспроизведения пользовательского аудио
export function startAudioPlayback(
  currentSec: number, 
  musicVol = 0.7, 
  voiceVol = 0.9, 
  userMusicUrl?: string, 
  userVoiceUrl?: string
) {
  initAudioContext();
  stopAudioPlayback();

  // 1. Воспроизведение реального музыкального файла пользователя
  if (userMusicUrl && (userMusicUrl.startsWith('blob:') || userMusicUrl.startsWith('data:') || userMusicUrl.startsWith('http'))) {
    if (!realMusicAudio) {
      realMusicAudio = new Audio();
    }
    if (realMusicAudio.src !== userMusicUrl) {
      realMusicAudio.src = userMusicUrl;
    }
    realMusicAudio.volume = Math.max(0, Math.min(1, musicVol));
    
    // Безопасный seek
    try {
      realMusicAudio.currentTime = Math.max(0, currentSec);
    } catch {
      // Игнорируем задержку метаданных
    }
    realMusicAudio.onended = () => {
      if (onAudioEndedCallback) {
        onAudioEndedCallback();
      }
    };
    realMusicAudio.play().catch(() => {
      // Разрешение автозапуска в браузере
    });
  }

  // 2. Воспроизведение голосовой дорожки
  if (userVoiceUrl && (userVoiceUrl.startsWith('blob:') || userVoiceUrl.startsWith('data:') || userVoiceUrl.startsWith('http'))) {
    if (!realVoiceAudio) {
      realVoiceAudio = new Audio();
    }
    if (realVoiceAudio.src !== userVoiceUrl) {
      realVoiceAudio.src = userVoiceUrl;
    }
    realVoiceAudio.volume = Math.max(0, Math.min(1, voiceVol));
    try {
      realVoiceAudio.currentTime = Math.max(0, currentSec);
    } catch {
      // noop
    }
    realVoiceAudio.play().catch(() => {});
  }
}

export function seekAudioPlayback(currentSec: number) {
  if (realMusicAudio) {
    try {
      realMusicAudio.currentTime = Math.max(0, currentSec);
    } catch {}
  }
  if (realVoiceAudio) {
    try {
      realVoiceAudio.currentTime = Math.max(0, currentSec);
    } catch {}
  }
}

export function stopAudioPlayback() {
  if (realMusicAudio) {
    realMusicAudio.pause();
    try {
      realMusicAudio.currentTime = 0;
    } catch {}
  }
  if (realVoiceAudio) {
    realVoiceAudio.pause();
    try {
      realVoiceAudio.currentTime = 0;
    } catch {}
  }
}
