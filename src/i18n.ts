import type {
  AppPlatform,
  HeicSupportInfo,
  MediaAnalysisReport,
  MetadataVerificationReport,
  TargetOption,
} from "./types";

export type LanguageMode = "system" | "en" | "tr";
export type ResolvedLanguage = "en" | "tr";

const LANG_STORAGE_KEY = "bytediet-lang";

export function detectSystemLanguage(): ResolvedLanguage {
  if (typeof navigator === "undefined") return "en";
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];
  for (const lang of candidates) {
    if (typeof lang === "string" && lang.toLowerCase().startsWith("tr")) {
      return "tr";
    }
  }
  return "en";
}

export function loadSavedLanguage(): LanguageMode {
  try {
    const val = localStorage.getItem(LANG_STORAGE_KEY);
    if (val === "en" || val === "tr" || val === "system") return val;
  } catch {
    // Fallback to system language if localStorage is unavailable
  }
  return "system";
}

export function resolveLanguage(mode: LanguageMode): ResolvedLanguage {
  return mode === "system" ? detectSystemLanguage() : mode;
}

export function saveLanguageMode(mode: LanguageMode): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

export interface Translations {
  appTitle: string;
  brandSub: string;

  // Format / misc
  unknown: string;
  rootFolder: string;
  percent: (value: string | number) => string;

  // Sidebar
  navAriaLabel: string;
  navWorkspace: string;
  navFolder: string;
  navSingle: string;
  navQueue: string;
  navSystem: string;
  navSettings: string;
  bloatedCountTitle: string;
  engineStatusTitle: string;

  // Engine health
  engineChecking: string;
  engineCheckingSub: string;
  engineMissing: (missing: string) => string;
  engineMissingSub: string;
  engineReadyHeicWarn: string;
  engineAllReady: string;
  engineGpuActive: (count: number) => string;
  engineCpuMode: string;

  // Status bar
  statusOpenEngineSettings: string;
  statusOpenOptions: string;
  statusProfileGpu: (vendor: string) => string;
  statusProfileCpu: string;
  statusVendorAuto: string;
  statusSelectedSummary: (
    selectedCount: number,
    analyzedCount: number,
    savings: string,
    pct: string
  ) => string;
  statusThemeSystem: string;
  statusThemeLight: string;
  statusThemeDark: string;
  statusThemeTitle: string;

  // Drag overlay
  dragTitle: string;
  dragDesc: string;

  // API / Dialogs / Errors
  errCheckFfmpeg: (err: string) => string;
  errSaveSettings: (err: string) => string;
  dialogPickFfmpeg: string;
  dialogPickFfprobe: string;
  dialogPickMagick: string;
  dialogExecutableFilter: string;
  dialogPickFolder: string;
  dialogPickMedia: string;
  dialogMediaFilter: string;
  errNoFolderPath: string;
  errNoFilePath: string;
  errNoSelectedItems: string;
  scanScanningFiles: string;
  scanStartingAnalysis: string;
  queueStarting: string;
  cancelling: string;
  cancel: string;
  pause: string;
  resume: string;

  // Folder view
  folderPathPlaceholder: string;
  pickFolder: string;
  scanning: string;
  scan: string;
  subfoldersLabel: string;
  subfoldersTitle: string;
  optionsBtn: string;
  optionsBtnTitle: string;
  converting: string;
  convertCount: (count: number) => string;
  scanProgressStats: (processed: number, total: number | string, bloated: number) => string;
  scanProcessingFile: (file: string) => string;
  emptyFolderTitle: string;
  emptyFolderDesc: string;
  emptySingleTest: string;
  emptyDragHint: string;

  // KPI strip
  kpiScannedMedia: (cancelled: boolean) => string;
  kpiFilesCount: (count: number) => string;
  kpiScannedSub: (videos: number, photos: number, secs: string) => string;
  kpiBloated: string;
  kpiEfficientSub: (count: number) => string;
  kpiSelectedFiles: string;
  kpiEstSavings: string;
  kpiEstSavingsSub: (pct: string) => string;

  // Subtoolbar & Table
  searchPlaceholder: string;
  filterAriaLabel: string;
  filterAll: (n: number) => string;
  filterBloated: (n: number) => string;
  filterEfficient: (n: number) => string;
  filterVideo: (n: number) => string;
  filterPhoto: (n: number) => string;
  sortAriaLabel: string;
  sortSavings: string;
  sortSize: string;
  sortDensity: string;
  sortName: string;
  selectBloated: string;
  selectAll: string;
  selectNone: string;
  bulkVideoTitle: string;
  bulkVideoPlaceholder: string;
  bulkVideoCustom: string;
  bulkVideoSame: string;
  bulkPhotoTitle: string;
  bulkPhotoPlaceholder: string;
  bulkPhotoCustom: string;
  bulkPhotoSame: string;
  noMatchingFiles: string;
  selectVisibleTitle: string;
  colFile: string;
  colSpecs: string;
  colDensity: string;
  colDiagnosis: string;
  colTarget: string;
  colSizeEst: string;
  thresholdPrefix: (val: string) => string;
  kindVideoBadge: string;
  kindPhotoBadge: string;
  kindVideo: string;
  kindPhoto: string;
  noChange: string;
  unreadableFiles: (count: number, willCopy: boolean) => string;
  otherFiles: (count: number, willCopy: boolean) => string;
  andMoreFiles: (count: number) => string;

  // Inspector drawer & media details
  inspectorAriaLabel: string;
  closeShortcutTitle: string;
  currentSize: string;
  estNewSize: string;
  targetFormatCodec: string;
  recommendedSuffix: string;
  inspectorFooterHint: string;
  bppFormulaTitle: string;
  bppFormulaDetail: (
    tier: string,
    base: string,
    factor: string,
    fps: string,
    finalThreshold: string
  ) => string;
  metaColTag: string;
  metaColValue: string;
  metaColSource: string;
  metaNoTags: string;
  kvResolutionCodec: string;
  kvBppThreshold: string;
  kvFpsBitrate: string;
  kvDensityThreshold: string;
  kvAlpha: string;
  kvAlphaYes: string;
  kvAlphaNo: string;
  kvPixelFormat: (fmt: string) => string;
  kvExifTime: string;
  kvExifCount: (count: number) => string;
  recommendationPrefix: string;
  filePathAndTimestamps: string;
  timestampsLine: (created: string, modified: string) => string;
  exifAndContainerTags: (count: number) => string;

