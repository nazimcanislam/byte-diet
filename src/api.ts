import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { getCurrentPlatform, MEDIA_EXTENSIONS, state } from "./state";
import type {
  ConversionQueueSummary,
  FfmpegStatusReport,
  FolderScanReport,
  MediaAnalysisReport,
  QueueItemInput,
} from "./types";

type RenderCallback = () => void;

export async function refreshFfmpegStatus(onUpdate: RenderCallback) {
  state.isCheckingFfmpeg = true;
  state.settingsError = null;
  onUpdate();
  try {
    state.ffmpegReport = await invoke<FfmpegStatusReport>("check_ffmpeg_status");
    if (state.ffmpegReport.hardwareAccelerators.length === 0) {
      state.compressionProfile = "max_cpu";
    }
  } catch (err) {
    state.ffmpegReport = null;
    state.settingsError = `Araç durumu kontrol edilemedi: ${String(err)}`;
  } finally {
    state.isCheckingFfmpeg = false;
    onUpdate();
  }
}

export async function saveBinaryPaths(
  ffmpegInput: string,
  ffprobeInput: string,
  magickInput: string,
  onUpdate: RenderCallback
) {
  state.isCheckingFfmpeg = true;
  state.settingsError = null;
  onUpdate();
  try {
    state.ffmpegReport = await invoke<FfmpegStatusReport>("save_ffmpeg_paths", {
      ffmpegPath: ffmpegInput.trim() || null,
      ffprobePath: ffprobeInput.trim() || null,
      magickPath: magickInput.trim() || null,
    });
    if (state.ffmpegReport.hardwareAccelerators.length === 0) {
      state.compressionProfile = "max_cpu";
    }
  } catch (err) {
    state.settingsError = `Ayarlar kaydedilemedi: ${String(err)}`;
  } finally {
    state.isCheckingFfmpeg = false;
    onUpdate();
  }
}

export async function browseBinaryPath(
  target: "ffmpeg" | "ffprobe" | "magick"
): Promise<string | null> {
  const titleMap = {
    ffmpeg: "ffmpeg Seç (Video Motoru)",
    ffprobe: "ffprobe Seç (Video Analizi)",
    magick: "magick Seç (ImageMagick Fotoğraf Motoru)",
  };
  const isWindows = getCurrentPlatform() === "windows";
  const picked = await open({
    multiple: false,
    title: titleMap[target],
    ...(isWindows
      ? { filters: [{ name: "Çalıştırılabilir Dosya", extensions: ["exe"] }] }
      : {}),
  });
  return typeof picked === "string" ? picked : null;
}

export async function pickFolderAndScan(onUpdate: RenderCallback) {
  const picked = await open({
    directory: true,
    multiple: false,
    title: "Taranacak Medya Klasörünü Seç",
  });
  if (typeof picked === "string") {
    state.activeView = "folder";
    state.folderPathInput = picked;
    await runFolderScan(onUpdate);
  }
}

export async function runFolderScan(onUpdate: RenderCallback) {
  const trimmed = state.folderPathInput.trim();
  if (!trimmed) {
    state.scanError = "Lütfen taranacak bir klasör yolu seçin veya girin.";
    onUpdate();
    return;
  }

  state.isScanning = true;
  state.isCancellingScan = false;
  state.scanError = null;
  state.scanProgress = {
    processed: 0,
    total: 0,
    currentFile: "Dosyalar taranıyor...",
    bloatedCount: 0,
  };
  state.inspectedItemPath = null;
  if (state.rightDrawer === "inspector") {
    state.rightDrawer = "none";
  }
  onUpdate();

  try {
    const report = await invoke<FolderScanReport>("scan_folder", {
      folderPath: trimmed,
      includeSubfolders: state.includeSubfolders,
    });
    state.scanReport = report;
    state.selectedMap.clear();
    state.targetMap.clear();
    state.bulkVideoTarget = "";
    state.bulkPhotoTarget = "";
    for (const item of report.items) {
      state.selectedMap.set(item.filePath, item.isBloated);
      state.targetMap.set(item.filePath, item.defaultTarget);
    }
  } catch (err) {
    state.scanError = String(err);
  } finally {
    state.isScanning = false;
    state.isCancellingScan = false;
    state.scanProgress = null;
    onUpdate();
  }
}

export async function cancelFolderScan() {
  state.isCancellingScan = true;
  const btn = document.getElementById("btn-cancel-scan") as HTMLButtonElement | null;
  if (btn) {
    btn.disabled = true;
    btn.textContent = "İptal ediliyor...";
  }
  try {
    await invoke("cancel_scan");
  } catch {
    // Sessizce yoksay
  }
}

