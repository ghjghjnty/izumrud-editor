import React, { useState, useEffect, useRef } from 'react';
import { TextClipConfig } from '../types';
import { X, Bold, Italic, AlignLeft, AlignCenter, AlignRight, Play, Pause, ScrollText } from 'lucide-react';

interface ScrollingTextModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (config: TextClipConfig) => void;
  initialConfig?: Partial<TextClipConfig>;
  onLiveUpdate?: (config: TextClipConfig) => void;
}

const DEFAULT_LOREM = `Lorem ipsum dolor sit amet
consectetuer adipiscing elit.
Aenean commodo ligula eget dolor.
Aenean massa
Cum sociis natoque penatibus et
magnis dis parturient montes
nascetur ridiculus mus
Donec quam felis
ultricies nec
pellentesque eu
pretium quis sem
Nulla consequat massa quis enim
Donec pede justo
fringilla vel, aliquet nec,`;

const FONTS = [
  'Arial',
  'Segoe UI',
  'Times New Roman',
  'Impact',
  'Verdana',
  'Trebuchet MS',
  'Georgia',
  'Roboto'
];

export const ScrollingTextModal: React.FC<ScrollingTextModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialConfig,
  onLiveUpdate
}) => {
  const [text, setText] = useState(DEFAULT_LOREM);
  const [fontFamily, setFontFamily] = useState('Arial');
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('left');

  // Вкладки: 'properties' | 'color'
  const [activeTab, setActiveTab] = useState<'properties' | 'color'>('properties');

  // Свойства из Скриншота 9:
  const [fontSize, setFontSize] = useState(14);
  const [scrollSpeed, setScrollSpeed] = useState(5); // строк в сек.
  const [margins, setMargins] = useState(5); // 5%
  const [hasOutline, setHasOutline] = useState(true);

  // Цвет:
  const [color, setColor] = useState('#ffffff');
  const [outlineColor, setOutlineColor] = useState('#000000');

  // Предпросмотр прокрутки внизу
  const [previewProgress, setPreviewProgress] = useState(0.2);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);

  // ТРЕБОВАНИЕ: Окно «Редактирование текста» должно двигаться по экрану зажатием левой кнопкой мышки и не перекрывать экран плеера
  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 20, y: 70 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ mouseX: number; mouseY: number; initialX: number; initialY: number }>({ mouseX: 0, mouseY: 0, initialX: 20, initialY: 70 });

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

  useEffect(() => {
    if (initialConfig) {
      if (initialConfig.text !== undefined) setText(initialConfig.text);
      if (initialConfig.fontFamily) setFontFamily(initialConfig.fontFamily);
      if (initialConfig.fontSize) setFontSize(initialConfig.fontSize);
      if (initialConfig.isBold !== undefined) setIsBold(initialConfig.isBold);
      if (initialConfig.isItalic !== undefined) setIsItalic(initialConfig.isItalic);
      if (initialConfig.align) setAlign(initialConfig.align);
      if (initialConfig.color) setColor(initialConfig.color);
      if (initialConfig.outlineColor) setOutlineColor(initialConfig.outlineColor);
      if (initialConfig.scrollSpeedLinesPerSec !== undefined) setScrollSpeed(initialConfig.scrollSpeedLinesPerSec);
      if (initialConfig.marginsPercent !== undefined) setMargins(initialConfig.marginsPercent);
      if (initialConfig.hasOutline !== undefined) setHasOutline(initialConfig.hasOutline);
    }
  }, [initialConfig, isOpen]);

  // ТРЕБОВАНИЕ: При написании текста в Окно «Редактирование текста» дополнительно отображать текст на экране плеера
  useEffect(() => {
    if (!isOpen) return;
    onLiveUpdate?.({
      mode: 'scrolling',
      text: text,
      fontFamily,
      fontSize,
      color,
      outlineColor,
      hasOutline,
      isBold,
      isItalic,
      align,
      scrollSpeedLinesPerSec: scrollSpeed,
      marginsPercent: margins,
      xPercent: 50,
      yPercent: 50,
      widthPercent: 90,
      heightPercent: 80
    });
  }, [
    isOpen, text, fontFamily, fontSize, color, outlineColor,
    hasOutline, isBold, isItalic, align, scrollSpeed, margins, onLiveUpdate
  ]);

  useEffect(() => {
    let timer: any;
    if (isPreviewPlaying) {
      timer = setInterval(() => {
        setPreviewProgress(prev => (prev >= 1 ? 0 : prev + 0.05));
      }, 200);
    }
    return () => clearInterval(timer);
  }, [isPreviewPlaying]);

  if (!isOpen) return null;

  const handleApply = () => {
    onSave({
      mode: 'scrolling',
      text: text.trim() ? text : DEFAULT_LOREM,
      fontFamily,
      fontSize,
      color,
      outlineColor,
      isBold,
      isItalic,
      align,
      hasOutline,
      scrollSpeedLinesPerSec: scrollSpeed,
      marginsPercent: margins,
      xPercent: 50,
      yPercent: 50,
      widthPercent: 90,
      heightPercent: 80
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 pointer-events-none select-none">
      <div 
        style={{
          transform: `translate3d(${position.x}px, ${position.y}px, 0)`
        }}
        className="pointer-events-auto absolute top-0 left-0 bg-[#f0f2f5] text-slate-800 border-2 border-slate-400 w-full max-w-sm rounded-lg shadow-[0_12px_36px_rgba(0,0,0,0.55)] overflow-hidden flex flex-col font-sans text-xs animate-in fade-in duration-150"
      >
        
        {/* ТРЕБОВАНИЕ: Заголовок окна «Редактирование текста» с возможностью перетаскивания окна */}
        <div 
          onMouseDown={handleHeaderMouseDown}
          className="flex items-center justify-between px-3 py-1.5 bg-[#e4e8ee] border-b border-slate-300 cursor-move"
          title="Зажмите левую кнопку мыши для перемещения окна"
        >
          <div className="flex items-center gap-1.5 font-semibold text-slate-800 text-xs pointer-events-none">
            <ScrollText className="w-3.5 h-3.5 text-indigo-600" />
            <span>Редактирование текста</span>
            <span className="text-[10px] font-normal text-slate-500">(потяните мышкой)</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-300 rounded text-slate-600 hover:text-black cursor-pointer transition-colors"
            title="Закрыть окно"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Верхняя строка управления шрифтом (Скриншот 9) */}
        <div className="flex items-center gap-1 p-2 bg-[#f8f9fa] border-b border-slate-300">
          <select
            value={fontFamily}
            onChange={(e) => setFontFamily(e.target.value)}
            className="h-6 bg-white border border-slate-400 rounded px-1.5 text-[11px] font-medium text-slate-800 cursor-pointer flex-1"
          >
            {FONTS.map(f => (
              <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>
            ))}
          </select>

          {/* Жирный (B) */}
          <button
            type="button"
            onClick={() => setIsBold(prev => !prev)}
            className={`w-6 h-6 rounded flex items-center justify-center font-bold text-xs border transition-colors cursor-pointer ${
              isBold ? 'bg-indigo-100 border-indigo-500 text-indigo-800' : 'bg-white border-slate-400 text-slate-700 hover:bg-slate-100'
            }`}
            title="Жирный"
          >
            <Bold className="w-3 h-3" />
          </button>

          {/* Курсив (I) */}
          <button
            type="button"
            onClick={() => setIsItalic(prev => !prev)}
            className={`w-6 h-6 rounded flex items-center justify-center italic text-xs border transition-colors cursor-pointer ${
              isItalic ? 'bg-indigo-100 border-indigo-500 text-indigo-800' : 'bg-white border-slate-400 text-slate-700 hover:bg-slate-100'
            }`}
            title="Курсив"
          >
            <Italic className="w-3 h-3" />
          </button>

          <div className="h-4 w-[1px] bg-slate-300 mx-0.5" />

          {/* Выравнивание */}
          <button
            type="button"
            onClick={() => setAlign('left')}
            className={`w-6 h-6 rounded flex items-center justify-center border transition-colors cursor-pointer ${
              align === 'left' ? 'bg-indigo-100 border-indigo-500 text-indigo-800' : 'bg-white border-slate-400 text-slate-700 hover:bg-slate-100'
            }`}
            title="По левому краю"
          >
            <AlignLeft className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={() => setAlign('center')}
            className={`w-6 h-6 rounded flex items-center justify-center border transition-colors cursor-pointer ${
              align === 'center' ? 'bg-indigo-100 border-indigo-500 text-indigo-800' : 'bg-white border-slate-400 text-slate-700 hover:bg-slate-100'
            }`}
            title="По центру"
          >
            <AlignCenter className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={() => setAlign('right')}
            className={`w-6 h-6 rounded flex items-center justify-center border transition-colors cursor-pointer ${
              align === 'right' ? 'bg-indigo-100 border-indigo-500 text-indigo-800' : 'bg-white border-slate-400 text-slate-700 hover:bg-slate-100'
            }`}
            title="По правому краю"
          >
            <AlignRight className="w-3 h-3" />
          </button>
        </div>

        {/* Многострочное поле редактирования текста (Скриншот 9) */}
        <div className="p-2 bg-[#2d3238] border-b border-slate-400">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            style={{
              fontFamily,
              fontWeight: isBold ? 'bold' : 'normal',
              fontStyle: isItalic ? 'italic' : 'normal',
              textAlign: align,
              color,
              textShadow: hasOutline ? `1px 1px 1px ${outlineColor}, -1px -1px 1px ${outlineColor}` : 'none'
            }}
            className="w-full bg-[#24282e] text-white border border-slate-600 rounded p-2 text-[11px] leading-relaxed outline-none resize-none font-sans"
            placeholder="Введите текст для бегущей строки или титров..."
          />
        </div>

        {/* Вкладки: Свойства / Цвет */}
        <div className="flex border-b border-slate-300 bg-[#e9ecef] px-2 pt-1 text-[11px] font-semibold gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('properties')}
            className={`px-2.5 py-1 rounded-t border-t border-l border-r cursor-pointer transition-colors ${
              activeTab === 'properties' ? 'bg-[#f0f2f5] border-slate-300 text-slate-900 border-b-transparent -mb-[1px]' : 'border-transparent text-slate-600 hover:text-black'
            }`}
          >
            Свойства
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('color')}
            className={`px-2.5 py-1 rounded-t border-t border-l border-r cursor-pointer transition-colors ${
              activeTab === 'color' ? 'bg-[#f0f2f5] border-slate-300 text-slate-900 border-b-transparent -mb-[1px]' : 'border-transparent text-slate-600 hover:text-black'
            }`}
          >
            Цвет
          </button>
        </div>

        {/* Содержимое вкладки */}
        <div className="p-3 bg-white border-b border-slate-300 min-h-[130px] flex flex-col justify-center">
          {activeTab === 'properties' && (
            <div className="space-y-2.5 text-[11px]">
              {/* Размер шрифта */}
              <div className="flex items-center justify-between">
                <span className="text-slate-700 w-32">Размер шрифта:</span>
                <input
                  type="range"
                  min={8}
                  max={36}
                  value={fontSize}
                  onChange={(e) => setFontSize(parseInt(e.target.value))}
                  className="flex-1 h-1 bg-slate-300 rounded cursor-pointer accent-indigo-600 mx-2"
                />
                <span className="font-mono text-slate-800 font-semibold w-8 text-right">{fontSize}</span>
              </div>

              {/* Скорость прокрутки */}
              <div className="flex items-center justify-between">
                <span className="text-slate-700 w-32">Скорость прокрутки:</span>
                <input
                  type="range"
                  min={1}
                  max={15}
                  value={scrollSpeed}
                  onChange={(e) => setScrollSpeed(parseInt(e.target.value))}
                  className="flex-1 h-1 bg-slate-300 rounded cursor-pointer accent-indigo-600 mx-2"
                />
                <span className="font-mono text-slate-800 font-semibold w-24 text-right">{scrollSpeed} строк в сек.</span>
              </div>

              {/* Отступы */}
              <div className="flex items-center justify-between">
                <span className="text-slate-700 w-32">Отступы:</span>
                <input
                  type="range"
                  min={0}
                  max={25}
                  value={margins}
                  onChange={(e) => setMargins(parseInt(e.target.value))}
                  className="flex-1 h-1 bg-slate-300 rounded cursor-pointer accent-indigo-600 mx-2"
                />
                <span className="font-mono text-slate-800 font-semibold w-8 text-right">{margins}%</span>
              </div>

              {/* Чекбокс Окантовка текста */}
              <div className="pt-1 border-t border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer select-none text-slate-800">
                  <input
                    type="checkbox"
                    checked={hasOutline}
                    onChange={(e) => setHasOutline(e.target.checked)}
                    className="accent-indigo-600 cursor-pointer"
                  />
                  <span>Окантовка текста</span>
                </label>
              </div>
            </div>
          )}

          {activeTab === 'color' && (
            <div className="space-y-3 p-1">
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-slate-700 font-medium w-28">Цвет текста:</span>
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-10 h-7 rounded border border-slate-300 cursor-pointer"
                />
                <span className="font-mono text-xs font-semibold text-slate-600">{color}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-slate-700 font-medium w-28">Цвет окантовки:</span>
                <input
                  type="color"
                  value={outlineColor}
                  onChange={(e) => setOutlineColor(e.target.value)}
                  className="w-10 h-7 rounded border border-slate-300 cursor-pointer"
                />
                <span className="font-mono text-xs font-semibold text-slate-600">{outlineColor}</span>
              </div>
            </div>
          )}
        </div>

        {/* Нижний ползунок предпросмотра со стрелочкой Play (Скриншот 9) */}
        <div className="p-2 bg-[#f8f9fa] border-b border-slate-300 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPreviewPlaying(prev => !prev)}
            className="w-6 h-6 rounded flex items-center justify-center text-emerald-600 hover:text-emerald-700 border border-slate-300 bg-white cursor-pointer shadow-xs"
            title="Воспроизвести образец"
          >
            {isPreviewPlaying ? <Pause className="w-3 h-3 fill-emerald-600" /> : <Play className="w-3 h-3 fill-emerald-600 translate-x-0.5" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={previewProgress}
            onChange={(e) => {
              setIsPreviewPlaying(false);
              setPreviewProgress(parseFloat(e.target.value));
            }}
            className="flex-1 h-1.5 bg-slate-300 rounded cursor-pointer accent-emerald-600"
          />
        </div>

        {/* ТРЕБОВАНИЕ: Внизу две маленьких кнопки Отмена и Ok */}
        <div className="flex items-center justify-end gap-2 px-3 py-2 bg-[#e4e8ee]">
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
            className="px-4 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[11px] font-semibold shadow-xs cursor-pointer transition-colors"
          >
            Ok
          </button>
        </div>

      </div>
    </div>
  );
};
