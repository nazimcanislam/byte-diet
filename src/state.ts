import {
  getActiveLocale,
  loadSavedLanguage,
  resolveLanguage,
  saveLanguageMode,
  setActiveResolvedLanguage,
  t,
  type LanguageMode,
} from "./i18n";
import type {
  AppPlatform,
  ConversionQueueSummary,
  FfmpegStatusReport,
  FolderScanReport,
  MediaAnalysisReport,
  QueueProgressEvent,
  TargetOption,
} from "./types";

export type { LanguageMode };

export function getCurrentPlatform(): AppPlatform {
  const reported = state.ffmpegReport?.platform;
  if (reported === "windows" || reported === "macos" || reported === "linux") {
    return reported;
  }
  const ua = (typeof navigator !== "undefined" ? `${navigator.userAgent} ${navigator.platform}` : "").toLowerCase();
  if (ua.includes("mac")) return "macos";
  if (ua.includes("win")) return "windows";
  return "linux";
}

export type ActiveView = "folder" | "single" | "queue" | "settings";
export type RightDrawer = "none" | "inspector" | "options";
export type FilterKind = "all" | "bloated" | "efficient" | "video" | "photo";
export type SortBy = "savings" | "size" | "density" | "name";
export type ThemeMode = "system" | "light" | "dark";
export type CompressionProfile = "fast_gpu" | "max_cpu";
export type BackupMode = "keep_originals" | "backup_folder" | "trash";
export type OutputMode = "preserve_structure" | "flatten";

export const MEDIA_EXTENSIONS = [
  "mp4",
  "mkv",
  "mov",
  "qt",
  "avi",
  "webm",
  "m4v",
  "ts",
  "mts",
  "m2ts",
  "wmv",
  "asf",
  "flv",
  "f4v",
  "3gp",
  "3g2",
  "mpg",
  "mpeg",
  "mpe",
  "m2v",
  "vob",
  "ogv",
  "rm",
  "rmvb",
  "divx",
  "xvid",
  "mxf",
  "mod",
  "tod",
  "dv",
  "wtv",
  "gif",
  "jpg",
  "jpeg",
  "jpe",
  "jfif",
  "png",
  "webp",
  "bmp",
  "tiff",
  "tif",
  "heic",
  "heif",
  "avif",
  "jp2",
  "j2k",
  "jxl",
  "tga",
  "ppm",
  "pgm",
  "pbm",
  "pnm",
  "qoi",
];

const THEME_STORAGE_KEY = "bytediet-theme";

function loadSavedTheme(): ThemeMode {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === "light" || val === "dark" || val === "system") return val;
  } catch {
    // localStorage erişilemezse sistem varsayılanı
  }
  return "system";
}

export interface ScanProgressState {
  processed: number;
  total: number;
  currentFile: string;
  bloatedCount: number;
}

export const state = {
  // Navigasyon & Görünüm
  activeView: "folder" as ActiveView,
  rightDrawer: "none" as RightDrawer,
  themeMode: loadSavedTheme(),
  languageMode: loadSavedLanguage(),
  isDragging: false,

  // Motor & Sistem
  ffmpegReport: null as FfmpegStatusReport | null,
  isCheckingFfmpeg: true,
  settingsError: null as string | null,

  // Klasör Tarama
  folderPathInput: "",
  includeSubfolders: true,
  isScanning: false,
  isCancellingScan: false,
  scanProgress: null as ScanProgressState | null,
  scanReport: null as FolderScanReport | null,
  scanError: null as string | null,

  // Tablo Seçimleri & Filtreler
  selectedMap: new Map<string, boolean>(),
  targetMap: new Map<string, string>(),
  bulkVideoTarget: "",
  bulkPhotoTarget: "",
  filterKind: "all" as FilterKind,
  searchQuery: "",
  sortBy: "savings" as SortBy,
  inspectedItemPath: null as string | null,

  // Dönüştürme Ayarları
  compressionProfile: "fast_gpu" as CompressionProfile,
  selectedGpuVendor: "auto",
  backupMode: "keep_originals" as BackupMode,
  outputMode: "preserve_structure" as OutputMode,
  copySkippedToOutput: true,

  // Dönüştürme Kuyruğu
  isConverting: false,
  isQueuePaused: false,
  isCancellingQueue: false,
  queueProgress: null as QueueProgressEvent | null,
  queueSummary: null as ConversionQueueSummary | null,
  queueError: null as string | null,

  // Tekil Dosya Analizi
  selectedFilePath: "",
  isAnalyzingSingle: false,
  singleReport: null as MediaAnalysisReport | null,
  singleError: null as string | null,
};

export function applyLanguage(mode: LanguageMode) {
  state.languageMode = mode;
  saveLanguageMode(mode);
  setActiveResolvedLanguage(resolveLanguage(mode));
}

export function applyTheme(mode: ThemeMode) {
  state.themeMode = mode;
  const root = document.documentElement;
  if (mode === "system") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", mode);
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Yoksay
  }
}

export function getSelectedTargetOption(item: MediaAnalysisReport): TargetOption | undefined {
  const chosenId = state.targetMap.get(item.filePath) ?? item.defaultTarget;
  return item.targetOptions.find((o) => o.id === chosenId) ?? item.targetOptions[0];
}

export function getItemEstimatedNewBytes(item: MediaAnalysisReport): number {
  const opt = getSelectedTargetOption(item);
  if (!opt) return item.estimatedNewBytes;
  return state.compressionProfile === "fast_gpu"
    ? opt.estimatedNewBytesGpu
    : opt.estimatedNewBytesCpu;
}

