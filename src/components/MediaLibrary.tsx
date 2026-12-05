import React, { useState, useRef } from 'react';
import { MediaLibraryItem, MediaType, TransitionItem } from '../types';
import { TRANSITIONS_LIBRARY } from '../sampleData';
import { 
  FolderOpen, X, ArrowDown, Check, Music, Video, 
  Image as ImageIcon, Mic, Layers, Wand2 
} from 'lucide-react';

interface MediaLibraryProps {
  items: MediaLibraryItem[];
  selectedId: string | null;
  onSelectItem: (id: string) => void;
  onAddItem: (newItem: MediaLibraryItem) => void;
  onRemoveItem: (id: string) => void;
  onAddToTimeline: (item: MediaLibraryItem) => void;
  onApplyTransitionToAll?: (transition: TransitionItem) => void;
  onSetAsBackdrop?: (item: MediaLibraryItem) => void;
}

// Вспомогательная функция захвата реального первого кадра и длительности видео
function extractVideoMetadataAndThumb(videoUrl: string): Promise<{ durationSec: number; thumbnailUrl: string; resolution?: string }> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.src = videoUrl;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    let resolved = false;
    const finish = (dur: number, thumb: string, res?: string) => {
      if (resolved) return;
      resolved = true;
      resolve({ durationSec: dur, thumbnailUrl: thumb, resolution: res });
    };

    video.onloadedmetadata = () => {
      const dur = (video.duration && !isNaN(video.duration) && isFinite(video.duration) && video.duration > 0)
        ? Math.round(video.duration * 10) / 10
        : 6;
      const res = (video.videoWidth && video.videoHeight) ? `${video.videoWidth}x${video.videoHeight}` : undefined;
      video.currentTime = Math.min(0.5, dur / 2);

      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth || 320;
          canvas.height = video.videoHeight || 180;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
            finish(dur, dataUrl, res);
            return;
          }
        } catch {}
        finish(dur, '', res);
      };
    };

    video.onerror = () => finish(6, '');
    setTimeout(() => finish(6, ''), 2500);
  });
}

