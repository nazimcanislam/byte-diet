import { escapeHtml, formatBytes } from "../format";
import { icons } from "../icons";
import { state } from "../state";
import type { ConversionItemResult } from "../types";

function renderStatusBadge(status: ConversionItemResult["status"]): string {
  if (status === "converted") return `<span class="badge ok">Dönüştürüldü</span>`;
  if (status === "skippedNotSmaller") return `<span class="badge warn">Atlandı (Küçülmedi)</span>`;
  if (status === "cancelled") return `<span class="badge">İptal Edildi</span>`;
  return `<span class="badge err">Hata</span>`;
}

export function renderQueueView(): string {
  let contentHtml = "";

  if (state.queueError) {
    contentHtml = `
      <div class="callout err">
        ${icons.alertTriangle(15)}
        <div class="callout-body">
          <div class="callout-title">Kuyruk Başlatılamadı</div>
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
          <h3 class="panel-title">${icons.layers(15)} Güvenli Dönüştürme Kuyruğu Çalışıyor</h3>
          <div class="topbar-right">
            <button id="btn-pause-queue" class="btn btn-sm" type="button">
              ${state.isQueuePaused ? `${icons.play(13)} Devam Et` : `${icons.pause(13)} Duraklat`}
            </button>
            <button id="btn-cancel-queue" class="btn btn-danger btn-sm" type="button" ${state.isCancellingQueue ? "disabled" : ""}>
              ${state.isCancellingQueue ? "İptal ediliyor..." : "İptal Et"}
            </button>
          </div>
        </div>
        <div class="panel-body">
          <div class="progress-meta">
            <span id="queue-progress-stats" class="num">
              <strong>${p.index}</strong> / ${p.total} dosya · Dönüştürülen: <strong>${p.convertedCount}</strong> · Atlanan: <strong>${p.skippedCount}</strong> · Hata: <strong>${p.failedCount}</strong> · Kazanç: <strong>${formatBytes(p.totalSavedBytes)}</strong>
            </span>
            <span id="queue-progress-pct" class="badge accent num">${p.paused ? `Duraklatıldı (%${pct})` : `%${pct}`}</span>
          </div>
          <div class="progress-track">
            <div id="queue-progress-fill" class="progress-fill" style="width: ${pct}%"></div>
          </div>
          <div id="queue-progress-file" class="progress-file mono">
            ${p.paused ? "Kuyruk duraklatıldı — devam etmek için 'Devam Et' butonuna tıklayın." : `Dönüştürülüyor: ${escapeHtml(p.currentFile)}`}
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
            ${icons.check(15)} Dönüştürme Raporu ${s.cancelled ? "(İptal Edildi)" : "(Tamamlandı)"}
          </h3>
          <button id="btn-rescan-after-convert" class="btn btn-primary btn-sm" type="button">
            ${icons.refresh(13)} Klasörü Yeniden Tara
          </button>
        </div>

        <div class="kpi-strip" style="grid-template-columns: repeat(3, minmax(0, 1fr));">
          <div class="kpi-cell highlight">
            <span class="kpi-label">Gerçekleşen Alan Kazancı</span>
            <span class="kpi-value">${formatBytes(s.totalSavedBytes)}</span>
            <span class="kpi-sub num">%${savedPct.toFixed(1)} tasarruf (${formatBytes(s.totalOriginalBytes)} → ${formatBytes(s.totalNewBytes)})</span>
          </div>
          <div class="kpi-cell">
            <span class="kpi-label">Output Klasörü Bütünlüğü</span>
            <span class="kpi-value">${s.totalFilesInOutput} dosya</span>
            <span class="kpi-sub">${s.convertedCount} dönüştürüldü · ${s.skippedNotSmallerCount} küçülmedi · ${s.failedCount} hata${s.copiedUnselectedCount > 0 ? ` · ${s.copiedUnselectedCount} korundu` : ""}</span>
          </div>
          <div class="kpi-cell">
            <span class="kpi-label">EXIF & Zaman Damgası</span>
            <span class="kpi-value" style="color: ${s.metadataWarningCount === 0 ? "var(--ok-text)" : "var(--warn-text)"};">
              ${s.metadataVerifiedCount} / ${s.convertedCount} doğrulandı
            </span>
            <span class="kpi-sub">${s.metadataWarningCount === 0 ? "Tüm metaveriler eksiksiz korundu" : `${s.metadataWarningCount} dosyada uyarı var`}</span>
          </div>
        </div>

        <div class="table-container" style="max-height: 460px;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Dosya</th>
                <th>Durum</th>
                <th>Kodlayıcı</th>
                <th>Boyut & Kazanç</th>
                <th>EXIF / Zaman</th>
                <th>Yedek / Açıklama</th>
              </tr>
            </thead>
            <tbody>
              ${s.results
                .map((res) => {
                  const metaText = res.metadataReport
                    ? `${res.metadataReport.timestampsPreserved && res.metadataReport.exifPreserved ? "✓" : "⚠"} ${escapeHtml(res.metadataReport.details)}`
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
          <h2>Aktif Dönüştürme Kuyruğu Yok</h2>
          <p>
            Klasör Denetimi ekranında taranan dosyaları işaretleyip <strong>Dönüştür</strong> butonuna
            tıkladığınızda canlı ilerleme ve EXIF doğrulama raporu burada görünür.
          </p>
          <div class="empty-actions">
            <button class="btn btn-primary" type="button" data-nav="folder">
              ${icons.folder(15)}
              <span>Klasör Denetimine Git</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <header class="topbar">
      <div class="topbar-left">
        <span class="topbar-title">Dönüştürme Kuyruğu</span>
      </div>
      <div class="topbar-right">
        <button class="btn btn-sm" type="button" data-nav="folder">
          ${icons.folder(14)}
          <span>Klasör Denetimi</span>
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