  // Options drawer
  optionsTitle: string;
  compressionProfile: string;
  profileFastGpu: (hasGpu: boolean) => string;
  profileMaxCpu: string;
  profileFastGpuHint: string;
  profileMaxCpuHint: string;
  gpuVendorLabel: string;
  gpuVendorAuto: string;
  activeEncoderTitle: string;
  origSafetyLabel: string;
  backupKeep: string;
  backupFolder: string;
  backupTrash: string;
  backupHint: string;
  outputLayoutLabel: string;
  outputPreserve: string;
  outputFlatten: string;
  outputPreserveHint: string;
  outputFlattenHint: string;
  copySkippedLabel: string;
  close: string;
  startCount: (count: number) => string;

  // Queue view
  queueTitle: string;
  queueBadgeConverted: string;
  queueBadgeSkipped: string;
  queueBadgeCancelled: string;
  queueBadgeFailed: string;
  queueStartErrorTitle: string;
  queueRunningTitle: string;
  queueProgressStats: (
    index: number,
    total: number,
    converted: number,
    skipped: number,
    failed: number,
    saved: string
  ) => string;
  queuePausedPct: (pct: number) => string;
  queuePausedHint: string;
  queueConvertingFile: (file: string) => string;
  queueReportTitle: (cancelled: boolean) => string;
  queueRescanFolder: string;
  kpiActualSavings: string;
  kpiActualSavingsSub: (pct: string, orig: string, next: string) => string;
  kpiOutputIntegrity: string;
  kpiOutputIntegritySub: (
    converted: number,
    skipped: number,
    failed: number,
    copied: number
  ) => string;
  kpiExifTimestamps: string;
  kpiExifVerified: (verified: number, converted: number) => string;
  kpiExifAllOk: string;
  kpiExifWarnings: (count: number) => string;
  colStatus: string;
  colEncoder: string;
  colSizeSavings: string;
  colExifTime: string;
  colBackupNote: string;
  emptyQueueTitle: string;
  emptyQueueDesc: string;
  goToFolderAudit: string;

  // Single view
  singlePathPlaceholder: string;
  pickFile: string;
  analyzing: string;
  analyze: string;
  emptySingleTitle: string;
  emptySingleDesc: string;
  recommendedTarget: (target: string) => string;
  estSavingsLabel: string;
  savingsPctSub: (pct: string) => string;

  // Settings view
  settingsTitle: string;
  rescanEngines: string;
  appearanceAndTheme: string;
  themeAriaLabel: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  themeHint: string;
  languageSectionTitle: string;
  languageAriaLabel: string;
  languageSystem: string;
  languageHint: (resolvedLabel: string) => string;
  enginesAndGpuTitle: string;
  engineStatusReady: string;
  engineStatusMissing: string;
  engineSourceLabel: (src: string) => string;
  engineNotFound: string;
  engineFfmpegSub: string;
  engineFfprobeSub: string;
  engineMagickSub: string;
  quickInstallTitle: (platform: AppPlatform) => string;
  videoEngineLabel: string;
  photoEngineLabel: string;
  verifiedGpusLabel: (count: number) => string;
  noGpusHint: string;
  reasonPrefix: string;
  solutionPrefix: string;
  heicActiveTitle: string;
  heicActiveDesc: string;
  customPathsTitle: string;
  ffmpegPathLabel: string;
  ffprobePathLabel: string;
  magickPathLabel: string;
  browse: string;
  saveAndRescan: string;
  searchedLocations: (count: number) => string;
  examplePrefix: string;
}

