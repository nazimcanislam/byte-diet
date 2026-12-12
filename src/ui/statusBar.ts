import { escapeHtml, formatBytes } from "../format";
import { icons } from "../icons";
import { getEngineHealth, getSelectionTotals, state } from "../state";

export function renderStatusBar(): string {
  const health = getEngineHealth();
  const totals = getSelectionTotals();

  const dotClass =
    health.level === "loading"
      ? "dot pulse"
      : health.level === "ok"
        ? "dot ok"
        : health.level === "warn"
          ? "dot warn"
          : "dot err";

  const hasGpu = health.gpuCount > 0;
  const profileLabel =
    state.compressionProfile === "fast_gpu" && hasGpu
      ? `Hızlı GPU (${state.selectedGpuVendor === "auto" ? "Otomatik" : state.selectedGpuVendor})`
      : "Maks. Sıkıştırma (CPU)";

  const themeLabel =
    state.themeMode === "system"
      ? "Tema: Sistem"
      : state.themeMode === "dark"
        ? "Tema: Koyu"
        : "Tema: Açık";

  return `
    <footer class="statusbar" role="status">
      <div class="statusbar-group">
        <span class="statusbar-item clickable" data-nav="settings" title="Motor ve GPU ayarlarını aç">
          <span class="${dotClass}"></span>
          <span>${escapeHtml(health.label)}</span>
        </span>
        <span class="statusbar-sep"></span>
        <span class="statusbar-item clickable" id="statusbar-profile" title="Dönüştürme ayarlarını aç">
          ${icons.cpu(12)}
          <span>${escapeHtml(profileLabel)}</span>
        </span>
      </div>

      <div class="statusbar-group">
        ${
          state.scanReport
            ? `<span class="statusbar-item num">
                Seçili: <strong>${totals.selectedCount}</strong> / ${state.scanReport.analyzedCount} · Kazanç: <strong>${formatBytes(totals.selectedSavingsBytes)}</strong> (%${totals.selectedSavingsPct.toFixed(1)})
              </span>
              <span class="statusbar-sep"></span>`
            : ""
        }
        <span class="statusbar-item clickable" id="statusbar-theme" title="Temayı değiştir (Sistem / Açık / Koyu)">
          ${state.themeMode === "dark" ? icons.moon(12) : state.themeMode === "light" ? icons.sun(12) : icons.monitor(12)}
          <span>${themeLabel}</span>
        </span>
      </div>
    </footer>
  `;
}
