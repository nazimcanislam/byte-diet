import { escapeHtml, formatBytes, getRelativeFolder } from "../format";
import { localizeDiagnosis, localizeTargetOptionLabel, t } from "../i18n";
import { icons } from "../icons";
import {
  getEngineHealth,
  getFilteredSortedItems,
  getItemEstimatedNewBytes,
  getSelectionTotals,
  state,
} from "../state";
import { renderInspectorDrawer } from "./inspectorDrawer";
import { renderOptionsDrawer } from "./optionsDrawer";

function renderScanProgressBanner(): string {
  if (!state.isScanning || !state.scanProgress) return "";
  const tr = t();
  const pct =
    state.scanProgress.total > 0
      ? Math.round((state.scanProgress.processed / state.scanProgress.total) * 100)
      : 0;

  return `
    <div class="progress-banner">
      <div class="progress-header">
        <span id="scan-progress-stats" class="num">
          ${tr.scanProgressStats(
            state.scanProgress.processed,
            state.scanProgress.total || "?",
            state.scanProgress.bloatedCount
          )}
        </span>
        <div class="topbar-right">
          <span id="scan-progress-pct" class="badge accent num">${tr.percent(pct)}</span>
          <button id="btn-cancel-scan" class="btn btn-danger btn-sm" type="button" ${state.isCancellingScan ? "disabled" : ""}>
            ${state.isCancellingScan ? tr.cancelling : tr.cancel}
          </button>
        </div>
      </div>
      <div class="progress-track">
        <div id="scan-progress-fill" class="progress-fill" style="width: ${pct}%"></div>
      </div>
      <div id="scan-progress-file" class="progress-file mono">
        ${escapeHtml(tr.scanProcessingFile(state.scanProgress.currentFile))}
      </div>
    </div>
  `;
}

function renderEmptyWelcome(ready: boolean): string {
  const tr = t();
  return `
    <div class="empty-canvas">
      <div class="empty-card">
        <div class="empty-icon">${icons.folderOpen(24)}</div>
        <h2>${escapeHtml(tr.emptyFolderTitle)}</h2>
        <p>${escapeHtml(tr.emptyFolderDesc)}</p>
        <div class="empty-actions">
          <button id="btn-empty-pick-folder" class="btn btn-primary" type="button" ${!ready || state.isScanning ? "disabled" : ""}>
            ${icons.folder(15)}
            <span>${escapeHtml(tr.pickFolder)}</span>
          </button>
          <button id="btn-empty-single" class="btn" type="button" ${!ready ? "disabled" : ""}>
            ${icons.fileSearch(15)}
            <span>${escapeHtml(tr.emptySingleTest)}</span>
          </button>
        </div>
        <div class="kbd-hint">${tr.emptyDragHint}</div>
      </div>
    </div>
  `;
}