const tr: Translations = {
  appTitle: "ByteDiet — Akıllı Medya Denetçisi",
  brandSub: "Akıllı Medya Denetçisi",

  unknown: "Bilinmiyor",
  rootFolder: "(kök klasör)",
  percent: (v) => `%${v}`,

  navAriaLabel: "Ana Menü",
  navWorkspace: "Çalışma Alanı",
  navFolder: "Klasör Denetimi",
  navSingle: "Tekil Dosya",
  navQueue: "Dönüştürme Kuyruğu",
  navSystem: "Sistem",
  navSettings: "Motorlar & Ayarlar",
  bloatedCountTitle: "Şişkin dosya sayısı",
  engineStatusTitle: "Motor ve GPU durumunu görüntüle",

  engineChecking: "Motorlar kontrol ediliyor...",
  engineCheckingSub: "FFmpeg, ImageMagick ve GPU",
  engineMissing: (m) => `Eksik: ${m}`,
  engineMissingSub: "Yol ayarlarını kontrol edin",
  engineReadyHeicWarn: "Motorlar Hazır (HEIC Uyarısı)",
  engineAllReady: "Tüm Motorlar Hazır",
  engineGpuActive: (n) => `${n} GPU kodlayıcı aktif`,
  engineCpuMode: "CPU kodlama modu",

  statusOpenEngineSettings: "Motor ve GPU ayarlarını aç",
  statusOpenOptions: "Dönüştürme ayarlarını aç",
  statusProfileGpu: (v) => `Hızlı GPU (${v})`,
  statusProfileCpu: "Maks. Sıkıştırma (CPU)",
  statusVendorAuto: "Otomatik",
  statusSelectedSummary: (sel, total, sav, pct) =>
    `Seçili: <strong>${sel}</strong> / ${total} · Kazanç: <strong>${sav}</strong> (%${pct})`,
  statusThemeSystem: "Tema: Sistem",
  statusThemeLight: "Tema: Açık",
  statusThemeDark: "Tema: Koyu",
  statusThemeTitle: "Temayı değiştir (Sistem / Açık / Koyu)",

  dragTitle: "Klasör veya Dosyayı Bırakın",
  dragDesc: "Klasör bırakırsanız paralel denetim, dosya bırakırsanız tekil analiz başlar.",

  errCheckFfmpeg: (e) => `Araç durumu kontrol edilemedi: ${e}`,
  errSaveSettings: (e) => `Ayarlar kaydedilemedi: ${e}`,
  dialogPickFfmpeg: "ffmpeg Seç (Video Motoru)",
  dialogPickFfprobe: "ffprobe Seç (Video Analizi)",
  dialogPickMagick: "magick Seç (ImageMagick Fotoğraf Motoru)",
  dialogExecutableFilter: "Çalıştırılabilir Dosya",
  dialogPickFolder: "Taranacak Medya Klasörünü Seç",
  dialogPickMedia: "Analiz Edilecek Medya Dosyasını Seç",
  dialogMediaFilter: "Video ve Fotoğraflar",
  errNoFolderPath: "Lütfen taranacak bir klasör yolu seçin veya girin.",
  errNoFilePath: "Lütfen önce bir dosya yolu seçin veya girin.",
  errNoSelectedItems: "Lütfen dönüştürmek için en az bir dosya işaretleyin.",
  scanScanningFiles: "Dosyalar taranıyor...",
  scanStartingAnalysis: "Analiz başlıyor...",
  queueStarting: "Kuyruk başlatılıyor...",
  cancelling: "İptal ediliyor...",
  cancel: "İptal Et",
  pause: "Duraklat",
  resume: "Devam Et",

  folderPathPlaceholder: "Klasör yolu seçin veya yapıştırın...",
  pickFolder: "Klasör Seç",
  scanning: "Taranıyor...",
  scan: "Tara",
  subfoldersLabel: "Alt klasörler",
  subfoldersTitle: "Alt klasörleri de tara (_yedek ve output otomatik atlanır)",
  optionsBtn: "Ayarlar",
  optionsBtnTitle: "Sıkıştırma, GPU, yedekleme ve çıktı ayarları",
  converting: "Dönüştürülüyor...",
  convertCount: (n) => `Dönüştür (${n})`,
  scanProgressStats: (p, total, b) =>
    `<strong>${p}</strong> / ${total} dosya analiz edildi · <strong>${b}</strong> şişkin bulundu`,
  scanProcessingFile: (f) => `İşlenen: ${f}`,
  emptyFolderTitle: "Denetlenecek Medya Klasörünü Seçin",
  emptyFolderDesc:
    "ByteDiet klasörünüzü salt okunur tarar, video BPP ve fotoğraf piksel yoğunluğunu ölçerek yalnızca gereksiz yer kaplayan dosyaları raporlar.",
  emptySingleTest: "Tekil Dosya Testi",
  emptyDragHint: "Veya bir klasörü doğrudan pencereye sürükleyip bırakın · Kısayol: <kbd>Ctrl+O</kbd>",

  kpiScannedMedia: (c) => `Taranan Medya ${c ? "(Kısmi)" : ""}`,
  kpiFilesCount: (n) => `${n} dosya`,
  kpiScannedSub: (v, p, s) => `${v} video · ${p} fotoğraf · ${s} sn`,
  kpiBloated: "Şişkin / Verimsiz",
  kpiEfficientSub: (n) => `${n} dosya zaten verimli`,
  kpiSelectedFiles: "Seçili Dosyalar",
  kpiEstSavings: "Tahmini Alan Kazancı",
  kpiEstSavingsSub: (pct) => `Seçililerde %${pct} tasarruf`,

  searchPlaceholder: "Dosya ara... (Ctrl+F)",
  filterAriaLabel: "Filtre",
  filterAll: (n) => `Tümü (${n})`,
  filterBloated: (n) => `Şişkinler (${n})`,
  filterEfficient: (n) => `Verimliler (${n})`,
  filterVideo: (n) => `Videolar (${n})`,
  filterPhoto: (n) => `Fotoğraflar (${n})`,
  sortAriaLabel: "Sıralama",
  sortSavings: "Sırala: Kazanç",
  sortSize: "Sırala: Boyut",
  sortDensity: "Sırala: Yoğunluk",
  sortName: "Sırala: Ad",
  selectBloated: "Şişkinleri Seç",
  selectAll: "Tümü",
  selectNone: "Temizle",
  bulkVideoTitle: "Tüm videolar için toplu hedef seç",
  bulkVideoPlaceholder: "Video Hedefi...",
  bulkVideoCustom: "Video: Özel",
  bulkVideoSame: "Video: Orijinal Kodek",
  bulkPhotoTitle: "Tüm fotoğraflar için toplu hedef seç",
  bulkPhotoPlaceholder: "Fotoğraf Hedefi...",
  bulkPhotoCustom: "Foto: Özel",
  bulkPhotoSame: "Foto: Orijinal Format",
  noMatchingFiles: "Filtre kriterlerine uyan dosya bulunamadı.",
  selectVisibleTitle: "Görünenleri Seç/Bırak",
  colFile: "Dosya",
  colSpecs: "Özellikler",
  colDensity: "Yoğunluk / BPP",
  colDiagnosis: "Teşhis",
  colTarget: "Hedef",
  colSizeEst: "Boyut → Tahmini",
  thresholdPrefix: (v) => `Eşik ${v}`,
  kindVideoBadge: "VİDEO",
  kindPhotoBadge: "FOTO",
  kindVideo: "Video",
  kindPhoto: "Fotoğraf",
  noChange: "Değişim yok",
  unreadableFiles: (n, copy) =>
    `Okunamayan / hata alan dosyalar (${n})${copy ? " — output klasörüne aynen kopyalanacak" : ""}`,
  otherFiles: (n, copy) =>
    `Medya dışı diğer dosyalar (${n})${copy ? " — output klasörüne aynen kopyalanacak" : ""}`,
  andMoreFiles: (n) => `... ve ${n} dosya daha`,

  inspectorAriaLabel: "Dosya İnceleme Paneli",
  closeShortcutTitle: "Kapat (Esc)",
  currentSize: "Mevcut Boyut",
  estNewSize: "Tahmini Yeni Boyut",
  targetFormatCodec: "Hedef Format / Kodek",
  recommendedSuffix: " ★ Önerilen",
  inspectorFooterHint: "Satırlar arası: <kbd>↑</kbd> <kbd>↓</kbd> · Kapat: <kbd>Esc</kbd>",
  bppFormulaTitle: "BPP Eşik Hesabı",
  bppFormulaDetail: (tier, base, factor, fps, finalTh) =>
    `${tier} (taban <span class="mono">${base}</span>) × FPS çarpanı <span class="mono">${factor}</span> (@ ${fps} FPS) = <strong class="mono">${finalTh}</strong>`,
  metaColTag: "Etiket",
  metaColValue: "Değer",
  metaColSource: "Kaynak",
  metaNoTags: "Ek EXIF veya konteyner etiketi bulunamadı (dosya zaman damgaları yine korunacaktır).",
  kvResolutionCodec: "Çözünürlük & Kodek",
  kvBppThreshold: "BPP / Eşik",
  kvFpsBitrate: "FPS & Bit Hızı",
  kvDensityThreshold: "Yoğunluk / Eşik",
  kvAlpha: "Şeffaflık (Alpha)",
  kvAlphaYes: "Var",
  kvAlphaNo: "Yok",
  kvPixelFormat: (f) => `Piksel: ${f}`,
  kvExifTime: "EXIF & Zaman",
  kvExifCount: (n) => `${n} etiket`,
  recommendationPrefix: "Öneri:",
  filePathAndTimestamps: "Dosya Yolu & Zaman Damgaları",
  timestampsLine: (c, m) => `Oluşturulma: ${c} · Değiştirilme: ${m}`,
  exifAndContainerTags: (n) => `EXIF & Konteyner Etiketleri (${n})`,

  optionsTitle: "Dönüştürme Ayarları",
  compressionProfile: "Sıkıştırma Profili",
  profileFastGpu: (hasGpu) => `Hızlı Mod — GPU ${hasGpu ? "(Önerilen)" : "(GPU Bulunamadı)"}`,
  profileMaxCpu: "Maksimum Sıkıştırma — CPU",
  profileFastGpuHint:
    "Donanım hızlandırma ile çok hızlı dönüştürür; günlük kullanım için ideal hız/boyut dengesini sunar.",
  profileMaxCpuHint:
    "En küçük dosya boyutunu hedefler; GPU moduna göre belirgin şekilde daha uzun sürer.",
  gpuVendorLabel: "GPU Üreticisi",
  gpuVendorAuto: "Otomatik (En Hızlı GPU)",
  activeEncoderTitle: "Aktif Kodlayıcı",
  origSafetyLabel: "Orijinal Dosyaların Güvenliği",
  backupKeep: "Orijinalleri Yerinde Bırak (En Güvenli)",
  backupFolder: "_yedek Klasörüne Taşı",
  backupTrash: "Sistem Çöp Kutusu'na Taşı",
  backupHint:
    "Orijinal dosyalar asla kalıcı silinmez; yeni dosya daha küçük değilse çıktı anında iptal edilir.",
  outputLayoutLabel: "Çıktı (output) Klasör Düzeni",
  outputPreserve: "Mevcut klasör yapısını koru",
  outputFlatten: "Her şeyi tek bir klasöre yerleştir",
  outputPreserveHint: "Alt klasör hiyerarşisi output/ içine aynen yansıtılır.",
  outputFlattenHint:
    "Tüm dosyalar doğrudan output/ içine çakışma korumalı (_1, _2) adlandırmayla konur.",
  copySkippedLabel:
    'Dönüştürülmeyen (atlanan, hata alan, seçilmeyen) tüm dosyaları da <span class="mono">output</span> klasörüne kopyala',
  close: "Kapat",
  startCount: (n) => `Başlat (${n})`,

  queueTitle: "Dönüştürme Kuyruğu",
  queueBadgeConverted: "Dönüştürüldü",
  queueBadgeSkipped: "Atlandı (Küçülmedi)",
  queueBadgeCancelled: "İptal Edildi",
  queueBadgeFailed: "Hata",
  queueStartErrorTitle: "Kuyruk Başlatılamadı",
  queueRunningTitle: "Güvenli Dönüştürme Kuyruğu Çalışıyor",
  queueProgressStats: (idx, total, conv, skip, fail, saved) =>
    `<strong>${idx}</strong> / ${total} dosya · Dönüştürülen: <strong>${conv}</strong> · Atlanan: <strong>${skip}</strong> · Hata: <strong>${fail}</strong> · Kazanç: <strong>${saved}</strong>`,
  queuePausedPct: (pct) => `Duraklatıldı (%${pct})`,
  queuePausedHint: "Kuyruk duraklatıldı — devam etmek için 'Devam Et' butonuna tıklayın.",
  queueConvertingFile: (f) => `Dönüştürülüyor: ${f}`,
  queueReportTitle: (c) => `Dönüştürme Raporu ${c ? "(İptal Edildi)" : "(Tamamlandı)"}`,
  queueRescanFolder: "Klasörü Yeniden Tara",
  kpiActualSavings: "Gerçekleşen Alan Kazancı",
  kpiActualSavingsSub: (pct, o, n) => `%${pct} tasarruf (${o} → ${n})`,
  kpiOutputIntegrity: "Output Klasörü Bütünlüğü",
  kpiOutputIntegritySub: (conv, skip, fail, copied) =>
    `${conv} dönüştürüldü · ${skip} küçülmedi · ${fail} hata${copied > 0 ? ` · ${copied} korundu` : ""}`,
  kpiExifTimestamps: "EXIF & Zaman Damgası",
  kpiExifVerified: (v, c) => `${v} / ${c} doğrulandı`,
  kpiExifAllOk: "Tüm metaveriler eksiksiz korundu",
  kpiExifWarnings: (n) => `${n} dosyada uyarı var`,
  colStatus: "Durum",
  colEncoder: "Kodlayıcı",
  colSizeSavings: "Boyut & Kazanç",
  colExifTime: "EXIF / Zaman",
  colBackupNote: "Yedek / Açıklama",
  emptyQueueTitle: "Aktif Dönüştürme Kuyruğu Yok",
  emptyQueueDesc:
    "Klasör Denetimi ekranında taranan dosyaları işaretleyip <strong>Dönüştür</strong> butonuna tıkladığınızda canlı ilerleme ve EXIF doğrulama raporu burada görünür.",
  goToFolderAudit: "Klasör Denetimine Git",

  singlePathPlaceholder: "Analiz edilecek video veya fotoğraf yolu...",
  pickFile: "Dosya Seç",
  analyzing: "Analiz Ediliyor...",
  analyze: "Analiz Et",
  emptySingleTitle: "Tekil Medya Dosyası Analizi",
  emptySingleDesc:
    "Bir video veya fotoğraf seçin ya da pencereye sürükleyin; BPP, piksel yoğunluğu, bit hızı ve EXIF etiketlerini salt okunur inceleyin.",
  recommendedTarget: (target) => `Önerilen hedef: ${target}`,
  estSavingsLabel: "Tahmini Kazanç",
  savingsPctSub: (pct) => `%${pct} tasarruf`,

  settingsTitle: "Motorlar & Sistem Ayarları",
  rescanEngines: "Motorları Yeniden Tara",
  appearanceAndTheme: "Görünüm & Tema",
  themeAriaLabel: "Tema seçimi",
  themeSystem: "Sistem",
  themeLight: "Açık",
  themeDark: "Koyu",
  themeHint:
    "<strong>Sistem</strong> seçildiğinde ByteDiet, Windows / macOS / Linux işletim sisteminizin açık veya koyu tema tercihini otomatik olarak takip eder.",
  languageSectionTitle: "Dil / Language",
  languageAriaLabel: "Dil seçimi",
  languageSystem: "Sistem",
  languageHint: (resolvedLabel) =>
    `<strong>Sistem</strong> seçildiğinde ByteDiet işletim sisteminizin dilini takip eder (şu an: <strong>${resolvedLabel}</strong>; Türkçe dışındaki dillerde İngilizce kullanılır).`,
  enginesAndGpuTitle: "Medya Motorları ve GPU Durumu",
  engineStatusReady: "Hazır",
  engineStatusMissing: "Eksik",
  engineSourceLabel: (s) => `Kaynak: ${s}`,
  engineNotFound: "Sistemde bulunamadı",
  engineFfmpegSub: "Video dönüştürme motoru",
  engineFfprobeSub: "Video BPP ve akış analizi",
  engineMagickSub: "Fotoğraf analizi ve sıkıştırma",
  quickInstallTitle: (p) =>
    p === "windows"
      ? "Hızlı Kurulum Komutları (Windows)"
      : p === "macos"
        ? "Hızlı Kurulum Komutları (macOS — Homebrew)"
        : "Hızlı Kurulum Komutları (Linux)",
  videoEngineLabel: "Video motoru:",
  photoEngineLabel: "Fotoğraf motoru:",
  verifiedGpusLabel: (n) => `Doğrulanmış GPU Donanım Hızlandırıcılar (${n})`,
  noGpusHint: "Doğrulanmış GPU kodlayıcı bulunamadı — videolarda CPU kodlama kullanılacak.",
  reasonPrefix: "Sebep:",
  solutionPrefix: "Çözüm:",
  heicActiveTitle: "HEIC / HEIF Desteği Aktif",
  heicActiveDesc: "ImageMagick HEIC okuma ve yazma desteği doğrulandı.",
  customPathsTitle: "Özel Araç Yolları",
  ffmpegPathLabel: "FFmpeg Yolu (boş bırakılırsa otomatik aranır)",
  ffprobePathLabel: "FFprobe Yolu (boş bırakılırsa FFmpeg klasörü ve PATH taranır)",
  magickPathLabel: "ImageMagick (magick) Yolu (boş bırakılırsa otomatik aranır)",
  browse: "Gözat",
  saveAndRescan: "Kaydet ve Yeniden Tara",
  searchedLocations: (n) => `Aranan sistem konumları (${n})`,
  examplePrefix: "Örn:",
};

