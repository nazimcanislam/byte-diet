import appIconUrl from "../assets/app-icon.png";
import { escapeHtml } from "../format";
import { t } from "../i18n";
import { icons } from "../icons";
import { getEngineHealth, state } from "../state";

export function renderSidebar(): string {
  const tr = t();
  const health = getEngineHealth();
  const bloatedCount = state.scanReport?.bloatedCount ?? 0;

  let queuePill = "";
  if (state.isConverting && state.queueProgress) {
    queuePill = `<span class="nav-pill accent" id="sidebar-queue-pill">${state.queueProgress.index}/${state.queueProgress.total}</span>`;
  } else if (state.queueSummary) {
    queuePill = `<span class="nav-pill">${state.queueSummary.convertedCount}</span>`;
  }

  let settingsPill = "";
  if (health.level === "err") {
    settingsPill = `<span class="nav-pill err">!</span>`;
  } else if (health.level === "warn") {
    settingsPill = `<span class="nav-pill warn">!</span>`;
  }

  const dotClass =
    health.level === "loading"
      ? "dot pulse"
      : health.level === "ok"
        ? "dot ok"
        : health.level === "warn"
          ? "dot warn"
          : "dot err";

  return `
    <aside class="sidebar" aria-label="${escapeHtml(tr.navAriaLabel)}">
      <div class="sidebar-top">
        <div class="sidebar-brand">
          <img class="brand-mark-img" src="${appIconUrl}" alt="ByteDiet" width="30" height="30" draggable="false" />
          <div class="brand-text">
            <span class="brand-name">ByteDiet</span>
            <span class="brand-sub">${escapeHtml(tr.brandSub)}</span>
          </div>
        </div>

        <nav class="nav-section">
          <div class="nav-section-label">${escapeHtml(tr.navWorkspace)}</div>
          <button
            class="nav-item ${state.activeView === "folder" ? "active" : ""}"
            type="button"
            data-nav="folder"
          >
            <span class="nav-item-left">
              ${icons.folder(16)}
              <span>${escapeHtml(tr.navFolder)}</span>
            </span>
            ${bloatedCount > 0 ? `<span class="nav-pill warn" title="${escapeHtml(tr.bloatedCountTitle)}">${bloatedCount}</span>` : ""}
          </button>

          <button
            class="nav-item ${state.activeView === "single" ? "active" : ""}"
            type="button"
            data-nav="single"
          >
            <span class="nav-item-left">
              ${icons.fileSearch(16)}
              <span>${escapeHtml(tr.navSingle)}</span>
            </span>
          </button>

          <button
            class="nav-item ${state.activeView === "queue" ? "active" : ""}"
            type="button"
            data-nav="queue"
          >
            <span class="nav-item-left">
              ${icons.layers(16)}
              <span>${escapeHtml(tr.navQueue)}</span>
            </span>
            ${queuePill}
          </button>
        </nav>

        <nav class="nav-section">
          <div class="nav-section-label">${escapeHtml(tr.navSystem)}</div>
          <button
            class="nav-item ${state.activeView === "settings" ? "active" : ""}"
            type="button"
            data-nav="settings"
          >
            <span class="nav-item-left">
              ${icons.settings(16)}
              <span>${escapeHtml(tr.navSettings)}</span>
            </span>
            ${settingsPill}
          </button>
        </nav>
      </div>

      <div class="sidebar-footer">
        <button
          class="engine-health-btn"
          type="button"
          data-nav="settings"
          title="${escapeHtml(tr.engineStatusTitle)}"
        >
          <span class="${dotClass}"></span>
          <div class="engine-health-text">
            <span class="engine-health-title">${escapeHtml(health.label)}</span>
            <span class="engine-health-sub">${escapeHtml(health.sub)}</span>
          </div>
        </button>
      </div>
    </aside>
  `;
}