function renderAuditWorkspace(): string {
  const report = state.scanReport;
  if (!report) return "";

  const tr = t();
  const totals = getSelectionTotals();
  const visibleItems = getFilteredSortedItems();
  const allVisibleSelected =
    visibleItems.length > 0 && visibleItems.every((i) => state.selectedMap.get(i.filePath) === true);

  return `
    <div class="kpi-strip">
      <div class="kpi-cell">
        <span class="kpi-label">${escapeHtml(tr.kpiScannedMedia(report.cancelled))}</span>
        <span class="kpi-value">${escapeHtml(tr.kpiFilesCount(report.analyzedCount))}</span>
        <span class="kpi-sub">${escapeHtml(tr.kpiScannedSub(report.videoCount, report.photoCount, (report.durationMs / 1000).toFixed(2)))}</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-label">${escapeHtml(tr.kpiBloated)}</span>
        <span class="kpi-value">${escapeHtml(tr.kpiFilesCount(report.bloatedCount))}</span>
        <span class="kpi-sub">${escapeHtml(tr.kpiEfficientSub(report.efficientCount))}</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-label">${escapeHtml(tr.kpiSelectedFiles)}</span>
        <span class="kpi-value">${escapeHtml(tr.kpiFilesCount(totals.selectedCount))}</span>
        <span class="kpi-sub num">${formatBytes(totals.selectedOrigBytes)} → ${formatBytes(totals.selectedNewBytes)}</span>
      </div>
      <div class="kpi-cell highlight">
        <span class="kpi-label">${escapeHtml(tr.kpiEstSavings)}</span>
        <span class="kpi-value">${formatBytes(totals.selectedSavingsBytes)}</span>
        <span class="kpi-sub num">${escapeHtml(tr.kpiEstSavingsSub(totals.selectedSavingsPct.toFixed(1)))}</span>
      </div>
    </div>

    <div class="subtoolbar">
      <div class="subtoolbar-group">
        <div class="input-with-icon">
          ${icons.search(13)}
          <input
            id="input-search-table"
            class="input input-sm"
            type="text"
            placeholder="${escapeHtml(tr.searchPlaceholder)}"
            value="${escapeHtml(state.searchQuery)}"
            style="width: 190px;"
          />
        </div>

        <select id="filter-kind" class="select select-sm" aria-label="${escapeHtml(tr.filterAriaLabel)}">
          <option value="all" ${state.filterKind === "all" ? "selected" : ""}>${escapeHtml(tr.filterAll(report.analyzedCount))}</option>
          <option value="bloated" ${state.filterKind === "bloated" ? "selected" : ""}>${escapeHtml(tr.filterBloated(report.bloatedCount))}</option>
          <option value="efficient" ${state.filterKind === "efficient" ? "selected" : ""}>${escapeHtml(tr.filterEfficient(report.efficientCount))}</option>
          <option value="video" ${state.filterKind === "video" ? "selected" : ""}>${escapeHtml(tr.filterVideo(report.videoCount))}</option>
          <option value="photo" ${state.filterKind === "photo" ? "selected" : ""}>${escapeHtml(tr.filterPhoto(report.photoCount))}</option>
        </select>

        <select id="sort-by" class="select select-sm" aria-label="${escapeHtml(tr.sortAriaLabel)}">
          <option value="savings" ${state.sortBy === "savings" ? "selected" : ""}>${escapeHtml(tr.sortSavings)}</option>
          <option value="size" ${state.sortBy === "size" ? "selected" : ""}>${escapeHtml(tr.sortSize)}</option>
          <option value="density" ${state.sortBy === "density" ? "selected" : ""}>${escapeHtml(tr.sortDensity)}</option>
          <option value="name" ${state.sortBy === "name" ? "selected" : ""}>${escapeHtml(tr.sortName)}</option>
        </select>

        <span class="subtoolbar-divider"></span>

        <button id="btn-select-bloated" class="btn btn-ghost btn-sm" type="button">${escapeHtml(tr.selectBloated)}</button>
        <button id="btn-select-all" class="btn btn-ghost btn-sm" type="button">${escapeHtml(tr.selectAll)}</button>
        <button id="btn-select-none" class="btn btn-ghost btn-sm" type="button">${escapeHtml(tr.selectNone)}</button>
      </div>

      <div class="subtoolbar-group">
        <select id="bulk-video-target" class="select select-sm" title="${escapeHtml(tr.bulkVideoTitle)}">
          <option value="" ${state.bulkVideoTarget === "" ? "selected" : ""}>${escapeHtml(tr.bulkVideoPlaceholder)}</option>
          ${state.bulkVideoTarget === "custom" ? `<option value="custom" selected>${escapeHtml(tr.bulkVideoCustom)}</option>` : ""}
          <option value="same" ${state.bulkVideoTarget === "same" ? "selected" : ""}>${escapeHtml(tr.bulkVideoSame)}</option>
          <option value="h264" ${state.bulkVideoTarget === "h264" ? "selected" : ""}>Video: H.264</option>
          <option value="hevc" ${state.bulkVideoTarget === "hevc" ? "selected" : ""}>Video: H.265 (HEVC)</option>
          <option value="av1" ${state.bulkVideoTarget === "av1" ? "selected" : ""}>Video: AV1</option>
        </select>

        <select id="bulk-photo-target" class="select select-sm" title="${escapeHtml(tr.bulkPhotoTitle)}">
          <option value="" ${state.bulkPhotoTarget === "" ? "selected" : ""}>${escapeHtml(tr.bulkPhotoPlaceholder)}</option>
          ${state.bulkPhotoTarget === "custom" ? `<option value="custom" selected>${escapeHtml(tr.bulkPhotoCustom)}</option>` : ""}
          <option value="same" ${state.bulkPhotoTarget === "same" ? "selected" : ""}>${escapeHtml(tr.bulkPhotoSame)}</option>
          <option value="jpg" ${state.bulkPhotoTarget === "jpg" ? "selected" : ""}>${escapeHtml(tr.kindPhoto)}: JPG</option>
          <option value="webp" ${state.bulkPhotoTarget === "webp" ? "selected" : ""}>${escapeHtml(tr.kindPhoto)}: WebP</option>
          <option value="heic" ${state.bulkPhotoTarget === "heic" ? "selected" : ""}>${escapeHtml(tr.kindPhoto)}: HEIC</option>
          <option value="avif" ${state.bulkPhotoTarget === "avif" ? "selected" : ""}>${escapeHtml(tr.kindPhoto)}: AVIF</option>
        </select>
      </div>
    </div>

    <div class="table-container">
      ${
        visibleItems.length === 0
          ? `<div class="empty-canvas"><div class="form-hint">${escapeHtml(tr.noMatchingFiles)}</div></div>`
          : `<table class="data-table">
              <thead>
                <tr>
                  <th style="width: 36px;">
                    <input id="chk-visible-all" type="checkbox" title="${escapeHtml(tr.selectVisibleTitle)}" ${allVisibleSelected ? "checked" : ""} />
                  </th>
                  <th>${escapeHtml(tr.colFile)}</th>
                  <th>${escapeHtml(tr.colSpecs)}</th>
                  <th>${escapeHtml(tr.colDensity)}</th>
                  <th>${escapeHtml(tr.colDiagnosis)}</th>
                  <th>${escapeHtml(tr.colTarget)}</th>
                  <th>${escapeHtml(tr.colSizeEst)}</th>
                </tr>
              </thead>
              <tbody>
                ${visibleItems
                  .map((item) => {
                    const checked = state.selectedMap.get(item.filePath) ?? false;
                    const inspected =
                      state.rightDrawer === "inspector" &&
                      state.inspectedItemPath === item.filePath;
                    const currentTarget = state.targetMap.get(item.filePath) ?? item.defaultTarget;
                    const estNew = getItemEstimatedNewBytes(item);
                    const estSave = Math.max(0, item.sizeBytes - estNew);
                    const estPct = item.sizeBytes > 0 ? (estSave / item.sizeBytes) * 100 : 0;
                    const diag = localizeDiagnosis(item);

                    const densityCell =
                      item.kind === "video"
                        ? `<div class="num"><strong>${item.bpp?.toFixed(3) ?? "-"}</strong> BPP</div>
                           <div class="cell-sub num">${escapeHtml(tr.thresholdPrefix(item.bppParameters?.finalThresholdBpp.toFixed(3) ?? "-"))}</div>`
                        : `<div class="num"><strong>${item.bytesPerPixel?.toFixed(3) ?? "-"}</strong> B/px</div>
                           <div class="cell-sub num">${escapeHtml(tr.thresholdPrefix(item.densityThreshold?.toFixed(2) ?? "-"))}${item.hasAlpha ? " · Alpha" : ""}</div>`;

                    const specsCell =
                      item.kind === "video"
                        ? `<div class="num">${item.width}×${item.height}</div>
                           <div class="cell-sub">${escapeHtml(item.codec)} · ${item.fps?.toFixed(1) ?? "-"} FPS</div>`
                        : `<div class="num">${item.width}×${item.height}</div>
                           <div class="cell-sub">${escapeHtml(item.codec)}</div>`;

                    const rowClass = [
                      checked ? "is-selected" : "",
                      inspected ? "is-inspected" : "",
                    ]
                      .filter(Boolean)
                      .join(" ");

                    return `
                      <tr class="${rowClass}" data-row-path="${escapeHtml(item.filePath)}">
                        <td class="row-check-cell">
                          <input class="row-chk" type="checkbox" data-path="${escapeHtml(item.filePath)}" ${checked ? "checked" : ""} />
                        </td>
                        <td>
                          <div class="cell-primary">
                            <span class="badge badge-kind">${item.kind === "video" ? tr.kindVideoBadge : tr.kindPhotoBadge}</span>
                            <span class="cell-filename" title="${escapeHtml(item.fileName)}">${escapeHtml(item.fileName)}</span>
                          </div>
                          <div class="cell-sub" title="${escapeHtml(item.filePath)}">
                            ${escapeHtml(getRelativeFolder(item.filePath, report.folderPath))}
                          </div>
                        </td>
                        <td>${specsCell}</td>
                        <td>${densityCell}</td>
                        <td>
                          <span class="badge ${item.isBloated ? "warn" : "ok"}" title="${escapeHtml(diag.reason)}">
                            ${escapeHtml(diag.label)}
                          </span>
                        </td>
                        <td class="row-select-cell">
                          <select class="select select-sm row-target" data-path="${escapeHtml(item.filePath)}">
                            ${item.targetOptions
                              .map(
                                (opt) =>
                                  `<option value="${escapeHtml(opt.id)}" ${opt.id === currentTarget ? "selected" : ""}>
                                    ${escapeHtml(localizeTargetOptionLabel(item, opt))}${opt.isRecommended ? " ★" : ""}
                                  </option>`
                              )
                              .join("")}
                          </select>
                        </td>
                        <td class="num">
                          <div>${formatBytes(item.sizeBytes)} → <strong>${formatBytes(estNew)}</strong></div>
                          <div class="${estSave > 0 ? "savings-pos" : "cell-sub"}">
                            ${estSave > 0 ? `-${formatBytes(estSave)} (${tr.percent(estPct.toFixed(1))})` : tr.noChange}
                          </div>
                        </td>
                      </tr>
                    `;
                  })
                  .join("")}
              </tbody>
            </table>`
      }
    </div>

    ${
      report.errors.length > 0 || (report.unrecognizedFiles?.length ?? 0) > 0
        ? `<div class="table-footer-notes">
            ${
              report.errors.length > 0
                ? `<details>
                    <summary>${escapeHtml(tr.unreadableFiles(report.errors.length, state.copySkippedToOutput))}</summary>
                    <ul class="simple-list">
                      ${report.errors
                        .map(
                          (e) =>
                            `<li><strong>${escapeHtml(e.fileName)}</strong>: ${escapeHtml(e.error)}</li>`
                        )
                        .join("")}
                    </ul>
                  </details>`
                : ""
            }
            ${
              (report.unrecognizedFiles?.length ?? 0) > 0
                ? `<details>
                    <summary>${escapeHtml(tr.otherFiles(report.unrecognizedFiles.length, state.copySkippedToOutput))}</summary>
                    <ul class="simple-list">
                      ${report.unrecognizedFiles
                        .slice(0, 100)
                        .map((p) => `<li class="mono">${escapeHtml(p)}</li>`)
                        .join("")}
                      ${
                        report.unrecognizedFiles.length > 100
                          ? `<li>${escapeHtml(tr.andMoreFiles(report.unrecognizedFiles.length - 100))}</li>`
                          : ""
                      }
                    </ul>
                  </details>`
                : ""
            }
          </div>`
        : ""
    }
  `;
}