const en: Translations = {
  appTitle: "ByteDiet — Smart Media Auditor",
  brandSub: "Smart Media Auditor",

  unknown: "Unknown",
  rootFolder: "(root folder)",
  percent: (v) => `${v}%`,

  navAriaLabel: "Main Navigation",
  navWorkspace: "Workspace",
  navFolder: "Folder Audit",
  navSingle: "Single File",
  navQueue: "Conversion Queue",
  navSystem: "System",
  navSettings: "Engines & Settings",
  bloatedCountTitle: "Bloated file count",
  engineStatusTitle: "View engine and GPU status",

  engineChecking: "Checking engines...",
  engineCheckingSub: "FFmpeg, ImageMagick & GPU",
  engineMissing: (m) => `Missing: ${m}`,
  engineMissingSub: "Check tool paths in settings",
  engineReadyHeicWarn: "Engines Ready (HEIC Warning)",
  engineAllReady: "All Engines Ready",
  engineGpuActive: (n) => `${n} GPU encoder${n === 1 ? "" : "s"} active`,
  engineCpuMode: "CPU encoding mode",

  statusOpenEngineSettings: "Open engine & GPU settings",
  statusOpenOptions: "Open conversion options",
  statusProfileGpu: (v) => `Fast GPU (${v})`,
  statusProfileCpu: "Max Compression (CPU)",
  statusVendorAuto: "Auto",
  statusSelectedSummary: (sel, total, sav, pct) =>
    `Selected: <strong>${sel}</strong> / ${total} · Savings: <strong>${sav}</strong> (${pct}%)`,
  statusThemeSystem: "Theme: System",
  statusThemeLight: "Theme: Light",
  statusThemeDark: "Theme: Dark",
  statusThemeTitle: "Switch theme (System / Light / Dark)",

  dragTitle: "Drop Folder or File",
  dragDesc: "Drop a folder for parallel audit, or a single file for individual inspection.",

  errCheckFfmpeg: (e) => `Failed to check tool status: ${e}`,
  errSaveSettings: (e) => `Failed to save settings: ${e}`,
  dialogPickFfmpeg: "Select ffmpeg (Video Engine)",
  dialogPickFfprobe: "Select ffprobe (Video Analyzer)",
  dialogPickMagick: "Select magick (ImageMagick Photo Engine)",
  dialogExecutableFilter: "Executable File",
  dialogPickFolder: "Select Media Folder to Audit",
  dialogPickMedia: "Select Media File to Analyze",
  dialogMediaFilter: "Videos & Photos",
  errNoFolderPath: "Please select or enter a folder path to scan.",
  errNoFilePath: "Please select or enter a file path first.",
  errNoSelectedItems: "Please select at least one file to convert.",
  scanScanningFiles: "Scanning files...",
  scanStartingAnalysis: "Starting analysis...",
  queueStarting: "Starting queue...",
  cancelling: "Cancelling...",
  cancel: "Cancel",
  pause: "Pause",
  resume: "Resume",

  folderPathPlaceholder: "Select or paste a folder path...",
  pickFolder: "Pick Folder",
  scanning: "Scanning...",
  scan: "Scan",
  subfoldersLabel: "Subfolders",
  subfoldersTitle: "Include subfolders (_yedek and output are skipped automatically)",
  optionsBtn: "Options",
  optionsBtnTitle: "Compression, GPU, backup, and output settings",
  converting: "Converting...",
  convertCount: (n) => `Convert (${n})`,
  scanProgressStats: (p, total, b) =>
    `<strong>${p}</strong> / ${total} files analyzed · <strong>${b}</strong> bloated found`,
  scanProcessingFile: (f) => `Processing: ${f}`,
  emptyFolderTitle: "Select a Media Folder to Audit",
  emptyFolderDesc:
    "ByteDiet scans your folder read-only, measures video BPP and photo pixel density, and reports only genuinely oversized files.",
  emptySingleTest: "Single File Test",
  emptyDragHint: "Or drag and drop a folder directly onto the window · Shortcut: <kbd>Ctrl+O</kbd>",

  kpiScannedMedia: (c) => `Scanned Media ${c ? "(Partial)" : ""}`,
  kpiFilesCount: (n) => `${n} file${n === 1 ? "" : "s"}`,
  kpiScannedSub: (v, p, s) => `${v} video${v === 1 ? "" : "s"} · ${p} photo${p === 1 ? "" : "s"} · ${s}s`,
  kpiBloated: "Bloated / Inefficient",
  kpiEfficientSub: (n) => `${n} file${n === 1 ? "" : "s"} already efficient`,
  kpiSelectedFiles: "Selected Files",
  kpiEstSavings: "Est. Space Savings",
  kpiEstSavingsSub: (pct) => `${pct}% savings on selected`,

  searchPlaceholder: "Search files... (Ctrl+F)",
  filterAriaLabel: "Filter",
  filterAll: (n) => `All (${n})`,
  filterBloated: (n) => `Bloated (${n})`,
  filterEfficient: (n) => `Efficient (${n})`,
  filterVideo: (n) => `Videos (${n})`,
  filterPhoto: (n) => `Photos (${n})`,
  sortAriaLabel: "Sort",
  sortSavings: "Sort: Savings",
  sortSize: "Sort: Size",
  sortDensity: "Sort: Density",
  sortName: "Sort: Name",
  selectBloated: "Select Bloated",
  selectAll: "All",
  selectNone: "Clear",
  bulkVideoTitle: "Set target codec for all videos",
  bulkVideoPlaceholder: "Video Target...",
  bulkVideoCustom: "Video: Custom",
  bulkVideoSame: "Video: Original Codec",
  bulkPhotoTitle: "Set target format for all photos",
  bulkPhotoPlaceholder: "Photo Target...",
  bulkPhotoCustom: "Photo: Custom",
  bulkPhotoSame: "Photo: Original Format",
  noMatchingFiles: "No files match the current filter criteria.",
  selectVisibleTitle: "Select/Deselect Visible",
  colFile: "File",
  colSpecs: "Specs",
  colDensity: "Density / BPP",
  colDiagnosis: "Verdict",
  colTarget: "Target",
  colSizeEst: "Size → Est.",
  thresholdPrefix: (v) => `Threshold ${v}`,
  kindVideoBadge: "VIDEO",
  kindPhotoBadge: "PHOTO",
  kindVideo: "Video",
  kindPhoto: "Photo",
  noChange: "No change",
  unreadableFiles: (n, copy) =>
    `Unreadable / errored files (${n})${copy ? " — will be copied to output as-is" : ""}`,
  otherFiles: (n, copy) =>
    `Non-media files (${n})${copy ? " — will be copied to output as-is" : ""}`,
  andMoreFiles: (n) => `... and ${n} more file${n === 1 ? "" : "s"}`,

  inspectorAriaLabel: "File Inspector Panel",
  closeShortcutTitle: "Close (Esc)",
  currentSize: "Current Size",
  estNewSize: "Estimated New Size",
  targetFormatCodec: "Target Format / Codec",
  recommendedSuffix: " ★ Recommended",
  inspectorFooterHint: "Navigate rows: <kbd>↑</kbd> <kbd>↓</kbd> · Close: <kbd>Esc</kbd>",
  bppFormulaTitle: "BPP Threshold Calculation",
  bppFormulaDetail: (tier, base, factor, fps, finalTh) =>
    `${tier} (base <span class="mono">${base}</span>) × FPS factor <span class="mono">${factor}</span> (@ ${fps} FPS) = <strong class="mono">${finalTh}</strong>`,
  metaColTag: "Tag",
  metaColValue: "Value",
  metaColSource: "Source",
  metaNoTags: "No extra EXIF or container tags found (file timestamps will still be preserved).",
  kvResolutionCodec: "Resolution & Codec",
  kvBppThreshold: "BPP / Threshold",
  kvFpsBitrate: "FPS & Bitrate",
  kvDensityThreshold: "Density / Threshold",
  kvAlpha: "Transparency (Alpha)",
  kvAlphaYes: "Yes",
  kvAlphaNo: "No",
  kvPixelFormat: (f) => `Pixel: ${f}`,
  kvExifTime: "EXIF & Time",
  kvExifCount: (n) => `${n} tag${n === 1 ? "" : "s"}`,
  recommendationPrefix: "Recommendation:",
  filePathAndTimestamps: "File Path & Timestamps",
  timestampsLine: (c, m) => `Created: ${c} · Modified: ${m}`,
  exifAndContainerTags: (n) => `EXIF & Container Tags (${n})`,

  optionsTitle: "Conversion Options",
  compressionProfile: "Compression Profile",
  profileFastGpu: (hasGpu) => `Fast Mode — GPU ${hasGpu ? "(Recommended)" : "(No GPU Found)"}`,
  profileMaxCpu: "Maximum Compression — CPU",
  profileFastGpuHint:
    "Converts much faster using hardware acceleration; ideal speed-to-size balance for everyday use.",
  profileMaxCpuHint:
    "Targets the smallest possible file size; noticeably slower than GPU mode.",
  gpuVendorLabel: "GPU Vendor",
  gpuVendorAuto: "Auto (Fastest GPU)",
  activeEncoderTitle: "Active Encoder",
  origSafetyLabel: "Original File Safety",
  backupKeep: "Keep Originals in Place (Safest)",
  backupFolder: "Move to _yedek Folder",
  backupTrash: "Move to System Trash",
  backupHint:
    "Original files are never permanently deleted; if the output isn't smaller, it is discarded immediately.",
  outputLayoutLabel: "Output Folder Layout",
  outputPreserve: "Preserve existing folder structure",
  outputFlatten: "Flatten everything into one folder",
  outputPreserveHint: "Subfolder hierarchy is mirrored cleanly inside output/.",
  outputFlattenHint:
    "All files are placed directly inside output/ with collision-safe (_1, _2) naming.",
  copySkippedLabel:
    'Also copy all unconverted (skipped, failed, unselected) files into the <span class="mono">output</span> folder',
  close: "Close",
  startCount: (n) => `Start (${n})`,

  queueTitle: "Conversion Queue",
  queueBadgeConverted: "Converted",
  queueBadgeSkipped: "Skipped (Not Smaller)",
  queueBadgeCancelled: "Cancelled",
  queueBadgeFailed: "Failed",
  queueStartErrorTitle: "Queue Could Not Start",
  queueRunningTitle: "Safe Conversion Queue Running",
  queueProgressStats: (idx, total, conv, skip, fail, saved) =>
    `<strong>${idx}</strong> / ${total} files · Converted: <strong>${conv}</strong> · Skipped: <strong>${skip}</strong> · Failed: <strong>${fail}</strong> · Saved: <strong>${saved}</strong>`,
  queuePausedPct: (pct) => `Paused (${pct}%)`,
  queuePausedHint: "Queue paused — click 'Resume' to continue.",
  queueConvertingFile: (f) => `Converting: ${f}`,
  queueReportTitle: (c) => `Conversion Report ${c ? "(Cancelled)" : "(Completed)"}`,
  queueRescanFolder: "Rescan Folder",
  kpiActualSavings: "Actual Space Saved",
  kpiActualSavingsSub: (pct, o, n) => `${pct}% saved (${o} → ${n})`,
  kpiOutputIntegrity: "Output Folder Integrity",
  kpiOutputIntegritySub: (conv, skip, fail, copied) =>
    `${conv} converted · ${skip} not smaller · ${fail} failed${copied > 0 ? ` · ${copied} preserved` : ""}`,
  kpiExifTimestamps: "EXIF & Timestamps",
  kpiExifVerified: (v, c) => `${v} / ${c} verified`,
  kpiExifAllOk: "All metadata preserved intact",
  kpiExifWarnings: (n) => `${n} file${n === 1 ? "" : "s"} with warnings`,
  colStatus: "Status",
  colEncoder: "Encoder",
  colSizeSavings: "Size & Savings",
  colExifTime: "EXIF / Time",
  colBackupNote: "Backup / Details",
  emptyQueueTitle: "No Active Conversion Queue",
  emptyQueueDesc:
    "Select scanned files in Folder Audit and click <strong>Convert</strong> to view live progress and EXIF verification here.",
  goToFolderAudit: "Go to Folder Audit",

  singlePathPlaceholder: "Path to a video or photo file to analyze...",
  pickFile: "Pick File",
  analyzing: "Analyzing...",
  analyze: "Analyze",
  emptySingleTitle: "Single Media File Analysis",
  emptySingleDesc:
    "Pick a video or photo or drag it onto the window to inspect BPP, pixel density, bitrate, and EXIF tags read-only.",
  recommendedTarget: (target) => `Recommended target: ${target}`,
  estSavingsLabel: "Est. Savings",
  savingsPctSub: (pct) => `${pct}% savings`,

  settingsTitle: "Engines & System Settings",
  rescanEngines: "Rescan Engines",
  appearanceAndTheme: "Appearance & Theme",
  themeAriaLabel: "Theme selection",
  themeSystem: "System",
  themeLight: "Light",
  themeDark: "Dark",
  themeHint:
    "When <strong>System</strong> is selected, ByteDiet automatically follows your Windows / macOS / Linux light or dark theme preference.",
  languageSectionTitle: "Language / Dil",
  languageAriaLabel: "Language selection",
  languageSystem: "System",
  languageHint: (resolvedLabel) =>
    `When <strong>System</strong> is selected, ByteDiet follows your OS language (currently: <strong>${resolvedLabel}</strong>; falls back to English for other languages).`,
  enginesAndGpuTitle: "Media Engines & GPU Status",
  engineStatusReady: "Ready",
  engineStatusMissing: "Missing",
  engineSourceLabel: (s) => `Source: ${s}`,
  engineNotFound: "Not found on system",
  engineFfmpegSub: "Video conversion engine",
  engineFfprobeSub: "Video BPP & stream analysis",
  engineMagickSub: "Photo analysis & compression",
  quickInstallTitle: (p) =>
    p === "windows"
      ? "Quick Install Commands (Windows)"
      : p === "macos"
        ? "Quick Install Commands (macOS — Homebrew)"
        : "Quick Install Commands (Linux)",
  videoEngineLabel: "Video engine:",
  photoEngineLabel: "Photo engine:",
  verifiedGpusLabel: (n) => `Verified GPU Hardware Accelerators (${n})`,
  noGpusHint: "No verified GPU encoders found — CPU encoding will be used for videos.",
  reasonPrefix: "Reason:",
  solutionPrefix: "Solution:",
  heicActiveTitle: "HEIC / HEIF Support Active",
  heicActiveDesc: "ImageMagick HEIC read and write support verified.",
  customPathsTitle: "Custom Tool Paths",
  ffmpegPathLabel: "FFmpeg Path (leave blank for auto-detection)",
  ffprobePathLabel: "FFprobe Path (leave blank to search FFmpeg folder & PATH)",
  magickPathLabel: "ImageMagick (magick) Path (leave blank for auto-detection)",
  browse: "Browse",
  saveAndRescan: "Save & Rescan",
  searchedLocations: (n) => `Searched system locations (${n})`,
  examplePrefix: "e.g.",
};

