import { escapeHtml, formatBytes } from "../format";
import { t } from "../i18n";
import { icons } from "../icons";
import { getEngineHealth, getSelectionTotals, state } from "../state";

export function renderStatusBar(): string {
  const tr = t();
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
      ? tr.statusProfileGpu(
          state.selectedGpuVendor === "auto" ? tr.statusVendorAuto : state.selectedGpuVendor
        )
      : tr.statusProfileCpu;

  const themeLabel =
    state.themeMode === "system"
      ? tr.statusThemeSystem
      : state.themeMode === "dark"
        ? tr.statusThemeDark
        : tr.statusThemeLight;

  return `
    <footer class="statusbar" role="status">
      <div class="statusbar-group">
        <span class="statusbar-item clickable" data-nav="settings" title="${escapeHtml(tr.statusOpenEngineSettings)}">
          <span class="${dotClass}"></span>
          <span>${escapeHtml(health.label)}</span>
        </span>
        <span class="statusbar-sep"></span>
        <span class="statusbar-item clickable" id="statusbar-profile" title="${escapeHtml(tr.statusOpenOptions)}">
          ${icons.cpu(12)}
          <span>${escapeHtml(profileLabel)}</span>
        </span>
      </div>

      <div class="statusbar-group">
        ${
          state.scanReport
            ? `<span class="statusbar-item num">
                ${tr.statusSelectedSummary(
                  totals.selectedCount,
                  state.scanReport.analyzedCount,
                  formatBytes(totals.selectedSavingsBytes),
                  totals.selectedSavingsPct.toFixed(1)
                )}
              </span>
              <span class="statusbar-sep"></span>`
            : ""
        }
        <span class="statusbar-item clickable" id="statusbar-theme" title="${escapeHtml(tr.statusThemeTitle)}">
          ${state.themeMode === "dark" ? icons.moon(12) : state.themeMode === "light" ? icons.sun(12) : icons.monitor(12)}
          <span>${escapeHtml(themeLabel)}</span>
        </span>
      </div>
    </footer>
  `;
}