export function renderFolderView(): string {
  const tr = t();
  const health = getEngineHealth();
  const ready = health.anyReady;
  const totals = getSelectionTotals();

  return `
    <header class="topbar">
      <div class="topbar-left">
        <input
          id="input-folder-path"
          class="input path-input mono"
          type="text"
          placeholder="${escapeHtml(tr.folderPathPlaceholder)}"
          value="${escapeHtml(state.folderPathInput)}"
        />
        <button id="btn-pick-folder" class="btn" type="button" ${!ready || state.isScanning ? "disabled" : ""}>
          ${icons.folder(14)}
          <span>${escapeHtml(tr.pickFolder)}</span>
        </button>
        <button id="btn-scan-folder" class="btn" type="button" ${!ready || state.isScanning ? "disabled" : ""}>
          ${icons.refresh(14)}
          <span>${state.isScanning ? tr.scanning : tr.scan}</span>
        </button>
        <label class="checkbox-label" title="${escapeHtml(tr.subfoldersTitle)}">
          <input id="chk-subfolders" type="checkbox" ${state.includeSubfolders ? "checked" : ""} ${state.isScanning ? "disabled" : ""} />
          <span>${escapeHtml(tr.subfoldersLabel)}</span>
        </label>
      </div>

      <div class="topbar-right">
        <button
          id="btn-toggle-options"
          class="btn ${state.rightDrawer === "options" ? "btn-active-toggle" : ""}"
          type="button"
          title="${escapeHtml(tr.optionsBtnTitle)}"
        >
          ${icons.sliders(14)}
          <span>${escapeHtml(tr.optionsBtn)}</span>
        </button>
        ${
          state.scanReport
            ? `<button id="btn-start-queue" class="btn btn-primary" type="button" ${totals.selectedCount === 0 || state.isConverting ? "disabled" : ""}>
                ${icons.play(13)}
                <span>${state.isConverting ? tr.converting : tr.convertCount(totals.selectedCount)}</span>
              </button>`
            : ""
        }
      </div>
    </header>

    <div class="workspace-split">
      <div class="workspace-main">
        ${
          state.scanError
            ? `<div style="padding: 12px 16px 0;">
                <div class="callout err">
                  ${icons.alertTriangle(15)}
                  <div class="callout-body">${escapeHtml(state.scanError)}</div>
                </div>
              </div>`
            : ""
        }
        ${renderScanProgressBanner()}
        ${state.scanReport ? renderAuditWorkspace() : renderEmptyWelcome(ready)}
      </div>

      ${renderInspectorDrawer()}
      ${renderOptionsDrawer()}
    </div>
  `;
}
