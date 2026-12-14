import {
  browseBinaryPath,
  cancelFolderScan,
  cancelQueue,
  pickFolderAndScan,
  pickSingleMediaAndAnalyze,
  refreshFfmpegStatus,
  runFolderScan,
  runSingleAnalysis,
  saveBinaryPaths,
  startConversionQueue,
  togglePauseQueue,
} from "../api";
import { formatBytes } from "../format";
import { t } from "../i18n";
import { icons } from "../icons";
import {
  applyBulkTarget,
  applyLanguage,
  applyTheme,
  getFilteredSortedItems,
  state,
  type ActiveView,
  type BackupMode,
  type CompressionProfile,
  type FilterKind,
  type LanguageMode,
  type OutputMode,
  type SortBy,
  type ThemeMode,
} from "../state";
import { renderFolderView } from "./folderView";
import { renderQueueView } from "./queueView";
import { renderSettingsView } from "./settingsView";
import { renderSidebar } from "./sidebar";
import { renderSingleView } from "./singleView";
import { renderStatusBar } from "./statusBar";

function renderActiveWorkspace(): string {
  switch (state.activeView) {
    case "folder":
      return renderFolderView();
    case "single":
      return renderSingleView();
    case "queue":
      return renderQueueView();
    case "settings":
      return renderSettingsView();
  }
}

export function render() {
  const app = document.getElementById("app");
  if (!app) return;

  app.innerHTML = `
    <div class="app-shell">
      <div class="app-body">
        ${renderSidebar()}
        <main class="workspace-host">
          ${renderActiveWorkspace()}
        </main>
      </div>
      ${renderStatusBar()}
    </div>
    ${
      state.isDragging
        ? `<div class="drag-overlay">
            <div class="drag-overlay-card">
              <div style="color: var(--accent);">${icons.folderOpen(32)}</div>
              <h3>${t().dragTitle}</h3>
              <p>${t().dragDesc}</p>
            </div>
          </div>`
        : ""
    }
  `;

  bindEvents();
}

/** DOM kararlılığı: scan-progress sırasında yalnızca ilerleme elemanlarını günceller */
export function updateScanProgressDom() {
  const p = state.scanProgress;
  if (!p) return;
  const tr = t();
  const pct = p.total > 0 ? Math.round((p.processed / p.total) * 100) : 0;

  const statsEl = document.getElementById("scan-progress-stats");
  if (statsEl) {
    statsEl.innerHTML = tr.scanProgressStats(p.processed, p.total || "?", p.bloatedCount);
  }
  const pctEl = document.getElementById("scan-progress-pct");
  if (pctEl) pctEl.textContent = tr.percent(pct);
  const fillEl = document.getElementById("scan-progress-fill");
  if (fillEl) fillEl.style.width = `${pct}%`;
  const fileEl = document.getElementById("scan-progress-file");
  if (fileEl) fileEl.textContent = tr.scanProcessingFile(p.currentFile);
}

/** DOM kararlılığı: queue-progress sırasında yalnızca ilerleme elemanlarını günceller */
export function updateQueueProgressDom() {
  const p = state.queueProgress;
  if (!p) return;
  const tr = t();
  const pct = p.total > 0 ? Math.round((p.index / p.total) * 100) : 0;

  const statsEl = document.getElementById("queue-progress-stats");
  if (statsEl) {
    statsEl.innerHTML = tr.queueProgressStats(
      p.index,
      p.total,
      p.convertedCount,
      p.skippedCount,
      p.failedCount,
      formatBytes(p.totalSavedBytes)
    );
  }
  const pctEl = document.getElementById("queue-progress-pct");
  if (pctEl) pctEl.textContent = p.paused ? tr.queuePausedPct(pct) : tr.percent(pct);
  const fillEl = document.getElementById("queue-progress-fill");
  if (fillEl) fillEl.style.width = `${pct}%`;
  const fileEl = document.getElementById("queue-progress-file");
  if (fileEl) {
    fileEl.textContent = p.paused
      ? tr.queuePausedHint
      : tr.queueConvertingFile(p.currentFile);
  }
  const pillEl = document.getElementById("sidebar-queue-pill");
  if (pillEl) pillEl.textContent = `${p.index}/${p.total}`;
}

function cycleTheme() {
  const order: ThemeMode[] = ["system", "light", "dark"];
  const next = order[(order.indexOf(state.themeMode) + 1) % order.length];
  applyTheme(next);
  render();
}

