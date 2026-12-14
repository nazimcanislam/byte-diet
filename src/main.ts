import "./styles/tokens.css";
import "./styles/layout.css";
import "./styles/components.css";

import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import {
  checkIsDirectory,
  pickFolderAndScan,
  refreshFfmpegStatus,
  runFolderScan,
  runSingleAnalysis,
} from "./api";
import { t } from "./i18n";
import { applyLanguage, applyTheme, getEngineHealth, getFilteredSortedItems, state } from "./state";
import type { QueueProgressEvent, ScanProgressEvent, ScanStartedEvent } from "./types";
import { render, updateQueueProgressDom, updateScanProgressDom } from "./ui/render";

function setupKeyboardShortcuts() {
  window.addEventListener("keydown", (e) => {
    const mod = e.ctrlKey || e.metaKey;

    if (e.key === "Escape" && state.rightDrawer !== "none") {
      state.rightDrawer = "none";
      render();
      return;
    }

    if (mod && e.key.toLowerCase() === "o") {
      e.preventDefault();
      if (!state.isScanning && getEngineHealth().anyReady) {
        void pickFolderAndScan(render);
      }
      return;
    }

    if (mod && e.key.toLowerCase() === "f" && state.activeView === "folder" && state.scanReport) {
      e.preventDefault();
      const searchEl = document.getElementById("input-search-table") as HTMLInputElement | null;
      if (searchEl) {
        searchEl.focus();
        searchEl.select();
      }
      return;
    }

    // Inspector açıkken ok tuşlarıyla satırlar arasında gezinme
    if (
      state.activeView === "folder" &&
      state.rightDrawer === "inspector" &&
      state.inspectedItemPath &&
      (e.key === "ArrowDown" || e.key === "ArrowUp")
    ) {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === "INPUT" || activeTag === "SELECT" || activeTag === "TEXTAREA") return;

      const visible = getFilteredSortedItems();
      const idx = visible.findIndex((i) => i.filePath === state.inspectedItemPath);
      if (idx === -1) return;

      const nextIdx = e.key === "ArrowDown" ? idx + 1 : idx - 1;
      if (nextIdx >= 0 && nextIdx < visible.length) {
        e.preventDefault();
        state.inspectedItemPath = visible[nextIdx].filePath;
        render();
        const row = document.querySelector<HTMLElement>(
          `tr[data-row-path="${CSS.escape(state.inspectedItemPath)}"]`
        );
        row?.scrollIntoView({ block: "nearest" });
      }
    }
  });
}

async function setupTauriListeners() {
  try {
    await listen<ScanStartedEvent>("scan-started", (event) => {
      state.scanProgress = {
        processed: 0,
        total: event.payload.totalFiles,
        currentFile: t().scanStartingAnalysis,
        bloatedCount: 0,
      };
      updateScanProgressDom();
    });

    await listen<ScanProgressEvent>("scan-progress", (event) => {
      state.scanProgress = event.payload;
      updateScanProgressDom();
    });

    await listen<QueueProgressEvent>("queue-progress", (event) => {
      state.queueProgress = event.payload;
      updateQueueProgressDom();
    });

    await getCurrentWebview().onDragDropEvent(async (event) => {
      if (event.payload.type === "over") {
        if (!state.isDragging) {
          state.isDragging = true;
          render();
        }
      } else if (event.payload.type === "leave") {
        if (state.isDragging) {
          state.isDragging = false;
          render();
        }
      } else if (event.payload.type === "drop") {
        state.isDragging = false;
        const firstPath = event.payload.paths[0];
        if (!firstPath) {
          render();
          return;
        }
        const isDir = await checkIsDirectory(firstPath);
        if (isDir) {
          state.activeView = "folder";
          state.folderPathInput = firstPath;
          await runFolderScan(render);
        } else {
          state.activeView = "single";
          state.selectedFilePath = firstPath;
          await runSingleAnalysis(render);
        }
      }
    });
  } catch {
    // Web tarayıcı önizlemesinde Tauri event API bulunmayabilir
  }
}

async function init() {
  applyLanguage(state.languageMode);
  applyTheme(state.themeMode);
  render();
  setupKeyboardShortcuts();
  await setupTauriListeners();
  await refreshFfmpegStatus(render);
}

void init();
