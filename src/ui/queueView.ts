import { escapeHtml, formatBytes } from "../format";
import { localizeMetadataDetails, t } from "../i18n";
import { icons } from "../icons";
import { state } from "../state";
import type { ConversionItemResult } from "../types";

function renderStatusBadge(status: ConversionItemResult["status"]): string {
  const tr = t();
  if (status === "converted") return `<span class="badge ok">${escapeHtml(tr.queueBadgeConverted)}</span>`;
  if (status === "skippedNotSmaller") return `<span class="badge warn">${escapeHtml(tr.queueBadgeSkipped)}</span>`;
  if (status === "cancelled") return `<span class="badge">${escapeHtml(tr.queueBadgeCancelled)}</span>`;
  return `<span class="badge err">${escapeHtml(tr.queueBadgeFailed)}</span>`;
}

export function renderQueueView(): string {
  const tr = t();
  let contentHtml = "";

  if (state.queueError) {
    contentHtml = `
      <div class="callout err">
        ${icons.alertTriangle(15)}
        <div class="callout-body">
          <div class="callout-title">${escapeHtml(tr.queueStartErrorTitle)}</div>
          <div>${escapeHtml(state.queueError)}</div>
        </div>
      </div>
    `;
  } else if (state.isConverting && state.queueProgress) {
    const p = state.queueProgress;
    const pct = p.total > 0 ? Math.round((p.index / p.total) * 100) : 0;

    contentHtml = `
      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">${icons.layers(15)} ${escapeHtml(tr.queueRunningTitle)}</h3>
          <div class="topbar-right">
            <button id="btn-pause-queue" class="btn btn-sm" type="button">
              ${state.isQueuePaused ? `${icons.play(13)} ${escapeHtml(tr.resume)}` : `${icons.pause(13)} ${escapeHtml(tr.pause)}`}
            </button>
            <button id="btn-cancel-queue" class="btn btn-danger btn-sm" type="button" ${state.isCancellingQueue ? "disabled" : ""}>
              ${escapeHtml(state.isCancellingQueue ? tr.cancelling : tr.cancel)}
            </button>
          </div>
        </div>
        <div class="panel-body">
          <div class="progress-meta">
            <span id="queue-progress-stats" class="num">
              ${tr.queueProgressStats(
                p.index,
                p.total,
                p.convertedCount,
                p.skippedCount,
                p.failedCount,
                formatBytes(p.totalSavedBytes)
              )}
            </span>
            <span id="queue-progress-pct" class="badge accent num">${p.paused ? tr.queuePausedPct(pct) : tr.percent(pct)}</span>
          </div>
          <div class="progress-track">
            <div id="queue-progress-fill" class="progress-fill" style="width: ${pct}%"></div>
          </div>
          <div id="queue-progress-file" class="progress-file mono">
            ${escapeHtml(p.paused ? tr.queuePausedHint : tr.queueConvertingFile(p.currentFile))}
          </div>
        </div>
      </div>
    `;
  } else if (state.queueSummary) {
    const s = state.queueSummary;
    const savedPct =
      s.totalOriginalBytes > 0 ? (s.totalSavedBytes / s.totalOriginalBytes) * 100 : 0;

    contentHtml = `
      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">
            ${icons.check(15)} ${escapeHtml(tr.queueReportTitle(s.cancelled))}
          </h3>
          <button id="btn-rescan-after-convert" class="btn btn-primary btn-sm" type="button">
            ${icons.refresh(13)} ${escapeHtml(tr.queueRescanFolder)}
          </button>
        </div>

        <div class="kpi-strip" style="grid-template-columns: repeat(3, minmax(0, 1fr));">
          <div class="kpi-cell highlight">
            <span class="kpi-label">${escapeHtml(tr.kpiActualSavings)}</span>
            <span class="kpi-value">${formatBytes(s.totalSavedBytes)}</span>
            <span class="kpi-sub num">${escapeHtml(tr.kpiActualSavingsSub(savedPct.toFixed(1), formatBytes(s.totalOriginalBytes), formatBytes(s.totalNewBytes)))}</span>
          </div>
          <div class="kpi-cell">
            <span class="kpi-label">${escapeHtml(tr.kpiOutputIntegrity)}</span>
            <span class="kpi-value">${escapeHtml(tr.kpiFilesCount(s.totalFilesInOutput))}</span>
            <span class="kpi-sub">${escapeHtml(tr.kpiOutputIntegritySub(s.convertedCount, s.skippedNotSmallerCount, s.failedCount, s.copiedUnselectedCount))}</span>
          </div>
          <div class="kpi-cell">
            <span class="kpi-label">${escapeHtml(tr.kpiExifTimestamps)}</span>
            <span class="kpi-value" style="color: ${s.metadataWarningCount === 0 ? "var(--ok-text)" : "var(--warn-text)"};">
              ${escapeHtml(tr.kpiExifVerified(s.metadataVerifiedCount, s.convertedCount))}
            </span>
            <span class="kpi-sub">${escapeHtml(s.metadataWarningCount === 0 ? tr.kpiExifAllOk : tr.kpiExifWarnings(s.metadataWarningCount))}</span>
          </div>
        </div>

        <div class="table-container" style="max-height: 460px;">
          <table class="data-table">
            <thead>
              <tr>
                <th>${escapeHtml(tr.colFile)}</th>
                <th>${escapeHtml(tr.colStatus)}</th>
                <th>${escapeHtml(tr.colEncoder)}</th>
                <th>${escapeHtml(tr.colSizeSavings)}</th>
                <th>${escapeHtml(tr.colExifTime)}</th>
                <th>${escapeHtml(tr.colBackupNote)}</th>
              </tr>
            </thead>
            <tbody>
              ${s.results
                .map((res) => {
                  const metaText = res.metadataReport
                    ? `${res.metadataReport.timestampsPreserved && res.metadataReport.exifPreserved ? "✓" : "⚠"} ${escapeHtml(localizeMetadataDetails(res.metadataReport))}`
                    : "-";
                  const sizeText =
                    res.status === "converted"
                      ? `${formatBytes(res.originalBytes)} → <strong>${formatBytes(res.newBytes)}</strong> <span class="savings-pos">(-${formatBytes(res.savedBytes)})</span>`
                      : `${formatBytes(res.originalBytes)}`;
                  return `
                    <tr style="cursor: default;">
                      <td class="mono selectable">${escapeHtml(res.fileName)}</td>
                      <td>${renderStatusBadge(res.status)}</td>
                      <td class="mono">${escapeHtml(res.encoderUsed)}</td>
                      <td class="num">${sizeText}</td>
                      <td style="font-size: 11.5px;">${metaText}</td>
                      <td class="cell-sub" title="${escapeHtml(res.backupPath ?? res.message)}">
                        ${escapeHtml(res.backupPath ?? res.message)}
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else {
    contentHtml = `
      <div class="empty-canvas">
        <div class="empty-card">
          <div class="empty-icon">${icons.layers(24)}</div>
          <h2>${escapeHtml(tr.emptyQueueTitle)}</h2>
          <p>${tr.emptyQueueDesc}</p>
          <div class="empty-actions">
            <button class="btn btn-primary" type="button" data-nav="folder">
              ${icons.folder(15)}
              <span>${escapeHtml(tr.goToFolderAudit)}</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <header class="topbar">
      <div class="topbar-left">
        <span class="topbar-title">${escapeHtml(tr.queueTitle)}</span>
      </div>
      <div class="topbar-right">
        <button class="btn btn-sm" type="button" data-nav="folder">
          ${icons.folder(14)}
          <span>${escapeHtml(tr.navFolder)}</span>
        </button>
      </div>
    </header>

    <div class="workspace-scroll">
      <div class="workspace-scroll-inner">
        ${contentHtml}
      </div>
    </div>
  `;
}