const DICTIONARIES: Record<ResolvedLanguage, Translations> = { tr, en };

let currentResolvedLang: ResolvedLanguage = resolveLanguage(loadSavedLanguage());

export function setActiveResolvedLanguage(lang: ResolvedLanguage): void {
  currentResolvedLang = lang;
  if (typeof document !== "undefined") {
    document.documentElement.lang = lang;
    document.title = DICTIONARIES[lang].appTitle;
  }
}

export function getActiveLanguage(): ResolvedLanguage {
  return currentResolvedLang;
}

export function getActiveLocale(): string {
  return currentResolvedLang === "tr" ? "tr-TR" : "en-US";
}

export function t(): Translations {
  return DICTIONARIES[currentResolvedLang];
}

// --- Localized formatters for structured backend DTO fields ---

export function localizeDiagnosis(item: MediaAnalysisReport): {
  label: string;
  reason: string;
  recommendation: string;
} {
  if (currentResolvedLang === "tr") {
    return {
      label: item.diagnosisLabel,
      reason: item.reason,
      recommendation: item.recommendation,
    };
  }

  if (item.kind === "video") {
    const bpp = item.bpp ?? 0;
    const th = item.bppParameters?.finalThresholdBpp ?? 0.12;
    const fps = item.bppParameters?.fpsUsed ?? item.fps ?? 30;
    if (item.isBloated) {
      return {
        label: "Bloated / High Density",
        reason: `BPP (${bpp.toFixed(4)}) exceeds the ${item.width}×${item.height} @ ${fps.toFixed(1)} FPS threshold (${th.toFixed(4)}).`,
        recommendation: `Re-encoding with ${item.defaultTarget.toUpperCase()} is recommended to reclaim space without visible quality loss.`,
      };
    }
    return {
      label: "Efficient",
      reason: `BPP (${bpp.toFixed(4)}) is within the ${item.width}×${item.height} @ ${fps.toFixed(1)} FPS threshold (${th.toFixed(4)}).`,
      recommendation: "No conversion needed; already efficiently compressed.",
    };
  }

  const bppix = item.bytesPerPixel ?? 0;
  const th = item.densityThreshold ?? 0.55;
  if (item.isBloated) {
    return {
      label: "Bloated / High Density",
      reason: `Pixel density (${bppix.toFixed(3)} B/px) exceeds the ${item.codec} threshold (${th.toFixed(2)} B/px)${item.hasAlpha ? " (with alpha)" : ""}.`,
      recommendation: `Converting to ${item.defaultTarget.toUpperCase()} is recommended while preserving full resolution and EXIF metadata.`,
    };
  }
  return {
    label: "Efficient",
    reason: `Pixel density (${bppix.toFixed(3)} B/px) is within the ${item.codec} threshold (${th.toFixed(2)} B/px).`,
    recommendation: "No conversion needed; already well-optimized.",
  };
}

