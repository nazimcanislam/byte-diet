import { escapeHtml } from "../format";
import {
  getActiveLanguage,
  localizeBinarySource,
  localizeHeicSupport,
  t,
} from "../i18n";
import { icons } from "../icons";
import { getCurrentPlatform, state } from "../state";
import type { AppPlatform, BinaryStatus } from "../types";

const OS_TOOL_PATHS: Record<
  AppPlatform,
  {
    ffmpegInstallCmd: string;
    magickInstallCmd: string;
    ffmpegExample: string;
    ffprobeExample: string;
    magickExample: string;
  }
> = {
  windows: {
    ffmpegInstallCmd: "winget install Gyan.FFmpeg",
    magickInstallCmd: "winget install ImageMagick.ImageMagick",
    ffmpegExample: "C:\\ffmpeg\\bin\\ffmpeg.exe",
    ffprobeExample: "C:\\ffmpeg\\bin\\ffprobe.exe",
    magickExample: "C:\\Program Files\\ImageMagick-7.1.2-Q16-HDRI\\magick.exe",
  },
  macos: {
    ffmpegInstallCmd: "brew install ffmpeg",
    magickInstallCmd: "brew install imagemagick",
    ffmpegExample: "/opt/homebrew/bin/ffmpeg",
    ffprobeExample: "/opt/homebrew/bin/ffprobe",
    magickExample: "/opt/homebrew/bin/magick",
  },
  linux: {
    ffmpegInstallCmd: "sudo apt install ffmpeg",
    magickInstallCmd: "sudo apt install imagemagick",
    ffmpegExample: "/usr/bin/ffmpeg",
    ffprobeExample: "/usr/bin/ffprobe",
    magickExample: "/usr/bin/magick",
  },
};

function renderEngineCard(title: string, subtitle: string, bin?: BinaryStatus): string {
  const tr = t();
  const found = Boolean(bin?.found);
  return `
    <div class="engine-card">
      <div class="engine-card-head">
        <span class="engine-card-name">${title}</span>
        <span class="badge ${found ? "ok" : "err"}">${found ? tr.engineStatusReady : tr.engineStatusMissing}</span>
      </div>
      <div class="form-hint">${subtitle}</div>
      ${
        found
          ? `<div class="engine-card-path mono selectable" title="${escapeHtml(bin?.path ?? "")}">${escapeHtml(bin?.path ?? "")}</div>
             <div class="form-hint">${escapeHtml(tr.engineSourceLabel(localizeBinarySource(bin?.source ?? "-")))}</div>`
          : `<div class="form-hint" style="color: var(--err-text);">${escapeHtml(bin?.error ?? tr.engineNotFound)}</div>`
      }
    </div>
  `;
}