function bindEvents() {
  // Navigasyon (Sidebar & Statusbar & CTA'lar)
  document.querySelectorAll<HTMLElement>("[data-nav]").forEach((el) => {
    el.addEventListener("click", () => {
      const target = el.dataset.nav as ActiveView | undefined;
      if (target && target !== state.activeView) {
        state.activeView = target;
        render();
      }
    });
  });

  document.getElementById("statusbar-theme")?.addEventListener("click", cycleTheme);
  document.getElementById("statusbar-profile")?.addEventListener("click", () => {
    state.activeView = "folder";
    state.rightDrawer = state.rightDrawer === "options" ? "none" : "options";
    render();
  });

  // Dil seçici (Settings)
  document.querySelectorAll<HTMLButtonElement>("[data-lang-choice]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.langChoice as LanguageMode | undefined;
      if (mode) {
        applyLanguage(mode);
        render();
      }
    });
  });

  // Tema seçici (Settings)
  document.querySelectorAll<HTMLButtonElement>("[data-theme-choice]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.themeChoice as ThemeMode | undefined;
      if (mode) {
        applyTheme(mode);
        render();
      }
    });
  });

  // Çekmece kontrolleri
  const closeDrawer = () => {
    state.rightDrawer = "none";
    render();
  };
  document.getElementById("btn-close-drawer")?.addEventListener("click", closeDrawer);
  document.getElementById("btn-close-drawer-footer")?.addEventListener("click", closeDrawer);

  document.getElementById("btn-toggle-options")?.addEventListener("click", () => {
    state.rightDrawer = state.rightDrawer === "options" ? "none" : "options";
    render();
  });

  // Klasör denetimi olayları
  const folderInput = document.getElementById("input-folder-path") as HTMLInputElement | null;
  folderInput?.addEventListener("input", () => {
    state.folderPathInput = folderInput.value;
  });
  folderInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") void runFolderScan(render);
  });

  document.getElementById("chk-subfolders")?.addEventListener("change", (e) => {
    state.includeSubfolders = (e.target as HTMLInputElement).checked;
  });
  document.getElementById("btn-pick-folder")?.addEventListener("click", () => {
    void pickFolderAndScan(render);
  });
  document.getElementById("btn-empty-pick-folder")?.addEventListener("click", () => {
    void pickFolderAndScan(render);
  });
  document.getElementById("btn-empty-single")?.addEventListener("click", () => {
    state.activeView = "single";
    render();
  });
  document.getElementById("btn-scan-folder")?.addEventListener("click", () => {
    void runFolderScan(render);
  });
  document.getElementById("btn-cancel-scan")?.addEventListener("click", () => {
    void cancelFolderScan();
  });

  // Tablo filtre / arama / toplu seçim
  document.getElementById("input-search-table")?.addEventListener("input", (e) => {
    state.searchQuery = (e.target as HTMLInputElement).value;
    render();
    const el = document.getElementById("input-search-table") as HTMLInputElement | null;
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  });
  document.getElementById("filter-kind")?.addEventListener("change", (e) => {
    state.filterKind = (e.target as HTMLSelectElement).value as FilterKind;
    render();
  });
  document.getElementById("sort-by")?.addEventListener("change", (e) => {
    state.sortBy = (e.target as HTMLSelectElement).value as SortBy;
    render();
  });
  document.getElementById("btn-select-bloated")?.addEventListener("click", () => {
    if (!state.scanReport) return;
    for (const item of state.scanReport.items) {
      state.selectedMap.set(item.filePath, item.isBloated);
    }
    render();
  });
  document.getElementById("btn-select-all")?.addEventListener("click", () => {
    if (!state.scanReport) return;
    for (const item of state.scanReport.items) {
      state.selectedMap.set(item.filePath, true);
    }
    render();
  });
  document.getElementById("btn-select-none")?.addEventListener("click", () => {
    if (!state.scanReport) return;
    for (const item of state.scanReport.items) {
      state.selectedMap.set(item.filePath, false);
    }
    render();
  });

  document.getElementById("bulk-video-target")?.addEventListener("change", (e) => {
    const val = (e.target as HTMLSelectElement).value;
    if (val) {
      applyBulkTarget("video", val);
      render();
    }
  });
  document.getElementById("bulk-photo-target")?.addEventListener("change", (e) => {
    const val = (e.target as HTMLSelectElement).value;
    if (val) {
      applyBulkTarget("photo", val);
      render();
    }
  });

  // Görünenlerin tümünü seç checkbox (indeterminate destekli)
  const chkVisibleAll = document.getElementById("chk-visible-all") as HTMLInputElement | null;
  if (chkVisibleAll) {
    const visible = getFilteredSortedItems();
    const allSel =
      visible.length > 0 && visible.every((i) => state.selectedMap.get(i.filePath) === true);
    const someSel = visible.some((i) => state.selectedMap.get(i.filePath) === true);
    chkVisibleAll.indeterminate = !allSel && someSel;
    chkVisibleAll.addEventListener("change", () => {
      const checked = chkVisibleAll.checked;
      for (const item of getFilteredSortedItems()) {
        state.selectedMap.set(item.filePath, checked);
      }
      render();
    });
  }

  // Satır checkbox & hedef select & satır tıklama (Inspector aç)
  document.querySelectorAll<HTMLInputElement>(".row-chk").forEach((chk) => {
    chk.addEventListener("click", (e) => e.stopPropagation());
    chk.addEventListener("change", () => {
      const p = chk.dataset.path;
      if (p) {
        state.selectedMap.set(p, chk.checked);
        render();
      }
    });
  });

  const handleTargetChange = (sel: HTMLSelectElement) => {
    const p = sel.dataset.path;
    if (!p) return;
    state.targetMap.set(p, sel.value);
    const changedItem = state.scanReport?.items.find((i) => i.filePath === p);
    if (changedItem?.kind === "video") {
      state.bulkVideoTarget = "custom";
    } else if (changedItem?.kind === "photo") {
      state.bulkPhotoTarget = "custom";
    }
    render();
  };

  document.querySelectorAll<HTMLSelectElement>(".row-target").forEach((sel) => {
    sel.addEventListener("click", (e) => e.stopPropagation());
    sel.addEventListener("change", () => handleTargetChange(sel));
  });

  const inspectorSel = document.getElementById(
    "inspector-target-select"
  ) as HTMLSelectElement | null;
  inspectorSel?.addEventListener("change", () => handleTargetChange(inspectorSel));

  document.querySelectorAll<HTMLTableRowElement>("tr[data-row-path]").forEach((row) => {
    row.addEventListener("click", () => {
      const p = row.dataset.rowPath;
      if (!p) return;
      if (state.rightDrawer === "inspector" && state.inspectedItemPath === p) {
        state.rightDrawer = "none";
      } else {
        state.inspectedItemPath = p;
        state.rightDrawer = "inspector";
      }
      render();
    });
  });

  // Dönüştürme ayarları çekmecesi
  document.getElementById("select-profile")?.addEventListener("change", (e) => {
    state.compressionProfile = (e.target as HTMLSelectElement).value as CompressionProfile;
    render();
  });
  document.getElementById("select-gpu-vendor")?.addEventListener("change", (e) => {
    state.selectedGpuVendor = (e.target as HTMLSelectElement).value;
    render();
  });
  document.getElementById("select-backup-mode")?.addEventListener("change", (e) => {
    state.backupMode = (e.target as HTMLSelectElement).value as BackupMode;
    render();
  });
  document.getElementById("select-output-mode")?.addEventListener("change", (e) => {
    state.outputMode = (e.target as HTMLSelectElement).value as OutputMode;
    render();
  });
  document.getElementById("chk-copy-skipped")?.addEventListener("change", (e) => {
    state.copySkippedToOutput = (e.target as HTMLInputElement).checked;
    render();
  });

  // Dönüştürme kuyruğu kontrolleri
  document.getElementById("btn-start-queue")?.addEventListener("click", () => {
    void startConversionQueue(render);
  });
  document.getElementById("btn-start-queue-drawer")?.addEventListener("click", () => {
    void startConversionQueue(render);
  });
  document.getElementById("btn-pause-queue")?.addEventListener("click", () => {
    void togglePauseQueue();
  });
  document.getElementById("btn-cancel-queue")?.addEventListener("click", () => {
    void cancelQueue();
  });
  document.getElementById("btn-rescan-after-convert")?.addEventListener("click", () => {
    state.queueSummary = null;
    state.activeView = "folder";
    void runFolderScan(render);
  });

  // Tekil dosya olayları
  const mediaInput = document.getElementById("input-media-path") as HTMLInputElement | null;
  mediaInput?.addEventListener("input", () => {
    state.selectedFilePath = mediaInput.value;
  });
  mediaInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") void runSingleAnalysis(render);
  });
  document.getElementById("btn-pick-media")?.addEventListener("click", () => {
    void pickSingleMediaAndAnalyze(render);
  });
  document.getElementById("btn-empty-pick-single")?.addEventListener("click", () => {
    void pickSingleMediaAndAnalyze(render);
  });
  document.getElementById("btn-analyze")?.addEventListener("click", () => {
    void runSingleAnalysis(render);
  });

  // Ayarlar / Motor yolları
  const bindBrowse = (btnId: string, inputId: string, kind: "ffmpeg" | "ffprobe" | "magick") => {
    document.getElementById(btnId)?.addEventListener("click", async () => {
      const picked = await browseBinaryPath(kind);
      if (picked) {
        const input = document.getElementById(inputId) as HTMLInputElement | null;
        if (input) input.value = picked;
      }
    });
  };
  bindBrowse("btn-browse-ffmpeg", "input-ffmpeg", "ffmpeg");
  bindBrowse("btn-browse-ffprobe", "input-ffprobe", "ffprobe");
  bindBrowse("btn-browse-magick", "input-magick", "magick");

  document.getElementById("btn-save-paths")?.addEventListener("click", () => {
    const ffmpegVal =
      (document.getElementById("input-ffmpeg") as HTMLInputElement | null)?.value ?? "";
    const ffprobeVal =
      (document.getElementById("input-ffprobe") as HTMLInputElement | null)?.value ?? "";
    const magickVal =
      (document.getElementById("input-magick") as HTMLInputElement | null)?.value ?? "";
    void saveBinaryPaths(ffmpegVal, ffprobeVal, magickVal, render);
  });

  document.getElementById("btn-recheck-ffmpeg")?.addEventListener("click", () => {
    void refreshFfmpegStatus(render);
  });
}