export function getGpuVendorGroups(): Array<{ vendor: string; encoders: string[] }> {
  const map = new Map<string, string[]>();
  for (const hw of state.ffmpegReport?.hardwareAccelerators ?? []) {
    const list = map.get(hw.vendor) ?? [];
    list.push(hw.encoder);
    map.set(hw.vendor, list);
  }
  return Array.from(map.entries()).map(([vendor, encoders]) => ({ vendor, encoders }));
}

export function getFilteredSortedItems(): MediaAnalysisReport[] {
  if (!state.scanReport) return [];
  const locale = getActiveLocale();
  const q = state.searchQuery.trim().toLocaleLowerCase(locale);
  const filtered = state.scanReport.items.filter((item) => {
    if (state.filterKind === "bloated" && !item.isBloated) return false;
    if (state.filterKind === "efficient" && item.isBloated) return false;
    if (state.filterKind === "video" && item.kind !== "video") return false;
    if (state.filterKind === "photo" && item.kind !== "photo") return false;
    if (q && !item.fileName.toLocaleLowerCase(locale).includes(q)) return false;
    return true;
  });

  filtered.sort((a, b) => {
    if (state.sortBy === "savings") {
      const savA = a.sizeBytes - getItemEstimatedNewBytes(a);
      const savB = b.sizeBytes - getItemEstimatedNewBytes(b);
      return savB - savA;
    }
    if (state.sortBy === "size") {
      return b.sizeBytes - a.sizeBytes;
    }
    if (state.sortBy === "density") {
      const valA = a.bpp ?? a.bytesPerPixel ?? 0;
      const valB = b.bpp ?? b.bytesPerPixel ?? 0;
      return valB - valA;
    }
    return a.fileName.localeCompare(b.fileName, locale);
  });

  return filtered;
}

export function getSelectionTotals() {
  let selectedCount = 0;
  let selectedOrigBytes = 0;
  let selectedNewBytes = 0;

  if (state.scanReport) {
    for (const item of state.scanReport.items) {
      if (state.selectedMap.get(item.filePath)) {
        selectedCount++;
        selectedOrigBytes += item.sizeBytes;
        selectedNewBytes += getItemEstimatedNewBytes(item);
      }
    }
  }

  const selectedSavingsBytes = Math.max(0, selectedOrigBytes - selectedNewBytes);
  const selectedSavingsPct =
    selectedOrigBytes > 0 ? (selectedSavingsBytes / selectedOrigBytes) * 100 : 0;

  return {
    selectedCount,
    selectedOrigBytes,
    selectedNewBytes,
    selectedSavingsBytes,
    selectedSavingsPct,
  };
}

export function applyBulkTarget(kind: "video" | "photo", mode: string) {
  if (!state.scanReport || !mode || mode === "custom") return;
  if (kind === "video") {
    state.bulkVideoTarget = mode;
  } else {
    state.bulkPhotoTarget = mode;
  }
  for (const item of state.scanReport.items) {
    if (item.kind !== kind) continue;
    if (mode === "same") {
      state.targetMap.set(item.filePath, item.defaultTarget);
    } else {
      const hasOpt = item.targetOptions.some((o) => o.id === mode);
      if (hasOpt) state.targetMap.set(item.filePath, mode);
    }
  }
}

export function getEngineHealth() {
  const tr = t();
  if (state.isCheckingFfmpeg && !state.ffmpegReport) {
    return {
      level: "loading" as const,
      videoReady: false,
      photoReady: false,
      anyReady: false,
      allReady: false,
      hasHeicWarning: false,
      gpuCount: 0,
      label: tr.engineChecking,
      sub: tr.engineCheckingSub,
    };
  }

  const videoReady = Boolean(state.ffmpegReport?.ffmpeg.found && state.ffmpegReport?.ffprobe.found);
  const photoReady = Boolean(state.ffmpegReport?.magick.found);
  const allReady = videoReady && photoReady;
  const anyReady = Boolean(state.ffmpegReport?.ffprobe.found || state.ffmpegReport?.magick.found);
  const hasHeicWarning = Boolean(state.ffmpegReport?.heicSupport?.hasWarning);
  const gpuCount = state.ffmpegReport?.hardwareAccelerators.length ?? 0;

  if (!allReady) {
    const missing: string[] = [];
    if (!videoReady) missing.push("FFmpeg");
    if (!photoReady) missing.push("ImageMagick");
    return {
      level: "err" as const,
      videoReady,
      photoReady,
      anyReady,
      allReady,
      hasHeicWarning,
      gpuCount,
      label: tr.engineMissing(missing.join(", ")),
      sub: tr.engineMissingSub,
    };
  }

  if (hasHeicWarning) {
    return {
      level: "warn" as const,
      videoReady,
      photoReady,
      anyReady,
      allReady,
      hasHeicWarning,
      gpuCount,
      label: tr.engineReadyHeicWarn,
      sub: gpuCount > 0 ? tr.engineGpuActive(gpuCount) : tr.engineCpuMode,
    };
  }

  return {
    level: "ok" as const,
    videoReady,
    photoReady,
    anyReady,
    allReady,
    hasHeicWarning,
    gpuCount,
    label: tr.engineAllReady,
    sub: gpuCount > 0 ? tr.engineGpuActive(gpuCount) : tr.engineCpuMode,
  };
}
