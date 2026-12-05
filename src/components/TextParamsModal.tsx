import React, { useState, useEffect, useRef } from 'react';
import { TextClipConfig } from '../types';
import { X, Bold, Italic, AlignLeft, AlignCenter, AlignRight, Type, Plus } from 'lucide-react';

interface TextParamsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (config: TextClipConfig) => void;
  initialConfig?: Partial<TextClipConfig>;
  onLiveUpdate?: (config: TextClipConfig) => void;
}

// 16 Предустановленных стилей цвета текста из скриншота 5 и 10
const PRESET_STYLES = [
  { name: 'Белый с окантовкой', color: '#ffffff', outline: '#000000', multi: false },
  { name: 'Оранжевый', color: '#ff7700', outline: '#331100', multi: false },
  { name: 'Темно-красный', color: '#880011', outline: '#000000', multi: false },
  { name: 'Ярко-красный', color: '#ff2233', outline: '#440000', multi: false },
  { name: 'Желтый', color: '#ffee00', outline: '#443300', multi: false },
  { name: 'Зеленый', color: '#11aa33', outline: '#003311', multi: false },
  { name: 'Голубой', color: '#00aaff', outline: '#002244', multi: false },
  { name: 'Синий', color: '#2255ff', outline: '#001144', multi: false },
  { name: 'Фиолетовый', color: '#aa33bb', outline: '#220033', multi: false },
  { name: 'Коричневый', color: '#885533', outline: '#221100', multi: false },
  { name: 'Розовый', color: '#ff88aa', outline: '#441122', multi: false },
  { name: 'Серый', color: '#aaaaaa', outline: '#333333', multi: false },
  { name: 'Золотой', color: '#e6b800', outline: '#443300', multi: false },
  { name: 'Светло-серый', color: '#d0d0d0', outline: '#555555', multi: false },
  { name: 'Салатовый', color: '#aacc00', outline: '#334400', multi: false },
  { name: 'Черный', color: '#111111', outline: '#ffffff', multi: false },
  { name: 'Разноцветный (Enter text)', color: '#ffffff', outline: '#000000', multi: true }
];

const FONTS = [
  'Segoe UI',
  'Arial',
  'Times New Roman',
  'Impact',
  'Verdana',
  'Trebuchet MS',
  'Georgia',
  'Comic Sans MS',
  'Courier New',
  'Roboto'
];

