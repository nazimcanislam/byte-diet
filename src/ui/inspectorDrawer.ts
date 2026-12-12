import { escapeHtml, formatBitrate, formatBytes, formatUnixTime } from "../format";
import { icons } from "../icons";
import { getItemEstimatedNewBytes, state } from "../state";
import type { MediaAnalysisReport } from "../types";

export function renderMediaDetailSections(r: MediaAnalysisReport): string {
  const isVideo = r.kind === "video";
  const bppParamsHtml = r.bppParameters
    ? `<div class="callout">
        ${icons.info(15)}
        <div class="callout-body">
          <div class="callout-title">BPP Eşik Hesabı</div>
          <div>${escapeHtml(r.bppParameters.resolutionTier)} (taban <span class="mono">${r.bppParameters.baseThreshold30fps.toFixed(3)}</span>) × FPS çarpanı <span class="mono">${r.bppParameters.fpsFactor.toFixed(3)}</span> (@ ${r.bppParameters.fpsUsed.toFixed(2)} FPS) = <strong class="mono">${r.bppParameters.finalThresholdBpp.toFixed(4)}</strong></div>
        </div>
      </div>`
    : "";

  const metaRows =
    r.metadata.tags.length > 0
      ? `<table class="meta-table">
          <thead><tr><th>Etiket</th><th>Değer</th><th>Kaynak</th></tr></thead>
          <tbody>
            ${r.metadata.tags
              .map(
                (t) =>
                  `<tr><td class="mono">${escapeHtml(t.key)}</td><td class="selectable">${escapeHtml(t.value)}</td><td>${escapeHtml(t.source)}</td></tr>`
              )
              .join("")}
          </tbody>
        </table>`
      : `<div class="form-hint">Ek EXIF veya konteyner etiketi bulunamadı (dosya zaman damgaları yine korunacaktır).</div>`;

  return `
    <div class="kv-grid">
      <div class="kv-card">
        <div class="kv-label">Çözünürlük & Kodek</div>
        <div class="kv-val">${r.width} × ${r.height}</div>
        <div class="kv-sub">${escapeHtml(r.codec)} (.${escapeHtml(r.extension)})</div>
      </div>
      ${
        isVideo
          ? `<div class="kv-card">
              <div class="kv-label">BPP / Eşik</div>
              <div class="kv-val">${r.bpp?.toFixed(4) ?? "-"}</div>
              <div class="kv-sub">Eşik: ${r.bppParameters?.finalThresholdBpp.toFixed(4) ?? "-"}</div>
            </div>
            <div class="kv-card">
              <div class="kv-label">FPS & Bit Hızı</div>
              <div class="kv-val">${r.fps?.toFixed(2) ?? "-"} FPS</div>
              <div class="kv-sub">${formatBitrate(r.bitrateBps)} (${escapeHtml(r.bitrateSource ?? "")})</div>
            </div>`
          : `<div class="kv-card">
              <div class="kv-label">Yoğunluk / Eşik</div>
              <div class="kv-val">${r.bytesPerPixel?.toFixed(3) ?? "-"} B/px</div>
              <div class="kv-sub">Eşik: ${r.densityThreshold?.toFixed(2) ?? "-"} B/px</div>
            </div>
            <div class="kv-card">
              <div class="kv-label">Şeffaflık (Alpha)</div>
              <div class="kv-val">${r.hasAlpha ? "Var" : "Yok"}</div>
              <div class="kv-sub">Piksel: ${escapeHtml(r.pixelFormat ?? "-")}</div>
            </div>`
      }
      <div class="kv-card">
        <div class="kv-label">EXIF & Zaman</div>
        <div class="kv-val">${r.metadata.exifTagCount} etiket</div>
        <div class="kv-sub">${escapeHtml(formatUnixTime(r.metadata.modifiedUnixSecs))}</div>
      </div>
    </div>

    <div class="callout ${r.isBloated ? "warn" : "ok"}">
      ${r.isBloated ? icons.alertTriangle(15) : icons.check(15)}
      <div class="callout-body">
        <div class="callout-title">${escapeHtml(r.diagnosisLabel)}</div>
        <div>${escapeHtml(r.reason)}</div>
        <div style="margin-top: 2px;"><strong>Öneri:</strong> ${escapeHtml(r.recommendation)}</div>
      </div>
    </div>

    ${bppParamsHtml}

    <div class="form-field">
      <div class="form-label">Dosya Yolu & Zaman Damgaları</div>
      <div class="form-hint mono selectable" style="word-break: break-all;">${escapeHtml(r.filePath)}</div>
      <div class="form-hint">
        Oluşturulma: ${escapeHtml(formatUnixTime(r.metadata.createdUnixSecs))} · Değiştirilme: ${escapeHtml(formatUnixTime(r.metadata.modifiedUnixSecs))}
      </div>
    </div>

    <div class="form-field">
      <div class="form-label">EXIF & Konteyner Etiketleri (${r.metadata.tags.length})</div>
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

  const currentTarget = state.targetMap.get(item.filePath) ?? item.defaultTarget;
  const estNew = getItemEstimatedNewBytes(item);
  const estSave = Math.max(0, item.sizeBytes - estNew);
  const estPct = item.sizeBytes > 0 ? (estSave / item.sizeBytes) * 100 : 0;

  return `
    <aside class="drawer" aria-label="Dosya İnceleme Paneli">
      <div class="drawer-header">
        <div class="drawer-title">
          ${item.kind === "video" ? icons.film(15) : icons.image(15)}
          <span title="${escapeHtml(item.fileName)}">${escapeHtml(item.fileName)}</span>
        </div>
        <button id="btn-close-drawer" class="btn btn-ghost btn-icon" type="button" title="Kapat (Esc)">
          ${icons.x(15)}
        </button>
      </div>

      <div class="drawer-body">
        <div class="kv-grid">
          <div class="kv-card">
            <div class="kv-label">Mevcut Boyut</div>
            <div class="kv-val">${formatBytes(item.sizeBytes)}</div>
            <div class="kv-sub">${item.kind === "video" ? "Video" : "Fotoğraf"}</div>
          </div>
          <div class="kv-card">
            <div class="kv-label">Tahmini Yeni Boyut</div>
            <div class="kv-val">${formatBytes(estNew)}</div>
            <div class="kv-sub ${estSave > 0 ? "savings-pos" : ""}">
              ${estSave > 0 ? `-${formatBytes(estSave)} (%${estPct.toFixed(1)})` : "Değişim yok"}
            </div>
          </div>
        </div>

        <div class="form-field">
          <label class="form-label" for="inspector-target-select">Hedef Format / Kodek</label>
          <select id="inspector-target-select" class="select" data-path="${escapeHtml(item.filePath)}">
            ${item.targetOptions
              .map(
                (opt) =>
                  `<option value="${escapeHtml(opt.id)}" ${opt.id === currentTarget ? "selected" : ""}>
                    ${escapeHtml(opt.label)}${opt.isRecommended ? " ★ Önerilen" : ""}
                  </option>`
              )
              .join("")}
          </select>
        </div>

        ${renderMediaDetailSections(item)}
      </div>

      <div class="drawer-footer">
        <span class="form-hint">Satırlar arası: <kbd>↑</kbd> <kbd>↓</kbd> · Kapat: <kbd>Esc</kbd></span>
      </div>
    </aside>
  `;
}