export function localizeTargetOptionLabel(
  item: MediaAnalysisReport,
  opt: TargetOption
): string {
  if (currentResolvedLang === "tr") return opt.label;
  const codec = item.codec.toLowerCase();
  const ext = item.extension.toLowerCase();

  if (item.kind === "video") {
    if (opt.id === "h264") {
      return codec.includes("264") || codec === "avc"
        ? "H.264 (Same Codec — Efficient)"
        : "H.264 (High Compatibility)";
    }
    if (opt.id === "hevc") {
      return codec.includes("265") || codec.includes("hevc")
        ? "H.265 / HEVC (Same Codec — Efficient)"
        : "H.265 / HEVC (Balanced)";
    }
    if (opt.id === "av1") {
      return codec.includes("av1")
        ? "AV1 (Same Codec — Efficient)"
        : "AV1 (Smallest Size)";
    }
  } else {
    if (opt.id === "jpg") {
      return ext === "jpg" || ext === "jpeg"
        ? "JPG (Same Format — Optimized)"
        : "JPG (Universal Compatibility)";
    }
    if (opt.id === "webp") {
      return ext === "webp"
        ? "WebP (Same Format — Optimized)"
        : "WebP (Balanced & Fast)";
    }
    if (opt.id === "avif") {
      return ext === "avif"
        ? "AVIF (Same Format — Optimized)"
        : "AVIF (Smallest Size)";
    }
    if (opt.id === "heic") {
      return ext === "heic" || ext === "heif"
        ? "HEIC (Same Format — Optimized)"
        : "HEIC (Apple Ecosystem)";
    }
  }
  return opt.label;
}

