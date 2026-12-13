import { escapeHtml } from "../format";
import { icons } from "../icons";
import { getCurrentPlatform, state } from "../state";
import type { AppPlatform, BinaryStatus } from "../types";

const OS_TOOL_HINTS: Record<
  AppPlatform,
  {
    installTitle: string;
    ffmpegInstallCmd: string;
    magickInstallCmd: string;
    ffmpegPlaceholder: string;
    ffprobePlaceholder: string;
    magickPlaceholder: string;
  }
> = {
  windows: {
    installTitle: "Hızlı Kurulum Komutları (Windows)",
    ffmpegInstallCmd: "winget install Gyan.FFmpeg",
    magickInstallCmd: "winget install ImageMagick.ImageMagick",
    ffmpegPlaceholder: "Örn: C:\\ffmpeg\\bin\\ffmpeg.exe",
    ffprobePlaceholder: "Örn: C:\\ffmpeg\\bin\\ffprobe.exe",
    magickPlaceholder: "Örn: C:\\Program Files\\ImageMagick-7.1.2-Q16-HDRI\\magick.exe",
  },
  macos: {
    installTitle: "Hızlı Kurulum Komutları (macOS — Homebrew)",
    ffmpegInstallCmd: "brew install ffmpeg",
    magickInstallCmd: "brew install imagemagick",
    ffmpegPlaceholder: "Örn: /opt/homebrew/bin/ffmpeg",
    ffprobePlaceholder: "Örn: /opt/homebrew/bin/ffprobe",
    magickPlaceholder: "Örn: /opt/homebrew/bin/magick",
  },
  linux: {
    installTitle: "Hızlı Kurulum Komutları (Linux)",
    ffmpegInstallCmd: "sudo apt install ffmpeg",
    magickInstallCmd: "sudo apt install imagemagick",
    ffmpegPlaceholder: "Örn: /usr/bin/ffmpeg",
    ffprobePlaceholder: "Örn: /usr/bin/ffprobe",
    magickPlaceholder: "Örn: /usr/bin/magick",
  },
};

function renderEngineCard(title: string, subtitle: string, bin?: BinaryStatus): string {
  const found = Boolean(bin?.found);
  return `
    <div class="engine-card">
      <div class="engine-card-head">
        <span class="engine-card-name">${title}</span>
        <span class="badge ${found ? "ok" : "err"}">${found ? "Hazır" : "Eksik"}</span>
      </div>
      <div class="form-hint">${subtitle}</div>
      ${
        found
          ? `<div class="engine-card-path mono selectable" title="${escapeHtml(bin?.path ?? "")}">${escapeHtml(bin?.path ?? "")}</div>
             <div class="form-hint">Kaynak: ${escapeHtml(bin?.source ?? "-")}</div>`
          : `<div class="form-hint" style="color: var(--err-text);">${escapeHtml(bin?.error ?? "Sistemde bulunamadı")}</div>`
      }
    </div>
  `;
}

