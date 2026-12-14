import { escapeHtml, formatBytes } from "../format";
import { localizeDiagnosis, t } from "../i18n";
import { icons } from "../icons";
import { getEngineHealth, state } from "../state";
import { renderMediaDetailSections } from "./inspectorDrawer";

export function renderSingleView(): string {
  const tr = t();
  const ready = getEngineHealth().anyReady;
  const r = state.singleReport;

  let bodyHtml = "";
  if (state.singleError) {
    bodyHtml = `
      <div class="callout err">
        ${icons.alertTriangle(15)}
        <div class="callout-body">${escapeHtml(state.singleError)}</div>
      </div>
    `;
  } else if (r) {
    const diag = localizeDiagnosis(r);
    bodyHtml = `
      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">
            ${r.kind === "video" ? icons.film(15) : icons.image(15)}
            <span class="mono selectable">${escapeHtml(r.fileName)}</span>
          </h3>
          <span class="badge ${r.isBloated ? "warn" : "ok"}">${escapeHtml(diag.label)}</span>
        </div>

        <div class="kpi-strip" style="grid-template-columns: repeat(3, minmax(0, 1fr));">
          <div class="kpi-cell">
            <span class="kpi-label">${escapeHtml(tr.currentSize)}</span>
            <span class="kpi-value">${formatBytes(r.sizeBytes)}</span>
            <span class="kpi-sub">${r.kind === "video" ? tr.kindVideo : tr.kindPhoto} (.${escapeHtml(r.extension)})</span>
          </div>
          <div class="kpi-cell">
            <span class="kpi-label">${escapeHtml(tr.estNewSize)}</span>
            <span class="kpi-value">${formatBytes(r.estimatedNewBytes)}</span>
            <span class="kpi-sub">${escapeHtml(tr.recommendedTarget(r.defaultTarget))}</span>
          </div>
          <div class="kpi-cell highlight">
            <span class="kpi-label">${escapeHtml(tr.estSavingsLabel)}</span>
            <span class="kpi-value">${formatBytes(r.estimatedSavingsBytes)}</span>
            <span class="kpi-sub num">${escapeHtml(tr.savingsPctSub(r.estimatedSavingsPercent.toFixed(1)))}</span>
          </div>
        </div>

        <div class="panel-body">
          ${renderMediaDetailSections(r)}
        </div>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="empty-canvas">
        <div class="empty-card">
          <div class="empty-icon">${icons.fileSearch(24)}</div>
          <h2>${escapeHtml(tr.emptySingleTitle)}</h2>
          <p>${escapeHtml(tr.emptySingleDesc)}</p>
          <div class="empty-actions">
            <button id="btn-empty-pick-single" class="btn btn-primary" type="button" ${!ready || state.isAnalyzingSingle ? "disabled" : ""}>
              ${icons.fileSearch(15)}
              <span>${escapeHtml(tr.pickFile)}</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <header class="topbar">
      <div class="topbar-left">
        <input
          id="input-media-path"
          class="input path-input mono"
          type="text"
          placeholder="${escapeHtml(tr.singlePathPlaceholder)}"
          value="${escapeHtml(state.selectedFilePath)}"
        />
        <button id="btn-pick-media" class="btn" type="button" ${!ready || state.isAnalyzingSingle ? "disabled" : ""}>
          ${icons.fileSearch(14)}
          <span>${escapeHtml(tr.pickFile)}</span>
        </button>
        <button id="btn-analyze" class="btn btn-primary" type="button" ${!ready || state.isAnalyzingSingle ? "disabled" : ""}>
          <span>${escapeHtml(state.isAnalyzingSingle ? tr.analyzing : tr.analyze)}</span>
        </button>
      </div>
    </header>

    <div class="workspace-scroll">
      <div class="workspace-scroll-inner">
        ${bodyHtml}
      </div>
    </div>
  `;
}