export function renderSettingsView(): string {
  const tr = t();
  const report = state.ffmpegReport;
  const hwList = report?.hardwareAccelerators ?? [];
  const platform = getCurrentPlatform();
  const heic = report?.heicSupport;
  const localizedHeic = heic ? localizeHeicSupport(heic, platform) : null;
  const osPaths = OS_TOOL_PATHS[platform];
  const resolvedLangLabel = getActiveLanguage() === "tr" ? "Türkçe" : "English";

  return `
    <header class="topbar">
      <div class="topbar-left">
        <span class="topbar-title">${escapeHtml(tr.settingsTitle)}</span>
      </div>
      <div class="topbar-right">
        <button id="btn-recheck-ffmpeg" class="btn btn-sm" type="button" ${state.isCheckingFfmpeg ? "disabled" : ""}>
          ${icons.refresh(13)}
          <span>${state.isCheckingFfmpeg ? tr.scanning : tr.rescanEngines}</span>
        </button>
      </div>
    </header>

    <div class="workspace-scroll">
      <div class="workspace-scroll-inner">
        ${
          state.settingsError
            ? `<div class="callout err">
                ${icons.alertTriangle(15)}
                <div class="callout-body">${escapeHtml(state.settingsError)}</div>
              </div>`
            : ""
        }

        <section class="panel">
          <div class="panel-header">
            <h3 class="panel-title">${icons.globe(15)} ${escapeHtml(tr.languageSectionTitle)}</h3>
            <div class="segmented" role="group" aria-label="${escapeHtml(tr.languageAriaLabel)}">
              <button class="segmented-btn ${state.languageMode === "system" ? "active" : ""}" type="button" data-lang-choice="system">
                ${icons.monitor(13)} ${escapeHtml(tr.languageSystem)}
              </button>
              <button class="segmented-btn ${state.languageMode === "en" ? "active" : ""}" type="button" data-lang-choice="en">
                English
              </button>
              <button class="segmented-btn ${state.languageMode === "tr" ? "active" : ""}" type="button" data-lang-choice="tr">
                Türkçe
              </button>
            </div>
          </div>
          <div class="panel-body">
            <div class="form-hint">
              ${tr.languageHint(resolvedLangLabel)}
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <h3 class="panel-title">${icons.sun(15)} ${escapeHtml(tr.appearanceAndTheme)}</h3>
            <div class="segmented" role="group" aria-label="${escapeHtml(tr.themeAriaLabel)}">
              <button class="segmented-btn ${state.themeMode === "system" ? "active" : ""}" type="button" data-theme-choice="system">
                ${icons.monitor(13)} ${escapeHtml(tr.themeSystem)}
              </button>
              <button class="segmented-btn ${state.themeMode === "light" ? "active" : ""}" type="button" data-theme-choice="light">
                ${icons.sun(13)} ${escapeHtml(tr.themeLight)}
              </button>
              <button class="segmented-btn ${state.themeMode === "dark" ? "active" : ""}" type="button" data-theme-choice="dark">
                ${icons.moon(13)} ${escapeHtml(tr.themeDark)}
              </button>
            </div>
          </div>
          <div class="panel-body">
            <div class="form-hint">
              ${tr.themeHint}
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <h3 class="panel-title">${icons.cpu(15)} ${escapeHtml(tr.enginesAndGpuTitle)}</h3>
          </div>
          <div class="panel-body">
            <div class="engine-grid">
              ${renderEngineCard("FFmpeg", tr.engineFfmpegSub, report?.ffmpeg)}
              ${renderEngineCard("FFprobe", tr.engineFfprobeSub, report?.ffprobe)}
              ${renderEngineCard("ImageMagick", tr.engineMagickSub, report?.magick)}
            </div>

            ${
              !report?.ffmpeg.found || !report?.ffprobe.found || !report?.magick.found
                ? `<div class="callout warn">
                    ${icons.alertTriangle(15)}
                    <div class="callout-body">
                      <div class="callout-title">${escapeHtml(tr.quickInstallTitle(platform))}</div>
                      ${!report?.ffmpeg.found || !report?.ffprobe.found ? `<div>${escapeHtml(tr.videoEngineLabel)} <code class="mono selectable">${escapeHtml(osPaths.ffmpegInstallCmd)}</code></div>` : ""}
                      ${!report?.magick.found ? `<div>${escapeHtml(tr.photoEngineLabel)} <code class="mono selectable">${escapeHtml(osPaths.magickInstallCmd)}</code></div>` : ""}
                    </div>
                  </div>`
                : ""
            }

            <div class="form-field">
              <div class="form-label">${escapeHtml(tr.verifiedGpusLabel(hwList.length))}</div>
              ${
                hwList.length > 0
                  ? `<div style="display: flex; flex-wrap: wrap; gap: 6px;">
                      ${hwList
                        .map(
                          (hw) =>
                            `<span class="badge ok">
                              <strong>${escapeHtml(hw.vendor)}</strong> · <span class="mono">${escapeHtml(hw.encoder)}</span> (${escapeHtml(hw.codec)})
                            </span>`
                        )
                        .join("")}
                    </div>`
                  : `<div class="form-hint">${escapeHtml(tr.noGpusHint)}</div>`
              }
            </div>

            ${
              heic?.hasWarning && localizedHeic
                ? `<div class="callout warn">
                    ${icons.alertTriangle(15)}
                    <div class="callout-body">
                      <div class="callout-title">${escapeHtml(localizedHeic.title)}</div>
                      <div><strong>${escapeHtml(tr.reasonPrefix)}</strong> ${escapeHtml(localizedHeic.reason)}</div>
                      <div><strong>${escapeHtml(tr.solutionPrefix)}</strong> ${escapeHtml(localizedHeic.solution)}</div>
                    </div>
                  </div>`
                : heic
                  ? `<div class="callout ok">
                      ${icons.check(15)}
                      <div class="callout-body">
                        <div class="callout-title">${escapeHtml(tr.heicActiveTitle)}</div>
                        <div>${escapeHtml(tr.heicActiveDesc)}</div>
                      </div>
                    </div>`
                  : ""
            }
          </div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <h3 class="panel-title">${icons.settings(15)} ${escapeHtml(tr.customPathsTitle)}</h3>
          </div>
          <div class="panel-body">
            <div class="form-field">
              <label class="form-label" for="input-ffmpeg">${escapeHtml(tr.ffmpegPathLabel)}</label>
              <div class="form-row">
                <input id="input-ffmpeg" class="input mono" type="text" placeholder="${escapeHtml(`${tr.examplePrefix} ${osPaths.ffmpegExample}`)}" value="${escapeHtml(report?.customFfmpegPath ?? "")}" />
                <button id="btn-browse-ffmpeg" class="btn" type="button">${escapeHtml(tr.browse)}</button>
              </div>
            </div>

            <div class="form-field">
              <label class="form-label" for="input-ffprobe">${escapeHtml(tr.ffprobePathLabel)}</label>
              <div class="form-row">
                <input id="input-ffprobe" class="input mono" type="text" placeholder="${escapeHtml(`${tr.examplePrefix} ${osPaths.ffprobeExample}`)}" value="${escapeHtml(report?.customFfprobePath ?? "")}" />
                <button id="btn-browse-ffprobe" class="btn" type="button">${escapeHtml(tr.browse)}</button>
              </div>
            </div>

            <div class="form-field">
              <label class="form-label" for="input-magick">${escapeHtml(tr.magickPathLabel)}</label>
              <div class="form-row">
                <input id="input-magick" class="input mono" type="text" placeholder="${escapeHtml(`${tr.examplePrefix} ${osPaths.magickExample}`)}" value="${escapeHtml(report?.customMagickPath ?? "")}" />
                <button id="btn-browse-magick" class="btn" type="button">${escapeHtml(tr.browse)}</button>
              </div>
            </div>

            <div class="form-row">
              <button id="btn-save-paths" class="btn btn-primary" type="button" ${state.isCheckingFfmpeg ? "disabled" : ""}>
                ${escapeHtml(tr.saveAndRescan)}
              </button>
            </div>

            ${
              report?.searchedLocations.length
                ? `<details>
                    <summary class="form-hint" style="cursor: pointer;">${escapeHtml(tr.searchedLocations(report.searchedLocations.length))}</summary>
                    <ul class="simple-list">
                      ${report.searchedLocations.map((loc) => `<li class="mono">${escapeHtml(loc)}</li>`).join("")}
                    </ul>
                  </details>`
                : ""
            }
          </div>
        </section>
      </div>
    </div>
  `;
}