export const MediaLibrary: React.FC<MediaLibraryProps> = ({
  items,
  selectedId,
  onSelectItem,
  onAddItem,
  onRemoveItem,
  onAddToTimeline,
  onApplyTransitionToAll
}) => {
  const [activeTab, setActiveTab] = useState<'media' | 'audio' | 'transitions' | 'effects' | 'more'>('media');
  const [selectedTransitionId, setSelectedTransitionId] = useState<string>(TRANSITIONS_LIBRARY[0]?.id || '');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const tabs = [
    { id: 'media', label: 'Фото/Видео' },
    { id: 'audio', label: 'Аудио' },
    { id: 'transitions', label: 'Переходы' },
    { id: 'effects', label: 'Эффекты' }
  ] as const;

  const filteredItems = items.filter(item => {
    if (activeTab === 'media') return item.type === 'video' || item.type === 'image' || item.type === 'overlay';
    if (activeTab === 'audio') return item.type === 'audio';
    return true;
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const lowerName = file.name.toLowerCase();
      const isVoice = lowerName.includes('голос') || lowerName.includes('voice');
      const isAudio = file.type.startsWith('audio') || lowerName.endsWith('.mp3') || lowerName.endsWith('.wav') || lowerName.endsWith('.ogg') || lowerName.endsWith('.m4a');
      const isVideo = file.type.startsWith('video') || lowerName.endsWith('.mp4') || lowerName.endsWith('.avi') || lowerName.endsWith('.mov') || lowerName.endsWith('.mkv') || lowerName.endsWith('.webm');
      const isImage = file.type.startsWith('image');
      const type: MediaType = isAudio ? 'audio' : isVideo ? 'video' : 'image';
      
      const objectUrl = URL.createObjectURL(file);

      let durationSec = isAudio ? 60 : 6;
      let thumbnailUrl = isImage ? objectUrl : '';
      let resolution: string | undefined = isImage ? '1920x1080' : undefined;

      if (isAudio) {
        try {
          const audio = new Audio();
          audio.src = objectUrl;
          await new Promise<void>((resolve) => {
            audio.onloadedmetadata = () => resolve();
            audio.onerror = () => resolve();
            setTimeout(resolve, 1000);
          });
          if (audio.duration && !isNaN(audio.duration) && isFinite(audio.duration) && audio.duration > 0) {
            durationSec = Math.round(audio.duration * 10) / 10;
          }
        } catch {}
      } else if (isVideo) {
        const meta = await extractVideoMetadataAndThumb(objectUrl);
        durationSec = meta.durationSec;
        thumbnailUrl = meta.thumbnailUrl;
        resolution = meta.resolution;
      }

      const newItem: MediaLibraryItem = {
        id: 'uploaded-' + Date.now() + '-' + i,
        name: file.name,
        type,
        subType: isVoice ? 'voice' : 'music',
        durationSec,
        url: objectUrl,
        thumbnailUrl,
        resolution,
        usedOnTimeline: false
      };

      onAddItem(newItem);
    }
    if (e.target) e.target.value = '';
  };

  const selectedItem = items.find(i => i.id === selectedId);

  return (
    <div className="flex flex-col h-full bg-[#f8f9fc] border-r border-[#bdc3cd] select-none text-[11px] font-sans overflow-hidden">
      <div className="grid grid-cols-4 border-b border-[#a9b2be] bg-[#e1e6ee] pt-1 px-0.5 gap-0.5 w-full overflow-hidden">
               {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={
              'py-1 px-0.5 rounded-t text-[9px] font-medium cursor-pointer transition-all border-t border-l border-r truncate text-center ' +
              (activeTab === tab.id
                ? 'bg-white text-slate-900 border-[#a9b2be] -mb-[1px] pb-1.5 font-bold shadow-xs'
                : 'bg-[#d8e0ea] hover:bg-[#ebf0f7] text-slate-700 border-transparent')
            }
          >
            {tab.label}
          </button>
        ))}
   </div>


      <div className="flex items-center gap-1 p-1 bg-gradient-to-b from-[#f3f5f8] to-[#e4e8ef] border-b border-[#c8cfd8]">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1 px-1.5 py-0.5 bg-white hover:bg-sky-50 active:bg-sky-100 border border-[#b0b8c4] rounded text-slate-800 text-[10px] shadow-xs cursor-pointer"
          title="Добавить файлы"
        >
          <FolderOpen className="w-3 h-3 text-amber-500 fill-amber-500/20" />
          <span>Добавить</span>
        </button>

        <button
          disabled={!selectedItem}
          onClick={() => selectedId && onRemoveItem(selectedId)}
                 className={
         'flex items-center gap-1 px-1.5 py-0.5 border rounded text-[10px] shadow-xs ' +
         (selectedItem
           ? 'bg-white hover:bg-rose-50 border-[#b0b8c4] text-rose-700 cursor-pointer'
           : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed')
       }

          title="Удалить"
        >
          <X className="w-3 h-3 text-rose-600" />
          <span>Удалить</span>
        </button>

        <button
          disabled={!selectedItem}
          onClick={() => selectedItem && onAddToTimeline(selectedItem)}
                    className={
            'flex items-center gap-1 px-1.5 py-0.5 border rounded text-[10px] shadow-xs ' +
            (selectedItem
              ? 'bg-white hover:bg-emerald-50 border-[#b0b8c4] text-emerald-700 cursor-pointer font-semibold'
              : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed')
          }

          title="Добавить на таймлайн"
        >
          <ArrowDown className="w-3 h-3 text-emerald-600" />
          <span>На таймлайн</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,video/*,audio/*"
          className="hidden"
          onChange={handleFileUpload}
        />
      </div>

      <div className="flex-1 overflow-y-auto p-1.5 bg-white">
        {activeTab === 'transitions' ? (
          <div className="flex flex-col gap-1">
            <div className="pb-1 mb-1 border-b border-slate-200 text-[9.5px] text-slate-500 font-medium">
              Щёлкните для выбора и перетащите на клип на таймлайне:
            </div>

            {TRANSITIONS_LIBRARY.map((tr) => {
              const isSelected = selectedTransitionId === tr.id;
              return (
                <div
                  key={tr.id}
                  draggable
                  onDragStart={(e) => {
                    setSelectedTransitionId(tr.id);
                    e.dataTransfer.setData('application/x-transition-type', tr.type);
                    e.dataTransfer.setData('text/plain', tr.name);

                    const redStrip = document.createElement('div');
                    redStrip.style.width = '10px';
                    redStrip.style.height = '38px';
                    redStrip.style.backgroundColor = '#e11d48';
                    redStrip.style.border = '1.5px solid #ffffff';
                    redStrip.style.borderRadius = '2px';
                    redStrip.style.boxShadow = '0 3px 8px rgba(0,0,0,0.6)';
                    redStrip.style.position = 'fixed';
                    redStrip.style.top = '-9999px';
                    redStrip.style.left = '-9999px';
                    redStrip.style.display = 'flex';
                    redStrip.style.alignItems = 'center';
                    redStrip.style.justifyContent = 'center';
                    redStrip.style.color = '#ffffff';
redStrip.style.fontSize = '8px';
redStrip.style.fontWeight = 'bold';
redStrip.innerText = '⧖';
document.body.appendChild(redStrip);
e.dataTransfer.setDragImage(redStrip, 5, 19);
setTimeout(() => {
if (document.body.contains(redStrip)) {
document.body.removeChild(redStrip);
}
}, 0);
}}
onClick={() => setSelectedTransitionId(tr.id)}
                  className={
                    'flex items-center justify-between p-1.5 rounded border transition-all cursor-grab active:cursor-grabbing select-none ' +
                    (isSelected
                      ? 'bg-[#d8eafc] border-[#3399ff] ring-1 ring-[#3399ff]'
                      : 'bg-[#fafbfe] hover:bg-[#eef4fc] border-[#d8dee8]')
                  }
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <div className={'w-3.5 h-3.5 rounded-xs bg-gradient-to-r ' + tr.previewGradient + ' shrink-0 shadow-xs flex items-center justify-center text-white text-[8px] font-bold'}>
                      ⧖
                    </div>
                    <span className="font-semibold text-slate-800 text-[10.5px] truncate">
                      {tr.name}
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-500 font-mono shrink-0 ml-1">
                    {tr.durationSec}s
                  </span>
                </div>


);
})}
{onApplyTransitionToAll && (
<button
onClick={() => {
const sel = TRANSITIONS_LIBRARY.find(t => t.id === selectedTransitionId) || TRANSITIONS_LIBRARY[0];
onApplyTransitionToAll(sel);
}}
className="mt-2 w-full py-1 bg-[#edf2f8] hover:bg-indigo-600 hover:text-white border border-[#c5d0de] rounded text-[10px] font-medium text-slate-700 transition-colors cursor-pointer"
>
                Применить выделенный ко всем клипам
              </button>
            )}
          </div>
        ) : activeTab === 'effects' ? (
          <div className="p-3 text-center text-slate-500">
            <Wand2 className="w-6 h-6 mx-auto text-indigo-500 mb-1 opacity-80" />
            <div className="font-semibold text-slate-700 text-xs">Эффекты</div>
            <p className="text-[10px] text-slate-500 mt-0.5">Цветокоррекция, фильтры и титры</p>
          </div>
        ) : activeTab === 'more' ? (
          <div className="p-3 text-center text-slate-500">
            <Layers className="w-6 h-6 mx-auto text-indigo-500 mb-1 opacity-80" />
            <div className="font-semibold text-slate-700 text-xs">Дополнительно</div>
            <p className="text-[10px] text-slate-500 mt-0.5">Звуковые эффекты, микрофон и титры</p>
          </div>
        ) : activeTab === 'audio' ? (
          <div className="flex flex-col gap-1">

{filteredItems.map(item => {
const isSelected = selectedId === item.id;
const isVoice = item.subType === 'voice';
return (
<div
key={item.id}
draggable
onDragStart={(e) => {
e.dataTransfer.setData('text/plain', item.id);
e.dataTransfer.setData('application/x-media-type', 'audio');
if (item.subType) {
e.dataTransfer.setData('application/x-media-subtype', item.subType);
}
}}
onClick={() => onSelectItem(item.id)}
onDoubleClick={() => onAddToTimeline(item)}
 className={
    'flex items-center justify-between px-2 py-1.5 rounded border transition-all cursor-grab active:cursor-grabbing select-none ' +
               (isSelected
                      ? 'bg-[#d8eafc] border-[#3399ff] ring-1 ring-[#3399ff]'
                      : 'bg-[#fafbfe] hover:bg-[#eef4fc] border-[#d8dee8]')
                  }
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={'w-5 h-5 rounded flex items-center justify-center shrink-0 ' + (isVoice ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700')}>
                      {isVoice ? <Mic className="w-3 h-3" /> : <Music className="w-3 h-3" />}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-medium text-slate-800 text-[10px] truncate leading-tight">
                        {item.name}
                      </span>
                      <span className="text-[8.5px] text-slate-500 font-mono">
                        {isVoice ? 'Голосовой файл' : 'Аудиофайл'} • {item.durationSec}s
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-1">
                    {item.usedOnTimeline && (
                      <span className="text-[8px] bg-emerald-600 text-white px-1 py-0.5 rounded font-medium">
                        В проекте
                      </span>
                    )}
                  </div>
                </div>

);
            })}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center p-3">
            <FolderOpen className="w-8 h-8 mb-1.5 text-slate-300" />
            <p className="text-[10.5px]">Нет файлов в папке.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">

{filteredItems.map(item => {
const isSelected = selectedId === item.id;
return (
<div
key={item.id}
draggable
onDragStart={(e) => {
e.dataTransfer.setData('text/plain', item.id);
e.dataTransfer.setData('application/x-media-type', item.type);
if (item.subType) {
e.dataTransfer.setData('application/x-media-subtype', item.subType);
}
}}
onClick={() => onSelectItem(item.id)}
onDoubleClick={() => onAddToTimeline(item)}
                  className={
                    'group relative flex flex-col p-1 rounded border transition-all cursor-grab active:cursor-grabbing ' +
                    (isSelected
                      ? 'bg-[#d8eafc] border-[#3399ff] ring-1 ring-[#3399ff]'
                      : 'bg-[#fafbfe] hover:bg-[#eef4fc] border-[#d8dee8]')
                  }
                >
                  <div className="w-full h-13 bg-slate-900 rounded-xs overflow-hidden flex items-center justify-center relative shadow-inner">
                    {item.thumbnailUrl ? (
                      <img
                        src={item.thumbnailUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Video className="w-5 h-5 text-slate-400" />
                    )}

                    <div className="absolute top-0.5 left-0.5 bg-black/60 text-white p-0.5 rounded text-[8px] flex items-center">
                      {item.type === 'image' && <ImageIcon className="w-2 h-2 text-amber-400" />}
                      {item.type === 'overlay' && <Layers className="w-2 h-2 text-purple-400" />}
                      {item.type === 'video' && <Video className="w-2 h-2 text-sky-400" />}
                    </div>

                    {item.usedOnTimeline && (
                      <div className="absolute bottom-0.5 right-0.5 bg-emerald-600 text-white rounded-full p-0.5 shadow-sm" title="На таймлайне">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </div>
                    )}
                  </div>

                  <div className="mt-0.5 flex flex-col min-w-0">
                    <span className="font-medium text-slate-800 truncate text-[9.5px]" title={item.name}>
                      {item.name}
                    </span>
                    <span className="text-[8.5px] text-slate-500 font-mono">
                      {item.durationSec.toFixed(1)}s
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="px-1.5 py-1 bg-[#edf1f7] border-t border-[#ccd3dd] text-[9.5px] text-slate-600 flex justify-between">
        <span>Всего: {filteredItems.length}</span>
        <span className="text-indigo-600 font-medium">Перетащите ↷</span>
      
    </div>
  </div>
  );
};