export function localizeResolutionTier(tier: string): string {
  if (currentResolvedLang === "tr") return tier;
  if (tier.includes("720p")) return "≤ 720p (HD)";
  if (tier.includes("1080p")) return "1080p (Full HD)";
  if (tier.includes("1440p")) return "1440p (2K/QHD)";
  if (tier.includes("4K")) return "≥ 4K (UHD)";
  return tier;
}

export function localizeBitrateSource(source: string | null): string {
  if (!source) return "";
  if (currentResolvedLang === "tr") return source;
  if (source === "Video Akışı") return "Video Stream";
  if (source === "Konteyner Geneli") return "Container Overall";
  if (source.includes("Dosya Boyutu")) return "Estimated from File Size";
  return source;
}

export function localizeHeicSupport(
  heic: HeicSupportInfo,
  platform: AppPlatform
): { title: string; reason: string; solution: string } {
  if (currentResolvedLang === "tr") {
    return { title: heic.title, reason: heic.reason, solution: heic.solution };
  }

  const bin = platform === "windows" ? "magick.exe" : "magick";
  const installCmd =
    platform === "windows"
      ? "winget install ImageMagick.ImageMagick"
      : platform === "macos"
        ? "brew install imagemagick"
        : "sudo apt install imagemagick";

  if (!heic.canDecode && !heic.canEncode && heic.title.includes("Bulunamadı")) {
    return {
      title: "Photo Engine (ImageMagick) Not Found",
      reason: `ImageMagick (${bin}) is required for photo analysis and conversion (especially tiled .heic/.heif and WebP).`,
      solution: `Install it via "${installCmd}" or set the ${bin} path in Settings.`,
    };
  }
  if (!heic.canDecode) {
    return {
      title: "HEIC / HEIF Decode Support Missing (ImageMagick)",
      reason: "Your installed ImageMagick build does not include libheif (HEIC/HEIF) support.",
      solution: `Install a newer ImageMagick build: ${installCmd}`,
    };
  }
  if (!heic.canEncode) {
    return {
      title: "HEIC / HEIF Status: Decode Ready, HEIC Encode Disabled",
      reason:
        "Your ImageMagick (libheif) installation can decode tiled .heic/.heif photos at full resolution and convert them to WebP, AVIF, or JPG, but writing new .heic files (r--) is disabled in this build.",
      solution:
        "Choose WebP, AVIF, or JPG as the target format for HEIC/HEIF photos. Any unconverted originals are safely preserved in the output folder.",
    };
  }
  return {
    title: "HEIC / HEIF Fully Supported (ImageMagick)",
    reason: "Your ImageMagick installation supports both reading and writing HEIC/HEIF files.",
    solution: "No action needed.",
  };
}

export function localizeBinarySource(source: string): string {
  if (currentResolvedLang === "tr") return source;
  if (source === "Özel Yol (Ayarlar)") return "Custom Path (Settings)";
  if (source === "Sistem PATH") return "System PATH";
  if (source === "FFmpeg Klasörü") return "FFmpeg Directory";
  if (source === "Standart Kurulum Dizini") return "Standard Install Directory";
  if (source === "Bulunamadı") return "Not Found";
  return source;
}

export function localizeMetadataDetails(report: MetadataVerificationReport): string {
  if (currentResolvedLang === "tr") return report.details;
  const tsPart = report.timestampsPreserved ? "Timestamps OK" : "Timestamps mismatch";
  if (report.sourceExifTags === 0) {
    return `${tsPart} · No source EXIF`;
  }
  const exifPart = report.exifPreserved
    ? `EXIF OK (${report.outputExifTags}/${report.sourceExifTags})`
    : `EXIF warning (${report.outputExifTags}/${report.sourceExifTags})`;
  return `${tsPart} · ${exifPart}`;
}