export async function pickSingleMediaAndAnalyze(onUpdate: RenderCallback) {
  const picked = await open({
    multiple: false,
    title: "Analiz Edilecek Medya Dosyasını Seç",
    filters: [{ name: "Video ve Fotoğraflar", extensions: MEDIA_EXTENSIONS }],
  });
  if (typeof picked === "string") {
    state.activeView = "single";
    state.selectedFilePath = picked;
    await runSingleAnalysis(onUpdate);
  }
}

export async function runSingleAnalysis(onUpdate: RenderCallback) {
  const trimmed = state.selectedFilePath.trim();
  if (!trimmed) {
    state.singleError = "Lütfen önce bir dosya yolu seçin veya girin.";
    onUpdate();
    return;
  }

  state.isAnalyzingSingle = true;
  state.singleError = null;
  onUpdate();

  try {
    state.singleReport = await invoke<MediaAnalysisReport>("analyze_single_media", {
      filePath: trimmed,
    });
  } catch (err) {
    state.singleReport = null;
    state.singleError = String(err);
  } finally {
    state.isAnalyzingSingle = false;
    onUpdate();
  }
}

export async function startConversionQueue(onUpdate: RenderCallback) {
  if (!state.scanReport || state.isConverting) return;

  const items: QueueItemInput[] = [];
  const unselectedPaths: string[] = [];

  for (const item of state.scanReport.items) {
    if (!state.selectedMap.get(item.filePath)) {
      unselectedPaths.push(item.filePath);
      continue;
    }
    items.push({
      filePath: item.filePath,
      kind: item.kind,
      target: state.targetMap.get(item.filePath) ?? item.defaultTarget,
      hasAlpha: Boolean(item.hasAlpha),
    });
  }

  for (const err of state.scanReport.errors) {
    unselectedPaths.push(err.filePath);
  }
  for (const otherPath of state.scanReport.unrecognizedFiles ?? []) {
    unselectedPaths.push(otherPath);
  }

  if (items.length === 0) {
    state.queueError = "Lütfen dönüştürmek için en az bir dosya işaretleyin.";
    state.activeView = "queue";
    onUpdate();
    return;
  }

  state.isConverting = true;
  state.isQueuePaused = false;
  state.isCancellingQueue = false;
  state.queueError = null;
  state.queueSummary = null;
  state.rightDrawer = "none";
  state.activeView = "queue";
  state.queueProgress = {
    index: 0,
    total: items.length,
    currentFile: "Kuyruk başlatılıyor...",
    paused: false,
    convertedCount: 0,
    skippedCount: 0,
    failedCount: 0,
    totalSavedBytes: 0,
  };
  onUpdate();

  try {
    state.queueSummary = await invoke<ConversionQueueSummary>("start_conversion_queue", {
      request: {
        items,
        profile: state.compressionProfile,
        preferredGpuVendor: state.selectedGpuVendor === "auto" ? null : state.selectedGpuVendor,
        backupMode: state.backupMode,
        outputMode: state.outputMode,
        copySkippedToOutput: state.copySkippedToOutput,
        unselectedPaths,
        rootFolder: state.scanReport.folderPath,
      },
    });
  } catch (err) {
    state.queueError = String(err);
  } finally {
    state.isConverting = false;
    state.isQueuePaused = false;
    state.isCancellingQueue = false;
    state.queueProgress = null;
    onUpdate();
  }
}

export async function togglePauseQueue() {
  if (!state.isConverting) return;
  const btn = document.getElementById("btn-pause-queue") as HTMLButtonElement | null;
  if (state.isQueuePaused) {
    state.isQueuePaused = false;
    if (btn) btn.textContent = "Duraklat";
    await invoke("resume_conversion_queue");
  } else {
    state.isQueuePaused = true;
    if (btn) btn.textContent = "Devam Et";
    await invoke("pause_conversion_queue");
  }
}

export async function cancelQueue() {
  if (!state.isConverting) return;
  state.isCancellingQueue = true;
  const btn = document.getElementById("btn-cancel-queue") as HTMLButtonElement | null;
  if (btn) {
    btn.disabled = true;
    btn.textContent = "İptal ediliyor...";
  }
  await invoke("cancel_conversion_queue");
}

export async function checkIsDirectory(path: string): Promise<boolean> {
  return invoke<boolean>("is_directory", { path });
}
