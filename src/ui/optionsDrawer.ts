import { escapeHtml } from "../format";
import { icons } from "../icons";
import { getGpuVendorGroups, getSelectionTotals, state } from "../state";

export function renderOptionsDrawer(): string {
  if (state.rightDrawer !== "options") return "";

  const hasGpu = (state.ffmpegReport?.hardwareAccelerators.length ?? 0) > 0;
  const gpuVendors = getGpuVendorGroups();
  const activeGpuEncoders =
    state.selectedGpuVendor === "auto"
      ? (state.ffmpegReport?.hardwareAccelerators ?? [])
      : (state.ffmpegReport?.hardwareAccelerators ?? []).filter(
          (h) => h.vendor === state.selectedGpuVendor
        );

  const activeEncodersLabel =
    state.compressionProfile === "fast_gpu" && hasGpu
      ? `GPU (${state.selectedGpuVendor === "auto" ? "Otomatik" : state.selectedGpuVendor}): ${activeGpuEncoders.map((h) => h.encoder).join(", ")}`
      : "CPU: libsvtav1 / libx265 / libx264";

  const totals = getSelectionTotals();

  return `
    <aside class="drawer" aria-label="Dönüştürme Ayarları">
      <div class="drawer-header">
        <div class="drawer-title">
          ${icons.sliders(15)}
          <span>Dönüştürme Ayarları</span>
        </div>
        <button id="btn-close-drawer" class="btn btn-ghost btn-icon" type="button" title="Kapat (Esc)">
          ${icons.x(15)}
        </button>
      </div>

      <div class="drawer-body">
        <div class="form-field">
          <label class="form-label" for="select-profile">Sıkıştırma Profili</label>
          <select id="select-profile" class="select" ${state.isConverting ? "disabled" : ""}>
            <option value="fast_gpu" ${state.compressionProfile === "fast_gpu" ? "selected" : ""} ${!hasGpu ? "disabled" : ""}>
              Hızlı Mod — GPU ${hasGpu ? "(Önerilen)" : "(GPU Bulunamadı)"}
            </option>
            <option value="max_cpu" ${state.compressionProfile === "max_cpu" ? "selected" : ""}>
              Maksimum Sıkıştırma — CPU
            </option>
          </select>
          <div class="form-hint">
            ${
              state.compressionProfile === "fast_gpu"
                ? "Donanım hızlandırma ile çok hızlı dönüştürür; günlük kullanım için ideal hız/boyut dengesini sunar."
                : "En küçük dosya boyutunu hedefler; GPU moduna göre belirgin şekilde daha uzun sürer."
            }
          </div>
        </div>

        ${
          hasGpu && state.compressionProfile === "fast_gpu"
            ? `<div class="form-field">
                <label class="form-label" for="select-gpu-vendor">GPU Üreticisi</label>
                <select id="select-gpu-vendor" class="select" ${state.isConverting ? "disabled" : ""}>
                  <option value="auto" ${state.selectedGpuVendor === "auto" ? "selected" : ""}>
                    Otomatik (En Hızlı GPU)
                  </option>
                  ${gpuVendors
                    .map(
                      (g) =>
                        `<option value="${escapeHtml(g.vendor)}" ${state.selectedGpuVendor === g.vendor ? "selected" : ""}>
                          ${escapeHtml(g.vendor)} (${escapeHtml(g.encoders.join(", "))})
                        </option>`
                    )
                    .join("")}
                </select>
              </div>`
            : ""
        }

        <div class="callout">
          ${icons.cpu(15)}
          <div class="callout-body">
            <div class="callout-title">Aktif Kodlayıcı</div>
            <div class="mono" style="font-size: 11.5px;">${escapeHtml(activeEncodersLabel)}</div>
          </div>
        </div>

        <div class="form-field">
          <label class="form-label" for="select-backup-mode">Orijinal Dosyaların Güvenliği</label>
          <select id="select-backup-mode" class="select" ${state.isConverting ? "disabled" : ""}>
            <option value="keep_originals" ${state.backupMode === "keep_originals" ? "selected" : ""}>
              Orijinalleri Yerinde Bırak (En Güvenli)
            </option>
            <option value="backup_folder" ${state.backupMode === "backup_folder" ? "selected" : ""}>
              _yedek Klasörüne Taşı
            </option>
            <option value="trash" ${state.backupMode === "trash" ? "selected" : ""}>
              Sistem Çöp Kutusu'na Taşı
            </option>
          </select>
          <div class="form-hint">
            Orijinal dosyalar asla kalıcı silinmez; yeni dosya daha küçük değilse çıktı anında iptal edilir.
          </div>
        </div>

        <div class="form-field">
          <label class="form-label" for="select-output-mode">Çıktı (output) Klasör Düzeni</label>
          <select id="select-output-mode" class="select" ${state.isConverting ? "disabled" : ""}>
            <option value="preserve_structure" ${state.outputMode === "preserve_structure" ? "selected" : ""}>
              Mevcut klasör yapısını koru
            </option>
            <option value="flatten" ${state.outputMode === "flatten" ? "selected" : ""}>
              Her şeyi tek bir klasöre yerleştir
            </option>
          </select>
          <div class="form-hint">
            ${
              state.outputMode === "preserve_structure"
                ? "Alt klasör hiyerarşisi output/ içine aynen yansıtılır."
                : "Tüm dosyalar doğrudan output/ içine çakışma korumalı (_1, _2) adlandırmayla konur."
            }
          </div>
        </div>

        <label class="checkbox-label">
          <input
            id="chk-copy-skipped"
            type="checkbox"
            ${state.copySkippedToOutput ? "checked" : ""}
            ${state.isConverting ? "disabled" : ""}
          />
          <span>Dönüştürülmeyen (atlanan, hata alan, seçilmeyen) tüm dosyaları da <span class="mono">output</span> klasörüne kopyala</span>
        </label>
      </div>

      <div class="drawer-footer">
        <button id="btn-close-drawer-footer" class="btn btn-sm" type="button">Kapat</button>
        ${
          state.scanReport
            ? `<button id="btn-start-queue-drawer" class="btn btn-primary btn-sm" type="button" ${totals.selectedCount === 0 || state.isConverting ? "disabled" : ""}>
                ${icons.play(13)}
                <span>Başlat (${totals.selectedCount})</span>
              </button>`
            : ""
        }
      </div>
    </aside>
  `;
}
