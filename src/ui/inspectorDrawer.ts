import { escapeHtml, formatBitrate, formatBytes, formatUnixTime } from "../format";
import {
  localizeBitrateSource,
  localizeDiagnosis,
  localizeResolutionTier,
  localizeTargetOptionLabel,
  t,
} from "../i18n";
import { icons } from "../icons";
import { getItemEstimatedNewBytes, state } from "../state";
import type { MediaAnalysisReport } from "../types";

export function renderMediaDetailSections(r: MediaAnalysisReport): string {
  const tr = t();
  const isVideo = r.kind === "video";
  const diag = localizeDiagnosis(r);

  const bppParamsHtml = r.bppParameters
    ? `<div class="callout">
        ${icons.info(15)}
        <div class="callout-body">
          <div class="callout-title">${escapeHtml(tr.bppFormulaTitle)}</div>
          <div>${tr.bppFormulaDetail(
            escapeHtml(localizeResolutionTier(r.bppParameters.resolutionTier)),
            r.bppParameters.baseThreshold30fps.toFixed(3),
            r.bppParameters.fpsFactor.toFixed(3),
            r.bppParameters.fpsUsed.toFixed(2),
            r.bppParameters.finalThresholdBpp.toFixed(4)
          )}</div>
        </div>
      </div>`
    : "";

  const metaRows =
    r.metadata.tags.length > 0
      ? `<table class="meta-table">
          <thead><tr><th>${escapeHtml(tr.metaColTag)}</th><th>${escapeHtml(tr.metaColValue)}</th><th>${escapeHtml(tr.metaColSource)}</th></tr></thead>
          <tbody>
            ${r.metadata.tags
              .map(
                (tag) =>
                  `<tr><td class="mono">${escapeHtml(tag.key)}</td><td class="selectable">${escapeHtml(tag.value)}</td><td>${escapeHtml(tag.source)}</td></tr>`
              )
              .join("")}
          </tbody>
        </table>`
      : `<div class="form-hint">${escapeHtml(tr.metaNoTags)}</div>`;

  return `
    <div class="kv-grid">
      <div class="kv-card">
        <div class="kv-label">${escapeHtml(tr.kvResolutionCodec)}</div>
        <div class="kv-val">${r.width} × ${r.height}</div>
        <div class="kv-sub">${escapeHtml(r.codec)} (.${escapeHtml(r.extension)})</div>
      </div>
      ${
        isVideo
          ? `<div class="kv-card">
              <div class="kv-label">${escapeHtml(tr.kvBppThreshold)}</div>
              <div class="kv-val">${r.bpp?.toFixed(4) ?? "-"}</div>
              <div class="kv-sub">${escapeHtml(tr.thresholdPrefix(r.bppParameters?.finalThresholdBpp.toFixed(4) ?? "-"))}</div>
            </div>
            <div class="kv-card">
              <div class="kv-label">${escapeHtml(tr.kvFpsBitrate)}</div>
              <div class="kv-val">${r.fps?.toFixed(2) ?? "-"} FPS</div>
              <div class="kv-sub">${formatBitrate(r.bitrateBps)} (${escapeHtml(localizeBitrateSource(r.bitrateSource))})</div>
            </div>`
          : `<div class="kv-card">
              <div class="kv-label">${escapeHtml(tr.kvDensityThreshold)}</div>
              <div class="kv-val">${r.bytesPerPixel?.toFixed(3) ?? "-"} B/px</div>
              <div class="kv-sub">${escapeHtml(tr.thresholdPrefix(`${r.densityThreshold?.toFixed(2) ?? "-"} B/px`))}</div>
            </div>
            <div class="kv-card">
              <div class="kv-label">${escapeHtml(tr.kvAlpha)}</div>
              <div class="kv-val">${r.hasAlpha ? tr.kvAlphaYes : tr.kvAlphaNo}</div>
              <div class="kv-sub">${escapeHtml(tr.kvPixelFormat(r.pixelFormat ?? "-"))}</div>
            </div>`
      }
      <div class="kv-card">
        <div class="kv-label">${escapeHtml(tr.kvExifTime)}</div>
        <div class="kv-val">${escapeHtml(tr.kvExifCount(r.metadata.exifTagCount))}</div>
        <div class="kv-sub">${escapeHtml(formatUnixTime(r.metadata.modifiedUnixSecs))}</div>
      </div>
    </div>

    <div class="callout ${r.isBloated ? "warn" : "ok"}">
      ${r.isBloated ? icons.alertTriangle(15) : icons.check(15)}
      <div class="callout-body">
        <div class="callout-title">${escapeHtml(diag.label)}</div>
        <div>${escapeHtml(diag.reason)}</div>
        <div style="margin-top: 2px;"><strong>${escapeHtml(tr.recommendationPrefix)}</strong> ${escapeHtml(diag.recommendation)}</div>
      </div>
    </div>

    ${bppParamsHtml}

    <div class="form-field">
      <div class="form-label">${escapeHtml(tr.filePathAndTimestamps)}</div>
      <div class="form-hint mono selectable" style="word-break: break-all;">${escapeHtml(r.filePath)}</div>
      <div class="form-hint">
        ${escapeHtml(tr.timestampsLine(formatUnixTime(r.metadata.createdUnixSecs), formatUnixTime(r.metadata.modifiedUnixSecs)))}
      </div>
    </div>

    <div class="form-field">
      <div class="form-label">${escapeHtml(tr.exifAndContainerTags(r.metadata.tags.length))}</div>
      ${metaRows}
    </div>
  `;
}

