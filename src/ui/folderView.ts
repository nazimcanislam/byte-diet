import { escapeHtml, formatBytes, getRelativeFolder } from "../format";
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
  const pct =
    state.scanProgress.total > 0
      ? Math.round((state.scanProgress.processed / state.scanProgress.total) * 100)
      : 0;

  return `
    <div class="progress-banner">
      <div class="progress-header">
        <span id="scan-progress-stats" class="num">
          <strong>${state.scanProgress.processed}</strong> / ${state.scanProgress.total || "?"} dosya analiz edildi · <strong>${state.scanProgress.bloatedCount}</strong> şişkin bulundu
        </span>
        <div class="topbar-right">
          <span id="scan-progress-pct" class="badge accent num">%${pct}</span>
          <button id="btn-cancel-scan" class="btn btn-danger btn-sm" type="button" ${state.isCancellingScan ? "disabled" : ""}>
            ${state.isCancellingScan ? "İptal ediliyor..." : "İptal Et"}
          </button>
        </div>
      </div>
      <div class="progress-track">
        <div id="scan-progress-fill" class="progress-fill" style="width: ${pct}%"></div>
      </div>
      <div id="scan-progress-file" class="progress-file mono">
        İşlenen: ${escapeHtml(state.scanProgress.currentFile)}
      </div>
    </div>
  `;
}

function renderEmptyWelcome(ready: boolean): string {
  return `
    <div class="empty-canvas">
      <div class="empty-card">
        <div class="empty-icon">${icons.folderOpen(24)}</div>
        <h2>Denetlenecek Medya Klasörünü Seçin</h2>
        <p>
          ByteDiet klasörünüzü salt okunur tarar, video BPP ve fotoğraf piksel yoğunluğunu ölçerek
          yalnızca gereksiz yer kaplayan dosyaları raporlar.
        </p>
        <div class="empty-actions">
          <button id="btn-empty-pick-folder" class="btn btn-primary" type="button" ${!ready || state.isScanning ? "disabled" : ""}>
            ${icons.folder(15)}
            <span>Klasör Seç</span>
          </button>
          <button id="btn-empty-single" class="btn" type="button" ${!ready ? "disabled" : ""}>
            ${icons.fileSearch(15)}
            <span>Tekil Dosya Testi</span>
          </button>
        </div>
        <div class="kbd-hint">
          Veya bir klasörü doğrudan pencereye sürükleyip bırakın · Kısayol: <kbd>Ctrl+O</kbd>
        </div>
      </div>
    </div>
  `;
}

