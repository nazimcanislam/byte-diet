import { escapeHtml } from "../format";
import { t } from "../i18n";
import { icons } from "../icons";
import { getGpuVendorGroups, getSelectionTotals, state } from "../state";

export function renderOptionsDrawer(): string {
  if (state.rightDrawer !== "options") return "";

  const tr = t();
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
      ? `GPU (${state.selectedGpuVendor === "auto" ? tr.statusVendorAuto : state.selectedGpuVendor}): ${activeGpuEncoders.map((h) => h.encoder).join(", ")}`
      : "CPU: libsvtav1 / libx265 / libx264";

  const totals = getSelectionTotals();

  return `
    <aside class="drawer" aria-label="${escapeHtml(tr.optionsTitle)}">
      <div class="drawer-header">
        <div class="drawer-title">
          ${icons.sliders(15)}
          <span>${escapeHtml(tr.optionsTitle)}</span>
        </div>
        <button id="btn-close-drawer" class="btn btn-ghost btn-icon" type="button" title="${escapeHtml(tr.closeShortcutTitle)}">
          ${icons.x(15)}
        </button>
      </div>

      <div class="drawer-body">
        <div class="form-field">
          <label class="form-label" for="select-profile">${escapeHtml(tr.compressionProfile)}</label>
          <select id="select-profile" class="select" ${state.isConverting ? "disabled" : ""}>
            <option value="fast_gpu" ${state.compressionProfile === "fast_gpu" ? "selected" : ""} ${!hasGpu ? "disabled" : ""}>
              ${escapeHtml(tr.profileFastGpu(hasGpu))}
            </option>
            <option value="max_cpu" ${state.compressionProfile === "max_cpu" ? "selected" : ""}>
              ${escapeHtml(tr.profileMaxCpu)}
            </option>
          </select>
          <div class="form-hint">
            ${escapeHtml(state.compressionProfile === "fast_gpu" ? tr.profileFastGpuHint : tr.profileMaxCpuHint)}
          </div>
        </div>

        ${
          hasGpu && state.compressionProfile === "fast_gpu"
            ? `<div class="form-field">
                <label class="form-label" for="select-gpu-vendor">${escapeHtml(tr.gpuVendorLabel)}</label>
                <select id="select-gpu-vendor" class="select" ${state.isConverting ? "disabled" : ""}>
                  <option value="auto" ${state.selectedGpuVendor === "auto" ? "selected" : ""}>
                    ${escapeHtml(tr.gpuVendorAuto)}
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
            <div class="callout-title">${escapeHtml(tr.activeEncoderTitle)}</div>
            <div class="mono" style="font-size: 11.5px;">${escapeHtml(activeEncodersLabel)}</div>
          </div>
        </div>

        <div class="form-field">
          <label class="form-label" for="select-backup-mode">${escapeHtml(tr.origSafetyLabel)}</label>
          <select id="select-backup-mode" class="select" ${state.isConverting ? "disabled" : ""}>
            <option value="keep_originals" ${state.backupMode === "keep_originals" ? "selected" : ""}>
              ${escapeHtml(tr.backupKeep)}
            </option>
            <option value="backup_folder" ${state.backupMode === "backup_folder" ? "selected" : ""}>
              ${escapeHtml(tr.backupFolder)}
            </option>
            <option value="trash" ${state.backupMode === "trash" ? "selected" : ""}>
              ${escapeHtml(tr.backupTrash)}
            </option>
          </select>
          <div class="form-hint">
            ${escapeHtml(tr.backupHint)}
          </div>
        </div>

        <div class="form-field">
          <label class="form-label" for="select-output-mode">${escapeHtml(tr.outputLayoutLabel)}</label>
          <select id="select-output-mode" class="select" ${state.isConverting ? "disabled" : ""}>
            <option value="preserve_structure" ${state.outputMode === "preserve_structure" ? "selected" : ""}>
              ${escapeHtml(tr.outputPreserve)}
            </option>
            <option value="flatten" ${state.outputMode === "flatten" ? "selected" : ""}>
              ${escapeHtml(tr.outputFlatten)}
            </option>
          </select>
          <div class="form-hint">
            ${escapeHtml(state.outputMode === "preserve_structure" ? tr.outputPreserveHint : tr.outputFlattenHint)}
          </div>
        </div>

        <label class="checkbox-label">
          <input
            id="chk-copy-skipped"
            type="checkbox"
            ${state.copySkippedToOutput ? "checked" : ""}
            ${state.isConverting ? "disabled" : ""}
          />
          <span>${tr.copySkippedLabel}</span>
        </label>
      </div>

      <div class="drawer-footer">
        <button id="btn-close-drawer-footer" class="btn btn-sm" type="button">${escapeHtml(tr.close)}</button>
        ${
          state.scanReport
            ? `<button id="btn-start-queue-drawer" class="btn btn-primary btn-sm" type="button" ${totals.selectedCount === 0 || state.isConverting ? "disabled" : ""}>
                ${icons.play(13)}
                <span>${escapeHtml(tr.startCount(totals.selectedCount))}</span>
              </button>`
            : ""
        }
      </div>
    </aside>
  `;
}