export function renderSettingsView(): string {
  const report = state.ffmpegReport;
  const hwList = report?.hardwareAccelerators ?? [];
  const heic = report?.heicSupport;
  const osHints = OS_TOOL_HINTS[getCurrentPlatform()];

  return `
    <header class="topbar">
      <div class="topbar-left">
        <span class="topbar-title">Motorlar & Sistem Ayarları</span>
      </div>
      <div class="topbar-right">
        <button id="btn-recheck-ffmpeg" class="btn btn-sm" type="button" ${state.isCheckingFfmpeg ? "disabled" : ""}>
          ${icons.refresh(13)}
          <span>${state.isCheckingFfmpeg ? "Taranıyor..." : "Motorları Yeniden Tara"}</span>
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
            <h3 class="panel-title">${icons.sun(15)} Görünüm & Tema</h3>
            <div class="segmented" role="group" aria-label="Tema seçimi">
              <button class="segmented-btn ${state.themeMode === "system" ? "active" : ""}" type="button" data-theme-choice="system">
                ${icons.monitor(13)} Sistem
              </button>
              <button class="segmented-btn ${state.themeMode === "light" ? "active" : ""}" type="button" data-theme-choice="light">
                ${icons.sun(13)} Açık
              </button>
              <button class="segmented-btn ${state.themeMode === "dark" ? "active" : ""}" type="button" data-theme-choice="dark">
                ${icons.moon(13)} Koyu
              </button>
            </div>
          </div>
          <div class="panel-body">
            <div class="form-hint">
              <strong>Sistem</strong> seçildiğinde ByteDiet, Windows / macOS / Linux işletim sisteminizin açık veya koyu tema tercihini otomatik olarak takip eder.
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <h3 class="panel-title">${icons.cpu(15)} Medya Motorları ve GPU Durumu</h3>
          </div>
          <div class="panel-body">
            <div class="engine-grid">
              ${renderEngineCard("FFmpeg", "Video dönüştürme motoru", report?.ffmpeg)}
              ${renderEngineCard("FFprobe", "Video BPP ve akış analizi", report?.ffprobe)}
              ${renderEngineCard("ImageMagick", "Fotoğraf analizi ve sıkıştırma", report?.magick)}
            </div>

            ${
              !report?.ffmpeg.found || !report?.ffprobe.found || !report?.magick.found
                ? `<div class="callout warn">
                    ${icons.alertTriangle(15)}
                    <div class="callout-body">
                      <div class="callout-title">${escapeHtml(osHints.installTitle)}</div>
                      ${!report?.ffmpeg.found || !report?.ffprobe.found ? `<div>Video motoru: <code class="mono selectable">${escapeHtml(osHints.ffmpegInstallCmd)}</code></div>` : ""}
                      ${!report?.magick.found ? `<div>Fotoğraf motoru: <code class="mono selectable">${escapeHtml(osHints.magickInstallCmd)}</code></div>` : ""}
                    </div>
                  </div>`
                : ""
            }

            <div class="form-field">
              <div class="form-label">Doğrulanmış GPU Donanım Hızlandırıcılar (${hwList.length})</div>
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
                  : `<div class="form-hint">Doğrulanmış GPU kodlayıcı bulunamadı — videolarda CPU kodlama kullanılacak.</div>`
              }
            </div>

            ${
              heic?.hasWarning
                ? `<div class="callout warn">
                    ${icons.alertTriangle(15)}
                    <div class="callout-body">
                      <div class="callout-title">${escapeHtml(heic.title)}</div>
                      <div><strong>Sebep:</strong> ${escapeHtml(heic.reason)}</div>
                      <div><strong>Çözüm:</strong> ${escapeHtml(heic.solution)}</div>
                    </div>
                  </div>`
                : heic
                  ? `<div class="callout ok">
                      ${icons.check(15)}
                      <div class="callout-body">
                        <div class="callout-title">HEIC / HEIF Desteği Aktif</div>
                        <div>ImageMagick HEIC okuma ve yazma desteği doğrulandı.</div>
                      </div>
                    </div>`
                  : ""
            }
          </div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <h3 class="panel-title">${icons.settings(15)} Özel Araç Yolları</h3>
          </div>
          <div class="panel-body">
            <div class="form-field">
              <label class="form-label" for="input-ffmpeg">FFmpeg Yolu (boş bırakılırsa otomatik aranır)</label>
              <div class="form-row">
                <input id="input-ffmpeg" class="input mono" type="text" placeholder="${escapeHtml(osHints.ffmpegPlaceholder)}" value="${escapeHtml(report?.customFfmpegPath ?? "")}" />
                <button id="btn-browse-ffmpeg" class="btn" type="button">Gözat</button>
              </div>
            </div>

            <div class="form-field">
              <label class="form-label" for="input-ffprobe">FFprobe Yolu (boş bırakılırsa FFmpeg klasörü ve PATH taranır)</label>
              <div class="form-row">
                <input id="input-ffprobe" class="input mono" type="text" placeholder="${escapeHtml(osHints.ffprobePlaceholder)}" value="${escapeHtml(report?.customFfprobePath ?? "")}" />
                <button id="btn-browse-ffprobe" class="btn" type="button">Gözat</button>
              </div>
            </div>

            <div class="form-field">
              <label class="form-label" for="input-magick">ImageMagick (magick) Yolu (boş bırakılırsa otomatik aranır)</label>
              <div class="form-row">
                <input id="input-magick" class="input mono" type="text" placeholder="${escapeHtml(osHints.magickPlaceholder)}" value="${escapeHtml(report?.customMagickPath ?? "")}" />
                <button id="btn-browse-magick" class="btn" type="button">Gözat</button>
              </div>
            </div>

            <div class="form-row">
              <button id="btn-save-paths" class="btn btn-primary" type="button" ${state.isCheckingFfmpeg ? "disabled" : ""}>
                Kaydet ve Yeniden Tara
              </button>
            </div>

            ${
              report?.searchedLocations.length
                ? `<details>
                    <summary class="form-hint" style="cursor: pointer;">Aranan sistem konumları (${report.searchedLocations.length})</summary>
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
