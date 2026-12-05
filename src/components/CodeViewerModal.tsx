import React, { useState } from 'react';
import { CSHARP_FILES } from '../csharpCode';
import { X, Copy, Check, Download, FileCode, FolderTree, Cpu, Info } from 'lucide-react';
import JSZip from 'jszip';

interface CodeViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CodeViewerModal: React.FC<CodeViewerModalProps> = ({ isOpen, onClose }) => {
  const [activeFileKey, setActiveFileKey] = useState<keyof typeof CSHARP_FILES>('form1Cs');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  if (!isOpen) return null;

  const fileList = [
    { key: 'form1Cs', name: 'Form1.cs', desc: 'Главная логика формы, таймлайн, склейка фото под аудио, оверлеи' },
    { key: 'form1DesignerCs', name: 'Form1.Designer.cs', desc: 'Разметка WinForms компонентов: TabControl, ListView, Player, Timeline' },
    { key: 'mediaEngineCs', name: 'MediaEngine.cs', desc: 'Движок экспорта через Windows.Media.Editing (без ffmpeg, < 3MB .exe)' },
    { key: 'modelsCs', name: 'Models.cs', desc: 'Модели MediaItem, TimelineClip, MediaType' },
    { key: 'programCs', name: 'Program.cs', desc: 'Точка входа WinForms приложения' },
    { key: 'csproj', name: 'BolideMovieCreatorMini.csproj', desc: 'Конфигурация проекта с net8.0-windows10.0.19041.0' },
    { key: 'solutionSln', name: 'BolideMovieCreatorMini.sln', desc: 'Файл решения Visual Studio 2022' },
    { key: 'readmeMd', name: 'README.md', desc: 'Инструкция по сборке и запуску' },
  ] as const;

  const currentFileContent = CSHARP_FILES[activeFileKey];

  const handleCopy = () => {
    navigator.clipboard.writeText(currentFileContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const zip = new JSZip();
      const rootFolder = zip.folder('BolideMovieCreatorMini') || zip;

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
      a.download = 'BolideMovieCreator_CSharp_WinForms.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Ошибка создания архива:', err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 select-none">
      <div className="bg-[#1e222b] border border-slate-700 w-full max-w-5xl h-[85vh] rounded-xl shadow-2xl flex flex-col overflow-hidden text-slate-200">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#16181f] border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-indigo-500/20 text-indigo-400 rounded-lg">
              <FileCode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                Исходный код C# (.NET 8 WinForms)
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-mono">
                  Windows.Media.Editing
                </span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Полная архитектура проекта Bolide Movie Creator с минимальным размером .exe
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadZip}
              disabled={downloading}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{downloading ? 'Упаковка...' : 'Скачать .ZIP проект'}</span>
            </button>

            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-md text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Скопировано!' : 'Копировать файл'}</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 hover:bg-slate-800 rounded-md text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 flex min-h-0">
          {/* File Explorer Tree on Left */}
          <div className="w-64 bg-[#14161c] border-r border-slate-800 flex flex-col p-2 text-xs">
            <div className="flex items-center gap-1.5 px-2 py-1 text-slate-400 text-[11px] uppercase tracking-wider font-semibold">
              <FolderTree className="w-3.5 h-3.5 text-slate-500" />
              <span>Файлы проекта</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-0.5 mt-1">
              {fileList.map((file) => {
                const isActive = activeFileKey === file.key;
                return (
                  <button
                    key={file.key}
                    onClick={() => setActiveFileKey(file.key as keyof typeof CSHARP_FILES)}
                    className={`w-full text-left px-2.5 py-2 rounded-md transition-all flex flex-col gap-0.5 cursor-pointer ${
                      isActive
                        ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/50'
                        : 'text-slate-300 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-medium">
                      <FileCode className={`w-3.5 h-3.5 ${isActive ? 'text-indigo-400' : 'text-slate-500'}`} />
                      <span className="font-mono text-[11px]">{file.name}</span>
                    </div>
                    <span className="text-[10px] text-slate-500 line-clamp-1">{file.desc}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-2 bg-slate-900/60 rounded-md border border-slate-800 mt-2 text-[11px] text-slate-400">
              <div className="flex items-center gap-1 text-amber-400 font-semibold mb-1">
                <Cpu className="w-3.5 h-3.5" />
                <span>Zero-Dependency</span>
              </div>
              Не требует тяжелого ffmpeg.exe (80MB). Использует стандартный WinRT кодек Windows 10/11.
            </div>
          </div>

          {/* Code Viewer Panel on Right */}
          <div className="flex-1 flex flex-col bg-[#0f1117] overflow-hidden">
            {/* Tab header */}
            <div className="flex items-center justify-between px-4 py-1.5 bg-[#14161c] border-b border-slate-800 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-slate-300">
                  {fileList.find(f => f.key === activeFileKey)?.name}
                </span>
                <span className="text-slate-500 text-[11px]">
                  ({currentFileContent.split('\n').length} строк)
                </span>
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                C# .NET 8 / UTF-8
              </div>
            </div>

            {/* Code lines */}
            <div className="flex-1 overflow-auto p-4 font-mono text-[12px] leading-relaxed text-slate-300 select-text">
              <pre className="whitespace-pre">
                {currentFileContent}
              </pre>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-2.5 bg-[#14161c] border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-indigo-400" />
            <span>Для сборки откройте .sln в Visual Studio 2022 или выполните <code>dotnet build</code></span>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-white rounded text-xs cursor-pointer"
          >
            Закрыть
          </button>
        </div>

      </div>
    </div>
  );
};
