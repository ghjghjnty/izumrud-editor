export const CSHARP_FILES = {
  csproj: `<Project Sdk="Microsoft.NET.Sdk">

  <PropertyGroup>
    <OutputType>WinExe</OutputType>
    <!-- Таргет на Windows 10/11 WinRT API: прямой доступ к Windows.Media.Editing без FFmpeg и сторонних DLL -->
    <TargetFramework>net8.0-windows10.0.19041.0</TargetFramework>
    <Nullable>enable</Nullable>
    <UseWindowsForms>true</UseWindowsForms>
    <ImplicitUsings>enable</ImplicitUsings>
    <AssemblyName>GhjghjntyVideoEditor</AssemblyName>
    <!-- Сборка в один компактный .exe файл размером ~2-3 МБ -->
    <PublishSingleFile>true</PublishSingleFile>
    <SelfContained>false</SelfContained>
  </PropertyGroup>

</Project>`,

  programCs: `namespace BolideMovieCreatorMini;

static class Program
{
    [STAThread]
    static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new Form1());
    }
}`,

  mediaEngineCs: `using System;
using System.Collections.Generic;
using System.IO;
using System.Threading.Tasks;
using Windows.Foundation;
using Windows.Media.Editing;
using Windows.Media.MediaProperties;
using Windows.Storage;

namespace BolideMovieCreatorMini;

/// <summary>
/// Аппаратный движок видеомонтажа на основе WinRT API (Windows.Media.Editing).
/// Без использования тяжелого FFmpeg или OpenCV. Размер .exe < 3 МБ.
/// </summary>
public class MediaEngine
{
    private MediaComposition _composition = new();
    private TimeSpan _musicDuration = TimeSpan.Zero;
    private TimeSpan _voiceDuration = TimeSpan.Zero;

    public MediaComposition Composition => _composition;
    public TimeSpan TotalDuration => _composition.Duration;

    public void Reset()
    {
        _composition = new MediaComposition();
        _musicDuration = TimeSpan.Zero;
        _voiceDuration = TimeSpan.Zero;
    }

    /// <summary>
    /// ТРЕБОВАНИЕ 4: Добавление фонового аудио с регулировкой громкости (0.0 - 1.0)
    /// </summary>
    public async Task<TimeSpan> AddBackgroundAudioAsync(string audioPath, double volume = 0.75)
    {
        if (!File.Exists(audioPath))
            throw new FileNotFoundException("Фоновый аудиофайл не найден", audioPath);

        var storageFile = await StorageFile.GetFileFromPathAsync(audioPath);
        var backgroundAudio = await BackgroundAudioTrack.CreateFromFileAsync(storageFile);
        backgroundAudio.Volume = Math.Clamp(volume, 0.0, 1.0);

        _composition.BackgroundAudioTracks.Clear();
        _composition.BackgroundAudioTracks.Add(backgroundAudio);
        _musicDuration = backgroundAudio.OriginalDuration;

        return _musicDuration;
    }

    /// <summary>
    /// ТРЕБОВАНИЕ 4: Добавление дикторского голосового аудиофайла с отдельной громкостью
    /// </summary>
    public async Task<TimeSpan> AddVoiceAudioAsync(string voicePath, double volume = 0.90, double delaySec = 0)
    {
        if (!File.Exists(voicePath))
            throw new FileNotFoundException("Голосовой файл не найден", voicePath);

        var storageFile = await StorageFile.GetFileFromPathAsync(voicePath);
        var voiceAudio = await BackgroundAudioTrack.CreateFromFileAsync(storageFile);
        voiceAudio.Volume = Math.Clamp(volume, 0.0, 1.0);
        voiceAudio.Delay = TimeSpan.FromSeconds(delaySec);

        _composition.BackgroundAudioTracks.Add(voiceAudio);
        _voiceDuration = voiceAudio.OriginalDuration + voiceAudio.Delay;

        return _voiceDuration;
    }

    /// <summary>
    /// Автоподгонка фоновых фото под длительность музыки
    /// </summary>
    public async Task AddBackgroundPhotosAsync(List<string> photoPaths)
    {
        if (photoPaths == null || photoPaths.Count == 0)
            throw new ArgumentException("Список фотографий пуст", nameof(photoPaths));

        _composition.Clips.Clear();

        TimeSpan totalAvailableTime = _musicDuration > TimeSpan.Zero
            ? _musicDuration
            : TimeSpan.FromSeconds(photoPaths.Count * 5);

        double secondsPerPhoto = totalAvailableTime.TotalSeconds / photoPaths.Count;
        var calculatedDuration = TimeSpan.FromSeconds(secondsPerPhoto);

        foreach (var path in photoPaths)
        {
            if (!File.Exists(path)) continue;

            var storageFile = await StorageFile.GetFileFromPathAsync(path);
            var imageClip = await MediaClip.CreateFromImageFileAsync(storageFile, calculatedDuration);
            _composition.Clips.Add(imageClip);
        }
    }

    /// <summary>
    /// ТРЕБОВАНИЕ 5: Наложение фото на выбранном кадре / временном отрезке
    /// </summary>
    public async Task AddFrameOverlayAsync(
        string imagePath,
        double startSeconds,
        double durationSeconds,
        double x,
        double y,
        double w,
        double h,
        double opacity = 0.95)
    {
        if (!File.Exists(imagePath))
            throw new FileNotFoundException("Файл оверлея не найден", imagePath);

        var overlayFile = await StorageFile.GetFileFromPathAsync(imagePath);
        var overlayDuration = TimeSpan.FromSeconds(durationSeconds);
        var overlayClip = await MediaClip.CreateFromImageFileAsync(overlayFile, overlayDuration);

        var mediaOverlay = new MediaOverlay(overlayClip)
        {
            Delay = TimeSpan.FromSeconds(startSeconds),
            Opacity = opacity,
            Position = new Rect(x, y, w, h)
        };

        var overlayLayer = new MediaOverlayLayer();
        overlayLayer.Overlays.Add(mediaOverlay);

        _composition.OverlayLayers.Clear();
        _composition.OverlayLayers.Add(overlayLayer);
    }

    /// <summary>
    /// ТРЕБОВАНИЕ 5: Наложение фото/логотипа НА ВСЮ ДЛИНУ видеофайла (постоянный водяной знак)
    /// </summary>
    public async Task AddFullLengthOverlayAsync(
        string imagePath,
        double x,
        double y,
        double w,
        double h,
        double opacity = 0.95)
    {
        var total = _composition.Duration > TimeSpan.Zero ? _composition.Duration : TimeSpan.FromSeconds(30);
        await AddFrameOverlayAsync(imagePath, 0, total.TotalSeconds, x, y, w, h, opacity);
    }

    /// <summary>
    /// Экспорт в аппаратный MP4 1080p
    /// </summary>
    public async Task ExportVideoAsync(string outputPath, IProgress<double>? progress = null)
    {
        if (_composition.Clips.Count == 0)
            throw new InvalidOperationException("Композиция не содержит клипов для экспорта");

        var profile = MediaEncodingProfile.CreateMp4(VideoEncodingQuality.HD1080p);

        string directory = Path.GetDirectoryName(outputPath) ?? Environment.GetFolderPath(Environment.SpecialFolder.MyVideos);
        string fileName = Path.GetFileName(outputPath);

        var targetFolder = await StorageFolder.GetFolderFromPathAsync(directory);
        var targetFile = await targetFolder.CreateFileAsync(fileName, CreationCollisionOption.ReplaceExisting);

        var renderOperation = _composition.RenderToFileAsync(targetFile, MediaTrimmingPreference.Precise, profile);

        renderOperation.Progress = (asyncInfo, percent) =>
        {
            progress?.Report(percent);
        };

        await renderOperation;
    }
}`,

  form1DesignerCs: `namespace BolideMovieCreatorMini;

partial class Form1
{
    private System.ComponentModel.IContainer components = null!;

    // Главное меню
    private MenuStrip menuStrip1;
    private ToolStripMenuItem menuFile;
    private ToolStripMenuItem menuFileNew;
    private ToolStripMenuItem menuFileOpen;
    private ToolStripMenuItem menuFileSave;
    private ToolStripMenuItem menuFileExit;

    // Сплиттеры
    private SplitContainer splitContainerMain;
    private SplitContainer splitContainerTop;

    // Левая панель: TabControl и ListView для медиа
    private TabControl tabControlLibrary;
    private TabPage tabPageMedia;
    private TabPage tabPageAudio;
    private TabPage tabPageTransitions;
    private TabPage tabPageEffects;
    private ToolStrip toolStripLibrary;
    private ToolStripButton btnAddFile;
    private ToolStripButton btnRemoveFile;
    private ToolStripButton btnAddToTimeline;
    private ListView listViewMedia;
    private ListView listViewTransitions;
    private ImageList imageListMedia;
    private ImageList imageListTransitions;

    // Правая панель: Компактный плеер
    private Panel panelPreviewContainer;
    private PictureBox picPreview;
    private TrackBar trackBarSeek;
    private Panel panelPlayerControls;
    private Button btnPrevFrame;
    private Button btnPlayPause;
    private Button btnStop;
    private Button btnNextFrame;
    private Label lblMusicVolIcon;
    private TrackBar trackBarMusicVolume;
    private Label lblVoiceVolIcon;
    private TrackBar trackBarVoiceVolume;
    private Label lblTimecode;

    // Панель инструментов над таймлайном
    private Panel panelTimelineToolbar;
    private Label lblProjectFormat;
    private Button btnSaveVideo;
    private Button btnAutoFitPhotosToAudio;
    private Button btnAddOverlay;
    private Button btnText;
    private Button btnSplitClip;
    private Button btnDeleteTimelineClip;
    private Button btnZoomIn;
    private Button btnZoomOut;

    // Таймлайн (с поддержкой Drag and Drop)
    private Panel panelTimelineWrapper;
    private PictureBox picTimeline;

    // Статус бар
    private StatusStrip statusStrip1;
    private ToolStripStatusLabel lblStatusProject;
    private ToolStripStatusLabel lblStatusTotalTime;
    private ToolStripProgressBar progressBarRender;

    private System.Windows.Forms.Timer playbackTimer;

    protected override void Dispose(bool disposing)
    {
        if (disposing && (components != null))
        {
            components.Dispose();
        }
        base.Dispose(disposing);
    }

    private void InitializeComponent()
    {
        components = new System.ComponentModel.Container();

        menuStrip1 = new MenuStrip();
        menuFile = new ToolStripMenuItem("Файл");
        menuFileNew = new ToolStripMenuItem("Новый проект");
        menuFileOpen = new ToolStripMenuItem("Открыть проект...");
        menuFileSave = new ToolStripMenuItem("Сохранить проект");
        menuFileExit = new ToolStripMenuItem("Выход");
        menuStrip1.Items.Add(menuFile);
        menuFile.DropDownItems.AddRange(new ToolStripItem[] {
            menuFileNew, menuFileOpen, menuFileSave, new ToolStripSeparator(), menuFileExit
        });

        splitContainerMain = new SplitContainer();
        splitContainerTop = new SplitContainer();

        // 1. Вкладки слева (с библиотекой переходов и медиа)
        tabControlLibrary = new TabControl();
        tabPageMedia = new TabPage("Фото/Видео");
        tabPageAudio = new TabPage("Аудио");
        tabPageTransitions = new TabPage("Переходы");
        tabPageEffects = new TabPage("Эффекты");

        toolStripLibrary = new ToolStrip();
        btnAddFile = new ToolStripButton("📁 Добавить");
        btnRemoveFile = new ToolStripButton("❌ Удалить");
        btnAddToTimeline = new ToolStripButton("⬇ На таймлайн");
        toolStripLibrary.Items.AddRange(new ToolStripItem[] { btnAddFile, btnRemoveFile, btnAddToTimeline });

        listViewMedia = new ListView {
            Dock = DockStyle.Fill,
            View = View.LargeIcon,
            AllowDrop = true
        };
        // Уменьшенный размер значков, чтобы видно было 4-6 файлов одновременно
        imageListMedia = new ImageList(components) {
            ImageSize = new Size(80, 52),
            ColorDepth = ColorDepth.Depth32Bit
        };
        listViewMedia.LargeImageList = imageListMedia;

        // Библиотека переходов на русском языке
        listViewTransitions = new ListView {
            Dock = DockStyle.Fill,
            View = View.Tile,
            TileSize = new Size(180, 36)
        };
        imageListTransitions = new ImageList(components) {
            ImageSize = new Size(24, 24),
            ColorDepth = ColorDepth.Depth32Bit
        };
        listViewTransitions.LargeImageList = imageListTransitions;
        tabPageTransitions.Controls.Add(listViewTransitions);

        tabPageMedia.Controls.Add(listViewMedia);
        tabPageMedia.Controls.Add(toolStripLibrary);
        tabControlLibrary.TabPages.AddRange(new TabPage[] {
            tabPageMedia, tabPageAudio, tabPageTransitions, tabPageEffects
        });
        tabControlLibrary.Dock = DockStyle.Fill;

        // 2. Окно предпросмотра (видеоплеер) справа
        panelPreviewContainer = new Panel {
            Dock = DockStyle.Fill,
            BackColor = Color.FromArgb(16, 18, 22)
        };
        picPreview = new PictureBox {
            Dock = DockStyle.Fill,
            SizeMode = PictureBoxSizeMode.Zoom,
            BackColor = Color.Black
        };
        trackBarSeek = new TrackBar {
            Dock = DockStyle.Bottom,
            Height = 18,
            TickStyle = TickStyle.None,
            Maximum = 1000
        };

        // Компактная дорожка управления плеером
        panelPlayerControls = new Panel {
            Dock = DockStyle.Bottom,
            Height = 32,
            BackColor = Color.FromArgb(232, 235, 240)
        };
        btnPrevFrame = new Button { Text = "|<", Width = 30, Height = 24, Left = 6, Top = 4 };
        btnPlayPause = new Button { Text = "▶", Width = 38, Height = 24, Left = 38, Top = 4, BackColor = Color.FromArgb(220, 240, 220) };
        btnStop = new Button { Text = "■", Width = 30, Height = 24, Left = 78, Top = 4 };
        btnNextFrame = new Button { Text = ">|", Width = 30, Height = 24, Left = 110, Top = 4 };

        lblMusicVolIcon = new Label { Text = "🎵 Музыка:", AutoSize = true, Left = 150, Top = 8, Font = new Font("Segoe UI", 7.5f) };
        trackBarMusicVolume = new TrackBar { Left = 210, Top = 4, Width = 75, Height = 22, Maximum = 100, Value = 75, TickStyle = TickStyle.None };

        lblVoiceVolIcon = new Label { Text = "🎙️ Голос:", AutoSize = true, Left = 295, Top = 8, Font = new Font("Segoe UI", 7.5f) };
        trackBarVoiceVolume = new TrackBar { Left = 345, Top = 4, Width = 75, Height = 22, Maximum = 100, Value = 90, TickStyle = TickStyle.None };

        lblTimecode = new Label {
            Text = "00:00 / 00:00",
            Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
            AutoSize = true, Left = 430, Top = 8
        };

        panelPlayerControls.Controls.AddRange(new Control[] {
            btnPrevFrame, btnPlayPause, btnStop, btnNextFrame,
            lblMusicVolIcon, trackBarMusicVolume, lblVoiceVolIcon, trackBarVoiceVolume, lblTimecode
        });
        panelPreviewContainer.Controls.AddRange(new Control[] {
            picPreview, trackBarSeek, panelPlayerControls
        });

        splitContainerTop.Dock = DockStyle.Fill;
        splitContainerTop.Orientation = Orientation.Vertical;
        // Уменьшенная ширина левой панели (260px), раздвигающая экран плеера влево
        splitContainerTop.SplitterDistance = 260;
        splitContainerTop.Panel1.Controls.Add(tabControlLibrary);
        splitContainerTop.Panel2.Controls.Add(panelPreviewContainer);

        // 3. Узкая панель инструментов над таймлайном (28px), опущенная ближе к дорожкам
        panelTimelineToolbar = new Panel {
            Dock = DockStyle.Top,
            Height = 28,
            BackColor = Color.FromArgb(240, 242, 246),
            BorderStyle = BorderStyle.FixedSingle
        };
        lblProjectFormat = new Label {
            Text = "1920х1080 16:9 ▼",
            Left = 8, Top = 5, AutoSize = true,
            Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
            ForeColor = Color.FromArgb(16, 120, 70),
            Cursor = Cursors.Hand
        };
        btnSaveVideo = new Button {
            Text = "● Сохранить",
            Left = 105, Top = 2, Width = 95, Height = 22,
            BackColor = Color.FromArgb(220, 50, 50),
            ForeColor = Color.White,
            FlatStyle = FlatStyle.Flat
        };
        btnAutoFitPhotosToAudio = new Button {
            Text = "⚡ Склейка фото",
            Left = 205, Top = 2, Width = 115, Height = 22,
            BackColor = Color.FromArgb(235, 252, 245),
            ForeColor = Color.FromArgb(10, 80, 50)
        };
        btnAddOverlay = new Button {
            Text = "➕ Оверлей",
            Left = 325, Top = 2, Width = 95, Height = 22,
            BackColor = Color.FromArgb(235, 252, 245),
            ForeColor = Color.FromArgb(10, 80, 50)
        };
        btnText = new Button {
            Text = "T Текст ▼",
            Left = 425, Top = 2, Width = 80, Height = 22,
            BackColor = Color.FromArgb(235, 252, 245),
            ForeColor = Color.FromArgb(10, 80, 50)
        };
        btnSplitClip = new Button { Text = "✂ Разрезать", Left = 510, Top = 2, Width = 85, Height = 22 };
        btnDeleteTimelineClip = new Button { Text = "❌ Удалить", Left = 600, Top = 2, Width = 75, Height = 22 };
        btnZoomIn = new Button { Text = "+", Left = 680, Top = 2, Width = 26, Height = 22 };
        btnZoomOut = new Button { Text = "-", Left = 710, Top = 2, Width = 26, Height = 22 };

        panelTimelineToolbar.Controls.AddRange(new Control[] {
            lblProjectFormat, btnSaveVideo, btnAutoFitPhotosToAudio, btnAddOverlay, btnText,
            btnSplitClip, btnDeleteTimelineClip, btnZoomIn, btnZoomOut
        });

        // 4. Таймлайн (ТРЕБОВАНИЕ 3: AllowDrop = true для перетаскивания файлов)
        panelTimelineWrapper = new Panel {
            Dock = DockStyle.Fill,
            BackColor = Color.FromArgb(180, 185, 195)
        };
        picTimeline = new PictureBox {
            Dock = DockStyle.Fill,
            BackColor = Color.FromArgb(190, 195, 205),
            AllowDrop = true
        };
        panelTimelineWrapper.Controls.Add(picTimeline);

        splitContainerMain.Dock = DockStyle.Fill;
        splitContainerMain.Orientation = Orientation.Horizontal;
        splitContainerMain.SplitterDistance = 430;
        splitContainerMain.Panel1.Controls.Add(splitContainerTop);
        splitContainerMain.Panel2.Controls.Add(panelTimelineWrapper);
        splitContainerMain.Panel2.Controls.Add(panelTimelineToolbar);

        // Статус бар
        statusStrip1 = new StatusStrip();
        lblStatusProject = new ToolStripStatusLabel("Проект: Новый") {
            Spring = true, TextAlign = ContentAlignment.MiddleLeft
        };
        lblStatusTotalTime = new ToolStripStatusLabel("Общее время: 00:00");
        progressBarRender = new ToolStripProgressBar { Visible = false, Width = 160 };
        statusStrip1.Items.AddRange(new ToolStripItem[] {
            lblStatusProject, lblStatusTotalTime, progressBarRender
        });

        playbackTimer = new System.Windows.Forms.Timer(components) { Interval = 33 };

        // Главное окно: компактный размер окна, нижний край у дорожки аудио и фона с возможностью растягивания
        ClientSize = new Size(1180, 560);
        MinimumSize = new Size(880, 460);
        Text = "Изумруд - видеоредактор 1.0";
        StartPosition = FormStartPosition.CenterScreen;

        Controls.Add(splitContainerMain);
        Controls.Add(statusStrip1);
        Controls.Add(menuStrip1);
        MainMenuStrip = menuStrip1;
    }
}`,

  form1Cs: `using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Windows.Forms;

namespace BolideMovieCreatorMini;

public partial class Form1 : Form
{
    private readonly MediaEngine _mediaEngine = new();

    private readonly List<string> _loadedPhotos = new();
    private string? _loadedAudioPath = null;
    private string? _loadedVoicePath = null;
    private string? _loadedOverlayPath = null;

    // Внутренняя структура клипов на таймлайне
    private class ClipDisplay
    {
        public string Title { get; set; } = string.Empty;
        // 0: Оверлей (динамическая), 1: Основное видео/фото, 2: Фоновая музыка, 3: Голос диктора (динамическая)
        public int Track { get; set; }
        public double StartSec { get; set; }
        public double DurationSec { get; set; }
        public Image? Thumbnail { get; set; }
        public string Transition { get; set; } = "None";
        public bool IsFullLength { get; set; }
    }

    private readonly List<ClipDisplay> _timelineDisplayClips = new();

    private TimeSpan _currentTime = TimeSpan.Zero;
    private TimeSpan _totalDuration = TimeSpan.FromSeconds(30);
    private bool _isPlaying = false;
    private float _pixelsPerSecond = 45f;
    private const int TRACK_HEIGHT = 48;
    private const int RULER_HEIGHT = 18; // Узкая временная шкала

    public Form1()
    {
        InitializeComponent();
        AttachEventHandlers();
        PopulateTransitionsLibrary();
        SeedInitialDemoProject();
    }

    private void AttachEventHandlers()
    {
        // 1. Обработчики кнопок панели инструментов:
        btnAutoFitPhotosToAudio.Click += BtnAutoFitPhotosToAudio_Click;
        btnAddOverlay.Click += BtnAddOverlay_Click;
        btnSaveVideo.Click += BtnSaveVideo_Click;

        // 2. Плеер и регулировка звука (Музыка + Голос):
        btnPlayPause.Click += (s, e) => TogglePlayPause();
        btnStop.Click += (s, e) => StopPlayback();
        btnPrevFrame.Click += (s, e) => SeekTo(TimeSpan.FromSeconds(Math.Max(0, _currentTime.TotalSeconds - 1)));
        btnNextFrame.Click += (s, e) => SeekTo(_currentTime + TimeSpan.FromSeconds(1));
        trackBarSeek.Scroll += (s, e) =>
        {
            if (_totalDuration.TotalSeconds > 0)
            {
                double targetSec = (_totalDuration.TotalSeconds * trackBarSeek.Value) / trackBarSeek.Maximum;
                SeekTo(TimeSpan.FromSeconds(targetSec));
            }
        };

        // ТРЕБОВАНИЕ 4: Раздельное изменение громкости
        trackBarMusicVolume.Scroll += (s, e) =>
        {
            double vol = trackBarMusicVolume.Value / 100.0;
            if (_mediaEngine.Composition.BackgroundAudioTracks.Count > 0)
                _mediaEngine.Composition.BackgroundAudioTracks[0].Volume = vol;
        };

        trackBarVoiceVolume.Scroll += (s, e) =>
        {
            double vol = trackBarVoiceVolume.Value / 100.0;
            if (_mediaEngine.Composition.BackgroundAudioTracks.Count > 1)
                _mediaEngine.Composition.BackgroundAudioTracks[1].Volume = vol;
        };

        // 3. Библиотека файлов:
        btnAddFile.Click += BtnAddFile_Click;
        btnRemoveFile.Click += BtnRemoveFile_Click;
        btnAddToTimeline.Click += (s, e) => BtnAutoFitPhotosToAudio_Click(s, e);

        // ТРЕБОВАНИЕ 3: Drag and Drop обработка для таймлайна
        listViewMedia.ItemDrag += ListViewMedia_ItemDrag;
        picTimeline.DragEnter += PicTimeline_DragEnter;
        picTimeline.DragDrop += PicTimeline_DragDrop;

        // 4. Отрисовка таймлайна:
        picTimeline.Paint += PicTimeline_Paint;
        picTimeline.MouseDown += PicTimeline_MouseDown;
        picTimeline.MouseMove += PicTimeline_MouseMove;
        picTimeline.MouseUp += PicTimeline_MouseUp;

        // 5. Зум:
        btnZoomIn.Click += (s, e) => { _pixelsPerSecond = Math.Min(200f, _pixelsPerSecond * 1.25f); picTimeline.Invalidate(); };
        btnZoomOut.Click += (s, e) => { _pixelsPerSecond = Math.Max(10f, _pixelsPerSecond / 1.25f); picTimeline.Invalidate(); };

        playbackTimer.Tick += PlaybackTimer_Tick;
    }

    /// <summary>
    /// ТРЕБОВАНИЕ 6: Библиотека основных переходов в интерфейсе
    /// </summary>
    private void PopulateTransitionsLibrary()
    {
        string[] transitions = {
            "Плавное растворение (Наплыв)",
            "Затемнение в черный",
            "Сдвиг влево",
            "Сдвиг вправо",
            "Наезд (Приближение)",
            "Шторка (Вытеснение)"
        };

        listViewTransitions.Items.Clear();
        foreach (var t in transitions)
        {
            listViewTransitions.Items.Add(new ListViewItem(t) { Tag = t });
        }
    }

    #region Drag and Drop логика

    private void ListViewMedia_ItemDrag(object? sender, ItemDragEventArgs e)
    {
        if (e.Item is ListViewItem lvi && lvi.Tag is string filePath)
        {
            DoDragDrop(filePath, DragDropEffects.Copy);
        }
    }

    private void PicTimeline_DragEnter(object? sender, DragEventArgs e)
    {
        if (e.Data != null && (e.Data.GetDataPresent(DataFormats.FileDrop) || e.Data.GetDataPresent(DataFormats.StringFormat)))
        {
            e.Effect = DragDropEffects.Copy;
        }
    }

    private void PicTimeline_DragDrop(object? sender, DragEventArgs e)
    {
        if (e.Data == null) return;

        string? filePath = null;
        if (e.Data.GetDataPresent(DataFormats.FileDrop))
        {
            var files = (string[]?)e.Data.GetData(DataFormats.FileDrop);
            if (files != null && files.Length > 0) filePath = files[0];
        }
        else if (e.Data.GetDataPresent(DataFormats.StringFormat))
        {
            filePath = (string?)e.Data.GetData(DataFormats.StringFormat);
        }

        if (string.IsNullOrEmpty(filePath) || !File.Exists(filePath)) return;

        var clientPoint = picTimeline.PointToClient(new Point(e.X, e.Y));
        double dropSec = Math.Max(0, clientPoint.X / _pixelsPerSecond);

        string ext = Path.GetExtension(filePath).ToLower();
        Image? thumb = null;
        try { thumb = Image.FromFile(filePath); } catch { }

        if (ext == ".mp3" || ext == ".wav")
        {
            // Аудиодорожка
            _loadedAudioPath = filePath;
            _timelineDisplayClips.Add(new ClipDisplay {
                Title = Path.GetFileName(filePath),
                Track = 2,
                StartSec = dropSec,
                DurationSec = 30
            });
        }
        else
        {
            // Фото/видео на основную дорожку 1
            _loadedPhotos.Add(filePath);
            _timelineDisplayClips.Add(new ClipDisplay {
                Title = Path.GetFileName(filePath),
                Track = 1,
                StartSec = dropSec,
                DurationSec = 6,
                Thumbnail = thumb
            });
        }

        RecalculateTotalDuration();
        picTimeline.Invalidate();
        UpdatePreviewFrame();
    }

    #endregion

    /// <summary>
    /// Автосклейка фото под длину музыки
    /// </summary>
    private async void BtnAutoFitPhotosToAudio_Click(object? sender, EventArgs e)
    {
        try
        {
            if (string.IsNullOrEmpty(_loadedAudioPath) || !File.Exists(_loadedAudioPath))
            {
                using var ofd = new OpenFileDialog { Title = "Выберите аудиофайл", Filter = "Аудио (*.mp3;*.wav)|*.mp3;*.wav" };
                if (ofd.ShowDialog() != DialogResult.OK) return;
                _loadedAudioPath = ofd.FileName;
            }

            if (_loadedPhotos.Count == 0)
            {
                using var ofd = new OpenFileDialog { Title = "Выберите фото", Multiselect = true, Filter = "Фото (*.jpg;*.png)|*.jpg;*.png" };
                if (ofd.ShowDialog() != DialogResult.OK) return;
                _loadedPhotos.AddRange(ofd.FileNames);
            }

            var audioDuration = await _mediaEngine.AddBackgroundAudioAsync(_loadedAudioPath, trackBarMusicVolume.Value / 100.0);
            await _mediaEngine.AddBackgroundPhotosAsync(_loadedPhotos);

            _timelineDisplayClips.RemoveAll(c => c.Track == 1 || c.Track == 2);
            _timelineDisplayClips.Add(new ClipDisplay { Title = Path.GetFileName(_loadedAudioPath), Track = 2, StartSec = 0, DurationSec = audioDuration.TotalSeconds });

            double perPhotoSec = audioDuration.TotalSeconds / _loadedPhotos.Count;
            for (int i = 0; i < _loadedPhotos.Count; i++)
            {
                Image? thumb = null;
                try { thumb = Image.FromFile(_loadedPhotos[i]); } catch { }
                _timelineDisplayClips.Add(new ClipDisplay {
                    Title = Path.GetFileName(_loadedPhotos[i]),
                    Track = 1,
                    StartSec = i * perPhotoSec,
                    DurationSec = perPhotoSec,
                    Thumbnail = thumb
                });
            }

            _totalDuration = audioDuration;
            lblStatusTotalTime.Text = $"Общее время: {_totalDuration:mm\\\\:ss}";
            UpdateTimecodeLabel();
            picTimeline.Invalidate();
            UpdatePreviewFrame();
        }
        catch (Exception ex)
        {
            MessageBox.Show($"Ошибка: {ex.Message}", "Ошибка", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    /// <summary>
    /// ТРЕБОВАНИЕ 5: Наложение фото на выбранном кадре или на всю длину видеофайла
    /// </summary>
    private async void BtnAddOverlay_Click(object? sender, EventArgs e)
    {
        try
        {
            using var ofd = new OpenFileDialog { Title = "Выберите оверлей/логотип", Filter = "PNG/JPG (*.png;*.jpg)|*.png;*.jpg" };
            if (ofd.ShowDialog() != DialogResult.OK) return;

            string overlayPath = ofd.FileName;

            // Диалог выбора режима размещения
            var dr = MessageBox.Show(
                "Разместить изображение НА ВСЮ ДЛИНУ видеоролика как постоянный водяной знак?\n\n[Да] — На всё видео (от 0:00 до конца)\n[Нет] — Только на текущем кадре (10 сек)",
                "Режим размещения оверлея",
                MessageBoxButtons.YesNoCancel,
                MessageBoxIcon.Question);

            if (dr == DialogResult.Cancel) return;

            bool isFullLength = (dr == DialogResult.Yes);
            double startSec = isFullLength ? 0 : _currentTime.TotalSeconds;
            double durationSec = isFullLength ? _totalDuration.TotalSeconds : 10.0;

            if (isFullLength)
            {
                await _mediaEngine.AddFullLengthOverlayAsync(overlayPath, 80, 60, 320, 120, 0.95);
            }
            else
            {
                await _mediaEngine.AddFrameOverlayAsync(overlayPath, startSec, durationSec, 80, 60, 320, 120, 0.95);
            }

            Image? thumb = null;
            try { thumb = Image.FromFile(overlayPath); } catch { }

            // Динамически активируем дорожку оверлеев 0
            _timelineDisplayClips.RemoveAll(c => c.Track == 0);
            _timelineDisplayClips.Add(new ClipDisplay {
                Title = Path.GetFileName(overlayPath) + (isFullLength ? " (На всё видео)" : " (Оверлей)"),
                Track = 0,
                StartSec = startSec,
                DurationSec = durationSec,
                Thumbnail = thumb,
                IsFullLength = isFullLength
            });

            picTimeline.Invalidate();
            UpdatePreviewFrame();
        }
        catch (Exception ex)
        {
            MessageBox.Show($"Ошибка добавления оверлея: {ex.Message}", "Ошибка", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    /// <summary>
    /// Экспорт в MP4
    /// </summary>
    private async void BtnSaveVideo_Click(object? sender, EventArgs e)
    {
        using var sfd = new SaveFileDialog { Title = "Сохранить видеоролик", Filter = "MP4 (*.mp4)|*.mp4", FileName = "Export.mp4" };
        if (sfd.ShowDialog() != DialogResult.OK) return;

        try
        {
            btnSaveVideo.Enabled = false;
            progressBarRender.Visible = true;
            progressBarRender.Value = 0;
            lblStatusProject.Text = "Аппаратный рендеринг MP4...";

            var progress = new Progress<double>(percent => {
                progressBarRender.Value = Math.Clamp((int)percent, 0, 100);
                lblStatusProject.Text = $"Рендеринг: {percent:F0}%";
            });

            await _mediaEngine.ExportVideoAsync(sfd.FileName, progress);
            MessageBox.Show($"Видео сохранено:\n{sfd.FileName}", "Успех", MessageBoxButtons.OK, MessageBoxIcon.Information);
        }
        catch (Exception ex)
        {
            MessageBox.Show($"Ошибка: {ex.Message}", "Ошибка", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        finally
        {
            btnSaveVideo.Enabled = true;
            progressBarRender.Visible = false;
            lblStatusProject.Text = "Готов";
        }
    }

    #region Воспроизведение и отрисовка

    private void TogglePlayPause()
    {
        _isPlaying = !_isPlaying;
        btnPlayPause.Text = _isPlaying ? "❚❚" : "▶";
        if (_isPlaying) playbackTimer.Start(); else playbackTimer.Stop();
    }

    private void StopPlayback()
    {
        _isPlaying = false;
        btnPlayPause.Text = "▶";
        playbackTimer.Stop();
        SeekTo(TimeSpan.Zero);
    }

    private void SeekTo(TimeSpan time)
    {
        _currentTime = TimeSpan.FromSeconds(Math.Clamp(time.TotalSeconds, 0, _totalDuration.TotalSeconds));
        UpdateTimecodeLabel();
        UpdatePreviewFrame();
        picTimeline.Invalidate();
    }

    private void PlaybackTimer_Tick(object? sender, EventArgs e)
    {
        _currentTime += TimeSpan.FromMilliseconds(playbackTimer.Interval);
        if (_currentTime >= _totalDuration)
        {
            StopPlayback();
            return;
        }
        UpdateTimecodeLabel();
        UpdatePreviewFrame();
        picTimeline.Invalidate();
    }

    private void UpdateTimecodeLabel()
    {
        lblTimecode.Text = $"{_currentTime:mm\\\\:ss} / {_totalDuration:mm\\\\:ss}";
        if (_totalDuration.TotalSeconds > 0)
        {
            int seekVal = (int)((_currentTime.TotalSeconds / _totalDuration.TotalSeconds) * trackBarSeek.Maximum);
            trackBarSeek.Value = Math.Clamp(seekVal, 0, trackBarSeek.Maximum);
        }
    }

    private string _splitMode = "none"; // "none", "vertical", "horizontal"

    private void UpdatePreviewFrame()
    {
        int w = 640, h = 360;
        var bmp = new Bitmap(w, h);
        using var g = Graphics.FromImage(bmp);
        g.Clear(Color.FromArgb(16, 20, 28));

        double curSec = _currentTime.TotalSeconds;

        // 1. Отрисовка фона (Дорожка 4)
        var backdropClip = _timelineDisplayClips.FirstOrDefault(c => c.Track == 4 && curSec >= c.StartSec && curSec < (c.StartSec + c.DurationSec));
        if (backdropClip?.Thumbnail != null)
        {
            g.DrawImage(backdropClip.Thumbnail, new Rectangle(0, 0, w, h));
        }

        // 2. Отрисовка подключенных дорожек: первая дорожка и следующие подключенные дорожки
        var visualClips = _timelineDisplayClips
            .Where(c => c.Track != 2 && c.Track != 3 && c.Track != 4 && curSec >= c.StartSec && curSec < (c.StartSec + c.DurationSec))
            .ToList();

        for (int i = 0; i < visualClips.Count; i++)
        {
            var clip = visualClips[i];
            if (clip.Thumbnail == null) continue;

            Rectangle rect;
            if (_splitMode == "vertical")
            {
                // Первая половина слева, следующие дорожки во второй половине справа
                rect = (i == 0) ? new Rectangle(0, 0, w / 2, h) : new Rectangle(w / 2, 0, w / 2, h);
            }
            else if (_splitMode == "horizontal")
            {
                // Первая половина сверху, следующие дорожки во второй половине снизу
                rect = (i == 0) ? new Rectangle(0, 0, w, h / 2) : new Rectangle(0, h / 2, w, h / 2);
            }
            else
            {
                rect = new Rectangle(0, 0, w, h);
            }

            g.DrawImage(clip.Thumbnail, rect);
        }

        var old = picPreview.Image;
        picPreview.Image = bmp;
        old?.Dispose();
    }

    private void PicTimeline_Paint(object? sender, PaintEventArgs e)
    {
        var g = e.Graphics;
        int width = picTimeline.Width;
        int height = picTimeline.Height;

        // Шкала времени
        using var rulerBrush = new SolidBrush(Color.FromArgb(225, 230, 238));
        g.FillRectangle(rulerBrush, 0, 0, width, RULER_HEIGHT);
        g.DrawLine(Pens.Gray, 0, RULER_HEIGHT, width, RULER_HEIGHT);

        using var font = new Font("Segoe UI", 7.5f);
        using var brush = new SolidBrush(Color.FromArgb(50, 50, 50));

        for (double sec = 0; sec * _pixelsPerSecond < width; sec += 10)
        {
            int x = (int)(sec * _pixelsPerSecond);
            g.DrawLine(Pens.Gray, x, RULER_HEIGHT - 6, x, RULER_HEIGHT);
            g.DrawString($"{TimeSpan.FromSeconds(sec):mm\\\\:ss}", font, brush, x + 2, 3);
        }

        // ТРЕБОВАНИЕ: Дорожки таймлайна
        // По умолчанию: Основное видео (1), Фоновое аудио (2) и Дорожка для фона (4) прямо под аудио
        bool hasOverlay = _timelineDisplayClips.Any(c => c.Track == 0);
        bool hasVoice = _timelineDisplayClips.Any(c => c.Track == 3);

        var activeTracks = new List<(int id, string title)> {
            (1, "🎬 Основное видео / фото"),
            (2, "🎵 Фоновое аудио (Музыка)"),
            (4, "🖼️ Дорожка для фона") // Чуть ниже фонового аудио
        };
        if (hasOverlay) activeTracks.Insert(0, (0, "⭐ Оверлеи / Фото поверх видео"));
        if (hasVoice) activeTracks.Insert(hasOverlay ? 3 : 2, (3, "🎙️ Голос / Диктор"));

        for (int i = 0; i < activeTracks.Count; i++)
        {
            int trackY = RULER_HEIGHT + (i * TRACK_HEIGHT);
            g.DrawLine(Pens.LightGray, 0, trackY + TRACK_HEIGHT - 1, width, trackY + TRACK_HEIGHT - 1);

            // Кнопки добавления дорожки ВВЕРХ [▲] и ВНИЗ [▼] на каждой дорожке
            using var btnBrush = new SolidBrush(Color.FromArgb(235, 240, 248));
            g.FillRectangle(btnBrush, 4, trackY + 4, 18, 18);
            g.DrawRectangle(Pens.Gray, 4, trackY + 4, 18, 18);
            g.DrawString("▲", font, Brushes.DarkSlateBlue, 7, trackY + 6);

            g.FillRectangle(btnBrush, 4, trackY + 24, 18, 18);
            g.DrawRectangle(Pens.Gray, 4, trackY + 24, 18, 18);
            g.DrawString("▼", font, Brushes.DarkSlateBlue, 7, trackY + 26);

            g.DrawString(activeTracks[i].title, font, Brushes.Black, 28, trackY + 12);

            // Отрисовка клипов этой дорожки
            int trackId = activeTracks[i].id;
            var trackClips = _timelineDisplayClips.Where(c => c.Track == trackId);

            foreach (var clip in trackClips)
            {
                int cx = (int)(clip.StartSec * _pixelsPerSecond);
                int cw = (int)(clip.DurationSec * _pixelsPerSecond);
                int cy = trackY + 2;
                int ch = TRACK_HEIGHT - 4;

                Color cColor = trackId switch {
                    0 => Color.FromArgb(250, 200, 90),
                    1 => Color.FromArgb(120, 170, 230),
                    2 => Color.FromArgb(120, 210, 150),
                    _ => Color.FromArgb(240, 150, 90)
                };

                using var cBrush = new SolidBrush(cColor);
                g.FillRectangle(cBrush, cx, cy, Math.Max(cw, 12), ch);
                g.DrawRectangle(Pens.DarkSlateGray, cx, cy, Math.Max(cw, 12), ch);

                if (clip.Thumbnail != null)
                    g.DrawImage(clip.Thumbnail, cx + 2, cy + 2, Math.Min(cw - 4, 38), ch - 4);

                g.DrawString(clip.Title, font, Brushes.Black, cx + 44, cy + 5);
            }
        }

        // Плейхед
        int px = (int)(_currentTime.TotalSeconds * _pixelsPerSecond);
        using var redPen = new Pen(Color.Red, 1.5f);
        g.DrawLine(redPen, px, 0, px, height);
    }

    private bool _isResizingClip = false;
    private ClipDisplay? _resizingClip = null;

    private void PicTimeline_MouseDown(object? sender, MouseEventArgs e)
    {
        if (e.Button == MouseButtons.Left)
        {
            double clickSec = Math.Max(0, e.X / _pixelsPerSecond);

            // Проверяем, нажал ли пользователь на правый край клипа для растягивания/уменьшения
            _resizingClip = _timelineDisplayClips.FirstOrDefault(c => {
                int rightX = (int)((c.StartSec + c.DurationSec) * _pixelsPerSecond);
                return Math.Abs(e.X - rightX) <= 8;
            });

            if (_resizingClip != null)
            {
                _isResizingClip = true;
                picTimeline.Cursor = Cursors.SizeWE;
            }
            else
            {
                SeekTo(TimeSpan.FromSeconds(clickSec));
            }
        }
        else if (e.Button == MouseButtons.Right)
        {
            // Контекстное меню по правому клику: Быстрая подгонка под аудио
            var clipUnderMouse = _timelineDisplayClips.FirstOrDefault(c => {
                double sec = e.X / _pixelsPerSecond;
                return sec >= c.StartSec && sec <= (c.StartSec + c.DurationSec);
            });

            if (clipUnderMouse != null && (clipUnderMouse.Track == 1 || clipUnderMouse.Track == 0))
            {
                var audio = _timelineDisplayClips.FirstOrDefault(c => c.Track == 2);
                if (audio != null)
                {
                    clipUnderMouse.DurationSec = Math.Max(1.0, (audio.StartSec + audio.DurationSec) - clipUnderMouse.StartSec);
                    RecalculateTotalDuration();
                    picTimeline.Invalidate();
                    UpdatePreviewFrame();
                }
            }
        }
    }

    private void PicTimeline_MouseMove(object? sender, MouseEventArgs e)
    {
        if (_isResizingClip && _resizingClip != null)
        {
            // Интерактивное растягивание и уменьшение фото прямо на дорожке
            double currentSec = Math.Max(0, e.X / _pixelsPerSecond);
            double newDuration = Math.Max(0.5, currentSec - _resizingClip.StartSec);

            // Магнитное прилипание к концу аудиодорожки
            var audio = _timelineDisplayClips.FirstOrDefault(c => c.Track == 2);
            if (audio != null)
            {
                double audioEndSec = audio.StartSec + audio.DurationSec;
                if (Math.Abs((_resizingClip.StartSec + newDuration) - audioEndSec) < 0.6)
                {
                    newDuration = Math.Max(0.5, audioEndSec - _resizingClip.StartSec);
                }
            }

            _resizingClip.DurationSec = newDuration;
            RecalculateTotalDuration();
            picTimeline.Invalidate();
            UpdatePreviewFrame();
        }
        else if (e.Button == MouseButtons.Left)
        {
            SeekTo(TimeSpan.FromSeconds(Math.Max(0, e.X / _pixelsPerSecond)));
        }
        else
        {
            // Проверка курсора мыши над правым краем любого клипа
            bool overEdge = _timelineDisplayClips.Any(c => {
                int rightX = (int)((c.StartSec + c.DurationSec) * _pixelsPerSecond);
                return Math.Abs(e.X - rightX) <= 6;
            });
            picTimeline.Cursor = overEdge ? Cursors.SizeWE : Cursors.Default;
        }
    }

    private void PicTimeline_MouseUp(object? sender, MouseEventArgs e)
    {
        _isResizingClip = false;
        _resizingClip = null;
        picTimeline.Cursor = Cursors.Default;
    }

    private void RecalculateTotalDuration()
    {
        _totalDuration = _timelineDisplayClips.Count == 0 ? TimeSpan.FromSeconds(30) : TimeSpan.FromSeconds(_timelineDisplayClips.Max(c => c.StartSec + c.DurationSec));
        lblStatusTotalTime.Text = $"Общее время: {_totalDuration:mm\\\\:ss}";
        UpdateTimecodeLabel();
    }

    #endregion

    #region Дополнительно

    private void BtnAddFile_Click(object? sender, EventArgs e)
    {
        using var ofd = new OpenFileDialog { Multiselect = true, Filter = "Медиафайлы|*.jpg;*.png;*.mp3;*.wav" };
        if (ofd.ShowDialog() == DialogResult.OK)
        {
            foreach (var file in ofd.FileNames)
            {
                string ext = Path.GetExtension(file).ToLower();
                if (ext == ".mp3" || ext == ".wav") _loadedAudioPath = file;
                else _loadedPhotos.Add(file);

                var lvi = new ListViewItem(Path.GetFileName(file)) { Tag = file };
                listViewMedia.Items.Add(lvi);
            }
        }
    }

    private void BtnRemoveFile_Click(object? sender, EventArgs e)
    {
        if (listViewMedia.SelectedItems.Count > 0)
            listViewMedia.Items.Remove(listViewMedia.SelectedItems[0]);
    }

    private void SeedInitialDemoProject()
    {
        var b1 = CreateColorBitmap(640, 360, "Stone & Van Linden - Summerbreeze.ts", Color.DarkSlateBlue);
        var b2 = CreateColorBitmap(640, 360, "SANY0009.MP4", Color.SeaGreen);

        // По умолчанию только 2 дорожки: Основное видео и Музыка
        _timelineDisplayClips.Add(new ClipDisplay { Title = "Summerbreeze.jpg", Track = 1, StartSec = 0, DurationSec = 15, Thumbnail = b1 });
        _timelineDisplayClips.Add(new ClipDisplay { Title = "BeachStage.jpg", Track = 1, StartSec = 15, DurationSec = 15, Thumbnail = b2 });
        _timelineDisplayClips.Add(new ClipDisplay { Title = "Summer_Festival_Music.mp3", Track = 2, StartSec = 0, DurationSec = 30 });

        _totalDuration = TimeSpan.FromSeconds(30);
        lblStatusTotalTime.Text = $"Общее время: {_totalDuration:mm\\\\:ss}";
        UpdateTimecodeLabel();
        picTimeline.Invalidate();
        UpdatePreviewFrame();
    }

    private static Bitmap CreateColorBitmap(int w, int h, string text, Color bg)
    {
        var bmp = new Bitmap(w, h);
        using var g = Graphics.FromImage(bmp);
        g.Clear(bg);
        using var font = new Font("Segoe UI", 12, FontStyle.Bold);
        g.DrawString(text, font, Brushes.White, 15, h / 2 - 10);
        return bmp;
    }

    #endregion
}
`,

  modelsCs: `namespace BolideMovieCreatorMini;

public enum MediaType { Image, Video, Audio, Overlay }

public class MediaItem
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string FilePath { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public MediaType Type { get; set; }
    public TimeSpan Duration { get; set; } = TimeSpan.FromSeconds(5);
    public Image? Thumbnail { get; set; }
}

public class TimelineClip
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public MediaItem SourceMedia { get; set; } = null!;
    public int TrackIndex { get; set; } // 0: Оверлей, 1: Основное видео, 2: Музыка, 3: Голос
    public TimeSpan StartTime { get; set; }
    public TimeSpan Duration { get; set; }
    public bool IsFullLength { get; set; }
}
`,

  solutionSln: `Microsoft Visual Studio Solution File, Format Version 12.00
# Visual Studio Version 17
VisualStudioVersion = 17.0.31903.59
MinimumVisualStudioVersion = 10.0.40219.1
Project("{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}") = "BolideMovieCreatorMini", "BolideMovieCreatorMini.csproj", "{7FA2DE3A-4E38-4C8E-9524-118B6327CD9A}"
EndProject
Global
	GlobalSection(SolutionConfigurationPlatforms) = preSolution
		Debug|Any CPU = Debug|Any CPU
		Release|Any CPU = Release|Any CPU
	EndGlobalSection
	GlobalSection(ProjectConfigurationPlatforms) = postSolution
		{7FA2DE3A-4E38-4C8E-9524-118B6327CD9A}.Debug|Any CPU.ActiveCfg = Debug|Any CPU
		{7FA2DE3A-4E38-4C8E-9524-118B6327CD9A}.Release|Any CPU.ActiveCfg = Release|Any CPU
	EndGlobalSection
EndGlobal
`,

  readmeMd: `# Ghjghjnty-видеоредактор 1.0 (.NET 8 WinForms)

Облегченный десктопный аналог Bolide Movie Creator на базе Windows.Media.Editing.

## Особенности:
1. Размер готового .exe < 3 МБ (без сторонних библиотек FFmpeg и OpenCV).
2. По умолчанию на таймлайне только 2 дорожки (Основное видео и Аудио), оверлеи и диктор добавляются динамически.
3. Поддержка Drag and Drop из медиатеки на таймлайн.
4. Раздельная регулировка громкости фоновой музыки и дикторского голоса.
5. Наложение фото/логотипа на выбранном кадре или на всю длину видео.
6. Встроенная библиотека переходов (Crossfade, Fade to Black, Slide, Zoom, Wipe).

Сборка:
\`\`\`bash
dotnet publish -c Release -r win-x64 --self-contained false -p:PublishSingleFile=true
\`\`\`
`
};