export function renderInspectorDrawer(): string {
  if (state.rightDrawer !== "inspector" || !state.scanReport || !state.inspectedItemPath) {
    return "";
  }

  const item = state.scanReport.items.find((i) => i.filePath === state.inspectedItemPath);
  if (!item) return "";

  const tr = t();
  const currentTarget = state.targetMap.get(item.filePath) ?? item.defaultTarget;
  const estNew = getItemEstimatedNewBytes(item);
  const estSave = Math.max(0, item.sizeBytes - estNew);
  const estPct = item.sizeBytes > 0 ? (estSave / item.sizeBytes) * 100 : 0;

  return `
    <aside class="drawer" aria-label="${escapeHtml(tr.inspectorAriaLabel)}">
      <div class="drawer-header">
        <div class="drawer-title">
          ${item.kind === "video" ? icons.film(15) : icons.image(15)}
          <span title="${escapeHtml(item.fileName)}">${escapeHtml(item.fileName)}</span>
        </div>
        <button id="btn-close-drawer" class="btn btn-ghost btn-icon" type="button" title="${escapeHtml(tr.closeShortcutTitle)}">
          ${icons.x(15)}
        </button>
      </div>

      <div class="drawer-body">
        <div class="kv-grid">
          <div class="kv-card">
            <div class="kv-label">${escapeHtml(tr.currentSize)}</div>
            <div class="kv-val">${formatBytes(item.sizeBytes)}</div>
            <div class="kv-sub">${item.kind === "video" ? tr.kindVideo : tr.kindPhoto}</div>
          </div>
          <div class="kv-card">
            <div class="kv-label">${escapeHtml(tr.estNewSize)}</div>
            <div class="kv-val">${formatBytes(estNew)}</div>
            <div class="kv-sub ${estSave > 0 ? "savings-pos" : ""}">
              ${estSave > 0 ? `-${formatBytes(estSave)} (${tr.percent(estPct.toFixed(1))})` : tr.noChange}
            </div>
          </div>
        </div>

        <div class="form-field">
          <label class="form-label" for="inspector-target-select">${escapeHtml(tr.targetFormatCodec)}</label>
          <select id="inspector-target-select" class="select" data-path="${escapeHtml(item.filePath)}">
            ${item.targetOptions
              .map(
                (opt) =>
                  `<option value="${escapeHtml(opt.id)}" ${opt.id === currentTarget ? "selected" : ""}>
                    ${escapeHtml(localizeTargetOptionLabel(item, opt))}${opt.isRecommended ? tr.recommendedSuffix : ""}
                  </option>`
              )
              .join("")}
          </select>
        </div>

        ${renderMediaDetailSections(item)}
      </div>

      <div class="drawer-footer">
        <span class="form-hint">${tr.inspectorFooterHint}</span>
      </div>
    </aside>
  `;
}