function renderAuditWorkspace(): string {
  const report = state.scanReport;
  if (!report) return "";

  const totals = getSelectionTotals();
  const visibleItems = getFilteredSortedItems();
  const allVisibleSelected =
    visibleItems.length > 0 && visibleItems.every((i) => state.selectedMap.get(i.filePath) === true);

  return `
    <div class="kpi-strip">
      <div class="kpi-cell">
        <span class="kpi-label">Taranan Medya ${report.cancelled ? "(Kısmi)" : ""}</span>
        <span class="kpi-value">${report.analyzedCount} dosya</span>
        <span class="kpi-sub">${report.videoCount} video · ${report.photoCount} fotoğraf · ${(report.durationMs / 1000).toFixed(2)} sn</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-label">Şişkin / Verimsiz</span>
        <span class="kpi-value">${report.bloatedCount} dosya</span>
        <span class="kpi-sub">${report.efficientCount} dosya zaten verimli</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-label">Seçili Dosyalar</span>
        <span class="kpi-value">${totals.selectedCount} dosya</span>
        <span class="kpi-sub num">${formatBytes(totals.selectedOrigBytes)} → ${formatBytes(totals.selectedNewBytes)}</span>
      </div>
      <div class="kpi-cell highlight">
        <span class="kpi-label">Tahmini Alan Kazancı</span>
        <span class="kpi-value">${formatBytes(totals.selectedSavingsBytes)}</span>
        <span class="kpi-sub num">Seçililerde %${totals.selectedSavingsPct.toFixed(1)} tasarruf</span>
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
            placeholder="Dosya ara... (Ctrl+F)"
            value="${escapeHtml(state.searchQuery)}"
            style="width: 190px;"
          />
        </div>

        <select id="filter-kind" class="select select-sm" aria-label="Filtre">
          <option value="all" ${state.filterKind === "all" ? "selected" : ""}>Tümü (${report.analyzedCount})</option>
          <option value="bloated" ${state.filterKind === "bloated" ? "selected" : ""}>Şişkinler (${report.bloatedCount})</option>
          <option value="efficient" ${state.filterKind === "efficient" ? "selected" : ""}>Verimliler (${report.efficientCount})</option>
          <option value="video" ${state.filterKind === "video" ? "selected" : ""}>Videolar (${report.videoCount})</option>
          <option value="photo" ${state.filterKind === "photo" ? "selected" : ""}>Fotoğraflar (${report.photoCount})</option>
        </select>

        <select id="sort-by" class="select select-sm" aria-label="Sıralama">
          <option value="savings" ${state.sortBy === "savings" ? "selected" : ""}>Sırala: Kazanç</option>
          <option value="size" ${state.sortBy === "size" ? "selected" : ""}>Sırala: Boyut</option>
          <option value="density" ${state.sortBy === "density" ? "selected" : ""}>Sırala: Yoğunluk</option>
          <option value="name" ${state.sortBy === "name" ? "selected" : ""}>Sırala: Ad</option>
        </select>

        <span class="subtoolbar-divider"></span>

        <button id="btn-select-bloated" class="btn btn-ghost btn-sm" type="button">Şişkinleri Seç</button>
        <button id="btn-select-all" class="btn btn-ghost btn-sm" type="button">Tümü</button>
        <button id="btn-select-none" class="btn btn-ghost btn-sm" type="button">Temizle</button>
      </div>

      <div class="subtoolbar-group">
        <select id="bulk-video-target" class="select select-sm" title="Tüm videolar için toplu hedef seç">
          <option value="" ${state.bulkVideoTarget === "" ? "selected" : ""}>Video Hedefi...</option>
          ${state.bulkVideoTarget === "custom" ? `<option value="custom" selected>Video: Özel</option>` : ""}
          <option value="same" ${state.bulkVideoTarget === "same" ? "selected" : ""}>Video: Orijinal Kodek</option>
          <option value="h264" ${state.bulkVideoTarget === "h264" ? "selected" : ""}>Video: H.264</option>
          <option value="hevc" ${state.bulkVideoTarget === "hevc" ? "selected" : ""}>Video: H.265 (HEVC)</option>
          <option value="av1" ${state.bulkVideoTarget === "av1" ? "selected" : ""}>Video: AV1</option>
        </select>

        <select id="bulk-photo-target" class="select select-sm" title="Tüm fotoğraflar için toplu hedef seç">
          <option value="" ${state.bulkPhotoTarget === "" ? "selected" : ""}>Fotoğraf Hedefi...</option>
          ${state.bulkPhotoTarget === "custom" ? `<option value="custom" selected>Foto: Özel</option>` : ""}
          <option value="same" ${state.bulkPhotoTarget === "same" ? "selected" : ""}>Foto: Orijinal Format</option>
          <option value="jpg" ${state.bulkPhotoTarget === "jpg" ? "selected" : ""}>Foto: JPG</option>
          <option value="webp" ${state.bulkPhotoTarget === "webp" ? "selected" : ""}>Foto: WebP</option>
          <option value="heic" ${state.bulkPhotoTarget === "heic" ? "selected" : ""}>Foto: HEIC</option>
          <option value="avif" ${state.bulkPhotoTarget === "avif" ? "selected" : ""}>Foto: AVIF</option>
        </select>
      </div>
    </div>

    <div class="table-container">
      ${
        visibleItems.length === 0
          ? `<div class="empty-canvas"><div class="form-hint">Filtre kriterlerine uyan dosya bulunamadı.</div></div>`
          : `<table class="data-table">
              <thead>
                <tr>
                  <th style="width: 36px;">
                    <input id="chk-visible-all" type="checkbox" title="Görünenleri Seç/Bırak" ${allVisibleSelected ? "checked" : ""} />
                  </th>
                  <th>Dosya</th>
                  <th>Özellikler</th>
                  <th>Yoğunluk / BPP</th>
                  <th>Teşhis</th>
                  <th>Hedef</th>
                  <th>Boyut → Tahmini</th>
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

                    const densityCell =
                      item.kind === "video"
                        ? `<div class="num"><strong>${item.bpp?.toFixed(3) ?? "-"}</strong> BPP</div>
                           <div class="cell-sub num">Eşik ${item.bppParameters?.finalThresholdBpp.toFixed(3) ?? "-"}</div>`
                        : `<div class="num"><strong>${item.bytesPerPixel?.toFixed(3) ?? "-"}</strong> B/px</div>
                           <div class="cell-sub num">Eşik ${item.densityThreshold?.toFixed(2) ?? "-"}${item.hasAlpha ? " · Alpha" : ""}</div>`;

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
                            <span class="badge badge-kind">${item.kind === "video" ? "VİDEO" : "FOTO"}</span>
                            <span class="cell-filename" title="${escapeHtml(item.fileName)}">${escapeHtml(item.fileName)}</span>
                          </div>
                          <div class="cell-sub" title="${escapeHtml(item.filePath)}">
                            ${escapeHtml(getRelativeFolder(item.filePath, report.folderPath))}
                          </div>
                        </td>
                        <td>${specsCell}</td>
                        <td>${densityCell}</td>
                        <td>
                          <span class="badge ${item.isBloated ? "warn" : "ok"}" title="${escapeHtml(item.reason)}">
                            ${escapeHtml(item.diagnosisLabel)}
                          </span>
                        </td>
                        <td class="row-select-cell">
                          <select class="select select-sm row-target" data-path="${escapeHtml(item.filePath)}">
                            ${item.targetOptions
                              .map(
                                (opt) =>
                                  `<option value="${escapeHtml(opt.id)}" ${opt.id === currentTarget ? "selected" : ""}>
                                    ${escapeHtml(opt.label)}${opt.isRecommended ? " ★" : ""}
                                  </option>`
                              )
                              .join("")}
                          </select>
                        </td>
                        <td class="num">
                          <div>${formatBytes(item.sizeBytes)} → <strong>${formatBytes(estNew)}</strong></div>
                          <div class="${estSave > 0 ? "savings-pos" : "cell-sub"}">
                            ${estSave > 0 ? `-${formatBytes(estSave)} (%${estPct.toFixed(1)})` : "Değişim yok"}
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
                    <summary>Okunamayan / hata alan dosyalar (${report.errors.length})${state.copySkippedToOutput ? " — output klasörüne aynen kopyalanacak" : ""}</summary>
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
                    <summary>Medya dışı diğer dosyalar (${report.unrecognizedFiles.length})${state.copySkippedToOutput ? " — output klasörüne aynen kopyalanacak" : ""}</summary>
                    <ul class="simple-list">
                      ${report.unrecognizedFiles
                        .slice(0, 100)
                        .map((p) => `<li class="mono">${escapeHtml(p)}</li>`)
                        .join("")}
                      ${
                        report.unrecognizedFiles.length > 100
                          ? `<li>... ve ${report.unrecognizedFiles.length - 100} dosya daha</li>`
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
          placeholder="Klasör yolu seçin veya yapıştırın..."
          value="${escapeHtml(state.folderPathInput)}"
        />
        <button id="btn-pick-folder" class="btn" type="button" ${!ready || state.isScanning ? "disabled" : ""}>
          ${icons.folder(14)}
          <span>Klasör Seç</span>
        </button>
        <button id="btn-scan-folder" class="btn" type="button" ${!ready || state.isScanning ? "disabled" : ""}>
          ${icons.refresh(14)}
          <span>${state.isScanning ? "Taranıyor..." : "Tara"}</span>
        </button>
        <label class="checkbox-label" title="Alt klasörleri de tara (_yedek ve output otomatik atlanır)">
          <input id="chk-subfolders" type="checkbox" ${state.includeSubfolders ? "checked" : ""} ${state.isScanning ? "disabled" : ""} />
          <span>Alt klasörler</span>
        </label>
      </div>

      <div class="topbar-right">
        <button
          id="btn-toggle-options"
          class="btn ${state.rightDrawer === "options" ? "btn-active-toggle" : ""}"
          type="button"
          title="Sıkıştırma, GPU, yedekleme ve çıktı ayarları"
        >
          ${icons.sliders(14)}
          <span>Ayarlar</span>
        </button>
        ${
          state.scanReport
            ? `<button id="btn-start-queue" class="btn btn-primary" type="button" ${totals.selectedCount === 0 || state.isConverting ? "disabled" : ""}>
                ${icons.play(13)}
                <span>${state.isConverting ? "Dönüştürülüyor..." : `Dönüştür (${totals.selectedCount})`}</span>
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