export const TextParamsModal: React.FC<TextParamsModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialConfig,
  onLiveUpdate
}) => {
  const [text, setText] = useState('Enter text\nhere');
  const [fontFamily, setFontFamily] = useState('Segoe UI');
  const [fontSize, setFontSize] = useState(36);
  const [isBold, setIsBold] = useState(true);
  const [isItalic, setIsItalic] = useState(false);
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('center');
  const [color, setColor] = useState('#ffffff');
  const [outlineColor, setOutlineColor] = useState('#000000');
  const [backgroundColor, setBackgroundColor] = useState<string>('transparent');
  const [isMultiColor, setIsMultiColor] = useState(true);

  // Таб палитры: 'presets' | 'custom' | 'bg'
  const [colorTab, setColorTab] = useState<'presets' | 'custom' | 'bg'>('presets');

  // Анимации появления и исчезания (Скриншот 5 и 10)
  const [appearanceAnimation, setAppearanceAnimation] = useState<'fade' | 'none' | 'slide-left' | 'slide-right'>('fade');
  const [appearanceDurationSec, setAppearanceDurationSec] = useState(1.0);
  const [disappearanceAnimation, setDisappearanceAnimation] = useState<'fade' | 'none'>('fade');
  const [disappearanceDurationSec, setDisappearanceDurationSec] = useState(1.0);

  // ТРЕБОВАНИЕ: Окно «Параметры текста» должно двигаться по экрану зажатием левой кнопкой мышки и не перекрывать экран плеера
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
      const maxX = Math.max(10, window.innerWidth - 420);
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
      if (initialConfig.isMultiColor !== undefined) setIsMultiColor(initialConfig.isMultiColor);
      if (initialConfig.appearanceDurationSec !== undefined) setAppearanceDurationSec(initialConfig.appearanceDurationSec);
      if (initialConfig.disappearanceDurationSec !== undefined) setDisappearanceDurationSec(initialConfig.disappearanceDurationSec);
    }
  }, [initialConfig, isOpen]);

  // ТРЕБОВАНИЕ: При написании текста в Окно «Параметры текста» дополнительно отображать текст на экране плеера
  useEffect(() => {
    if (!isOpen) return;
    onLiveUpdate?.({
      mode: 'static',
      text: text,
      fontFamily,
      fontSize,
      color,
      outlineColor,
      backgroundColor: backgroundColor === 'transparent' ? undefined : backgroundColor,
      isBold,
      isItalic,
      align,
      isMultiColor,
      xPercent: initialConfig?.xPercent ?? 50,
      yPercent: initialConfig?.yPercent ?? 50,
      widthPercent: initialConfig?.widthPercent ?? 50,
      heightPercent: initialConfig?.heightPercent ?? 30,
      appearanceAnimation,
      appearanceDurationSec,
      disappearanceAnimation,
      disappearanceDurationSec,
      hasOutline: true
    });
  }, [
    isOpen, text, fontFamily, fontSize, color, outlineColor, backgroundColor,
    isBold, isItalic, align, isMultiColor, appearanceAnimation,
    appearanceDurationSec, disappearanceAnimation, disappearanceDurationSec,
    initialConfig, onLiveUpdate
  ]);

  if (!isOpen) return null;

  const handleApply = () => {
    onSave({
      mode: 'static',
      text: text.trim() ? text : 'Enter text\nhere',
      fontFamily,
      fontSize,
      color,
      outlineColor,
      backgroundColor: backgroundColor === 'transparent' ? undefined : backgroundColor,
      isBold,
      isItalic,
      align,
      isMultiColor,
      xPercent: initialConfig?.xPercent ?? 50,
      yPercent: initialConfig?.yPercent ?? 50,
      widthPercent: initialConfig?.widthPercent ?? 50,
      heightPercent: initialConfig?.heightPercent ?? 30,
      appearanceAnimation,
      appearanceDurationSec,
      disappearanceAnimation,
      disappearanceDurationSec,
      hasOutline: true
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 pointer-events-none select-none">
      <div 
        style={{
          transform: `translate3d(${position.x}px, ${position.y}px, 0)`
        }}
        className="pointer-events-auto absolute top-0 left-0 bg-[#f0f2f5] text-slate-800 border-2 border-slate-400 w-full max-w-[410px] rounded-lg shadow-[0_12px_36px_rgba(0,0,0,0.55)] overflow-hidden flex flex-col font-sans text-xs animate-in fade-in duration-150"
      >
        
        {/* ТРЕБОВАНИЕ: Заголовок окна «Параметры текста» с возможностью перетаскивания окна по экрану */}
        <div 
          onMouseDown={handleHeaderMouseDown}
          className="flex items-center justify-between px-3 py-1.5 bg-[#e4e8ee] border-b border-slate-300 cursor-move"
          title="Зажмите левую кнопку мыши для перемещения окна"
        >
          <div className="flex items-center gap-1.5 font-semibold text-slate-800 text-xs pointer-events-none">
            <Type className="w-3.5 h-3.5 text-indigo-600" />
            <span>Параметры текста</span>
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

        {/* Панель инструментов шрифта (верхняя строка из скриншота 5) */}
        <div className="flex items-center gap-1 p-2 bg-[#f8f9fa] border-b border-slate-300 flex-wrap">
          {/* Выбор шрифта */}
          <select
            value={fontFamily}
            onChange={(e) => setFontFamily(e.target.value)}
            className="h-6 bg-white border border-slate-400 rounded px-1.5 text-[11px] font-medium text-slate-800 cursor-pointer min-w-[110px]"
          >
            {FONTS.map(f => (
              <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>
            ))}
          </select>

          {/* Высота букв / размер шрифта */}
          <input
            type="number"
            min={9}
            max={96}
            value={fontSize}
            onChange={(e) => setFontSize(Math.max(9, parseInt(e.target.value) || 24))}
            className="w-12 h-6 bg-white border border-slate-400 rounded px-1 text-center font-mono text-[11px] text-slate-800"
            title="Высота букв / размер шрифта"
          />

          {/* Жирный (B) */}
          <button
            type="button"
            onClick={() => setIsBold(prev => !prev)}
            className={`w-6 h-6 rounded flex items-center justify-center font-bold text-xs border transition-colors cursor-pointer ${
              isBold ? 'bg-indigo-100 border-indigo-500 text-indigo-800' : 'bg-white border-slate-400 text-slate-700 hover:bg-slate-100'
            }`}
            title="Жирный шрифт"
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

          {/* Выравнивание по левому, центру, правому */}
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

          {/* Кнопка +Счётчик */}
          <button
            type="button"
            onClick={() => setText(prev => prev + ' 01:23')}
            className="flex items-center gap-0.5 px-1.5 h-6 bg-white hover:bg-slate-100 border border-slate-400 rounded text-[10px] text-slate-700 cursor-pointer ml-auto"
            title="Добавить счётчик / таймкод"
          >
            <Plus className="w-2.5 h-2.5" />
            <span>+Счётчик</span>
          </button>
        </div>

        {/* ТРЕБОВАНИЕ: Маленький экран для написания текста с возможностью удаления образца и ввода с клавиатуры */}
        <div className="p-2.5 bg-[#2d3238] border-b border-slate-400 flex flex-col items-center justify-center relative min-h-[90px]">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            placeholder="Введите текст надписи здесь..."
            style={{
              fontFamily,
              fontWeight: isBold ? 'bold' : 'normal',
              fontStyle: isItalic ? 'italic' : 'normal',
              textAlign: align,
              color: isMultiColor ? '#ffffff' : color,
              textShadow: '0 0 3px #000, 1px 1px 2px #000'
            }}
            className="w-full bg-transparent border border-dashed border-slate-500/70 hover:border-amber-400 focus:border-amber-400 rounded p-1.5 text-base outline-none resize-none transition-colors"
          />

          {isMultiColor && text.includes('Enter text') && (
            <div className="text-[10px] text-slate-400 mt-1 pointer-events-none">
              <span className="text-white">Enter </span>
              <span className="text-red-500">t</span>
              <span className="text-green-500">e</span>
              <span className="text-cyan-400">x</span>
              <span className="text-yellow-400">t</span>
              <span className="text-white"> here</span>
              <span className="text-slate-400 ml-1.5 font-normal">(разноцветный стиль)</span>
            </div>
          )}
        </div>

        {/* Вкладки выбора цвета: Возможные цвета / Свой цвет / Цвет фона */}
        <div className="flex border-b border-slate-300 bg-[#e9ecef] px-2 pt-1 text-[11px] font-semibold gap-1">
          <button
            type="button"
            onClick={() => setColorTab('presets')}
            className={`px-2.5 py-1 rounded-t border-t border-l border-r cursor-pointer transition-colors ${
              colorTab === 'presets' ? 'bg-[#f0f2f5] border-slate-300 text-slate-900 border-b-transparent -mb-[1px]' : 'border-transparent text-slate-600 hover:text-black'
            }`}
          >
            Возможные цвета
          </button>
          <button
            type="button"
            onClick={() => setColorTab('custom')}
            className={`px-2.5 py-1 rounded-t border-t border-l border-r cursor-pointer transition-colors ${
              colorTab === 'custom' ? 'bg-[#f0f2f5] border-slate-300 text-slate-900 border-b-transparent -mb-[1px]' : 'border-transparent text-slate-600 hover:text-black'
            }`}
          >
            Свой цвет
          </button>
          <button
            type="button"
            onClick={() => setColorTab('bg')}
            className={`px-2.5 py-1 rounded-t border-t border-l border-r cursor-pointer transition-colors ${
              colorTab === 'bg' ? 'bg-[#f0f2f5] border-slate-300 text-slate-900 border-b-transparent -mb-[1px]' : 'border-transparent text-slate-600 hover:text-black'
            }`}
          >
            Цвет фона
          </button>
        </div>

        {/* Содержимое вкладок цвета */}
        <div className="p-2.5 bg-white border-b border-slate-300 min-h-[110px]">
          {colorTab === 'presets' && (
            <div className="grid grid-cols-5 gap-1.5 max-h-[115px] overflow-y-auto p-1 bg-slate-50 border border-slate-200 rounded">
              {PRESET_STYLES.map((st, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setColor(st.color);
                    setOutlineColor(st.outline);
                    setIsMultiColor(st.multi);
                  }}
                  className={`h-7 px-1 rounded flex items-center justify-center text-[11px] font-bold border transition-all cursor-pointer shadow-xs ${
                    color === st.color && isMultiColor === st.multi ? 'ring-2 ring-indigo-500 border-indigo-600' : 'border-slate-300 hover:border-slate-400 bg-white'
                  }`}
                  style={{
                    color: st.multi ? '#ff4444' : st.color,
                    textShadow: `1px 1px 1px ${st.outline}, -1px -1px 1px ${st.outline}`
                  }}
                  title={st.name}
                >
                  Text
                </button>
              ))}
            </div>
          )}

          {colorTab === 'custom' && (
            <div className="flex flex-col gap-2 p-1">
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-slate-700 font-medium">Основной цвет текста:</span>
                <input
                  type="color"
                  value={color}
                  onChange={(e) => {
                    setColor(e.target.value);
                    setIsMultiColor(false);
                  }}
                  className="w-10 h-7 rounded border border-slate-300 cursor-pointer"
                />
                <span className="font-mono text-xs font-semibold text-slate-600">{color}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-slate-700 font-medium">Цвет окантовки текста:</span>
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

          {colorTab === 'bg' && (
            <div className="flex flex-col gap-2 p-1">
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-slate-700 font-medium">Заливка фона текста:</span>
                <input
                  type="color"
                  value={backgroundColor === 'transparent' ? '#000000' : backgroundColor}
                  onChange={(e) => setBackgroundColor(e.target.value)}
                  className="w-10 h-7 rounded border border-slate-300 cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => setBackgroundColor('transparent')}
                  className={`px-2 py-1 rounded text-[10px] border cursor-pointer ${
                    backgroundColor === 'transparent' ? 'bg-indigo-100 border-indigo-500 font-bold text-indigo-800' : 'bg-white border-slate-300'
                  }`}
                >
                  Прозрачный фон
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Анимации появления и исчезания (Скриншот 5 и 10) */}
        <div className="p-2.5 bg-[#f8f9fa] border-b border-slate-300 grid grid-cols-2 gap-3 text-[11px]">
          {/* Анимация появления */}
          <div className="flex flex-col gap-1">
            <span className="text-slate-700 font-medium">Анимация появления:</span>
            <select
              value={appearanceAnimation}
              onChange={(e) => setAppearanceAnimation(e.target.value as any)}
              className="h-6 bg-white border border-slate-400 rounded px-1 text-[11px] cursor-pointer"
            >
              <option value="fade">Плавный переход</option>
              <option value="slide-left">Сдвиг слева</option>
              <option value="slide-right">Сдвиг справа</option>
              <option value="none">Нет</option>
            </select>
            <div className="flex items-center gap-1.5 mt-0.5">
              <input
                type="range"
                min={0.1}
                max={3.0}
                step={0.1}
                value={appearanceDurationSec}
                onChange={(e) => setAppearanceDurationSec(parseFloat(e.target.value))}
                className="flex-1 h-1 bg-slate-300 rounded cursor-pointer accent-indigo-600"
              />
              <span className="font-mono text-[10px] text-slate-600 w-8">{appearanceDurationSec.toFixed(1)}s</span>
            </div>
          </div>

          {/* Анимация исчезания */}
          <div className="flex flex-col gap-1">
            <span className="text-slate-700 font-medium">Анимация исчезания:</span>
            <select
              value={disappearanceAnimation}
              onChange={(e) => setDisappearanceAnimation(e.target.value as any)}
              className="h-6 bg-white border border-slate-400 rounded px-1 text-[11px] cursor-pointer"
            >
              <option value="fade">Плавный переход</option>
              <option value="none">Нет</option>
            </select>
            <div className="flex items-center gap-1.5 mt-0.5">
              <input
                type="range"
                min={0.1}
                max={3.0}
                step={0.1}
                value={disappearanceDurationSec}
                onChange={(e) => setDisappearanceDurationSec(parseFloat(e.target.value))}
                className="flex-1 h-1 bg-slate-300 rounded cursor-pointer accent-indigo-600"
              />
              <span className="font-mono text-[10px] text-slate-600 w-8">{disappearanceDurationSec.toFixed(1)}s</span>
            </div>
          </div>
        </div>

        {/* ТРЕБОВАНИЕ: Внизу две маленьких кнопки Отмена и ОК */}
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
            ОК
          </button>
        </div>

      </div>
    </div>
  );
};
