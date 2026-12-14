<div align="center">

# 🥗 ByteDiet

**Smart Media Auditor & Safe Compression Desktop App**

*Don't delete your memories when your disk fills up — audit and shrink them safely.*

[![Website](https://img.shields.io/badge/🌐_Website-Live-2563eb?style=flat-square)](https://nazimcanislam.github.io/byte-diet/)
[![Releases](https://img.shields.io/github/v/release/nazimcanislam/byte-diet?style=flat-square&color=10b981&label=📦%20Release)](https://github.com/nazimcanislam/byte-diet/releases/latest)
[![License: MIT](https://img.shields.io/badge/📄_License-MIT-6b7280?style=flat-square)](./LICENSE)
[![Built with Tauri v2](https://img.shields.io/badge/🦀_Tauri_v2-Rust_+_TS-f59e0b?style=flat-square)](https://tauri.app/)

**🇬🇧 English** | **[🇹🇷 Türkçe](./README.tr.md)** | **[🌐 Landing Page](https://nazimcanislam.github.io/byte-diet/)** | **[📋 Project Spec (`GEMINI.md`)](./GEMINI.md)**

</div>

---

## 💡 Why ByteDiet?

Most people end up deleting precious old photos and videos when their laptop, NAS, or cloud storage runs out of space. Existing compressors either blindly re-encode everything (wasting time and degrading already-efficient files) or strip away your original EXIF dates and folder hierarchy.

**ByteDiet takes a different approach:**
1. It **never judges a file by its extension or codec alone**. A video already encoded in `H.265 (HEVC)` or `.mp4` can still be 5–10× bloated due to an unnecessarily high bitrate.
2. It first performs a **read-only audit** across your folders, measuring actual data density (**Bits Per Pixel** for videos, **Bytes Per Pixel** for photos).
3. It gives you a transparent **Audit Report** with estimated savings for both GPU (fast) and CPU (maximum compression) profiles, then compresses only what genuinely benefits — with strict data safety locks.

---

## 📊 Typical Space Savings

Actual results depend on your camera, phone, and original encoding settings, but real-world personal archives typically see:

| Media Type | Typical Reduction | Example |
| :--- | :---: | :--- |
| 🎬 **Videos** (`H.264` → efficient `H.264` / `H.265` / `AV1`) | **40% – 75%** | 100 GB archive → ~30–60 GB |
| 🖼️ **Photos** (Bloated `JPG` / `PNG` / `BMP` / `HEIC` → `WebP` / `AVIF` / optimized `JPG`) | **35% – 70%** | 20 GB archive → ~7–13 GB |
| ✅ **Already-efficient media** | **0% (Skipped)** | Untouched — never degraded |

---

## 🧠 How the Analysis Engine Works

### 🎬 Video Engine (FFmpeg & FFprobe)
ByteDiet computes **BPP (Bits Per Pixel)** using resolution, frame rate, and bitrate:

$$\text{BPP} = \frac{\text{Bitrate (bps)}}{W \times H \times \text{FPS}}$$

Decision thresholds automatically adapt to both **resolution** and **frame rate** (scaled by `(30 / clamp(FPS, 15, 120))^0.25`):
- **≤ 720p:** `0.15` BPP (30 FPS reference)
- **1080p:** `0.12` BPP
- **1440p:** `0.10` BPP
- **≥ 4K:** `0.08` BPP

### 🖼️ Photo Engine (ImageMagick)
ByteDiet measures **Bytes Per Pixel** (`file_size / (W × H)`), with proper full-resolution reading for tiled `.heic`/`.heif` photos and alpha-channel awareness:
- **PNG (no alpha) / BMP / TIFF:** `> 0.45 B/px`
- **PNG (with alpha):** `> 0.90 B/px`
- **JPG / JPEG:** `> 0.65 B/px`
- **WebP / HEIC / AVIF:** `> 0.55 B/px`

---

## 🛡️ 4 Unbreakable Data Safety Rules

Your memories come first. These guarantees are enforced in code:

1. **Strict Size Check:** If the compressed output is not strictly smaller than the original (`new_bytes >= original_bytes`), the output is immediately deleted and the original is untouched.
2. **Resolution Safety Lock:** If a converted photo's output dimensions don't match the source (e.g., a broken tile-grid read), the output is rejected and deleted automatically.
3. **EXIF, Metadata & Timestamp Preservation:** Creation/modification/access timestamps and EXIF/container metadata (`little_exif`, `kamadak-exif`, FFmpeg `-map_metadata 0`) are copied and verified. Photo orientation is normalized (`-auto-orient` + `Orientation = 1`) so WebP/AVIF photos never rotate sideways.
4. **Non-Destructive by Default:** Originals are never permanently deleted. You choose whether to **keep them in place (default)**, move them to `_yedek`, or send them to the **System Trash**.

---

## ✨ Key Features

- ⚡ **GPU Hardware Acceleration:** Auto-detects and verifies `NVENC` (NVIDIA), `Apple VideoToolbox` (Apple Silicon M1–M4 / macOS), `QSV` (Intel), and `AMF` (AMD) with a 1-frame sanity test. Pick your preferred GPU or fall back to CPU (`libx264`, `libx265`, `libsvtav1`) automatically.
- 🎛️ **Flexible Codecs & Formats:** Modern codecs (`H.265`, `AV1`, `WebP`, `AVIF`) are optional recommendations — you can also keep `.mp4` (`H.264`) or `.jpg` for maximum compatibility.
- 📂 **Clean `output/` Structure:** Preserve your exact subfolder hierarchy (`output/Family/2022/...`) or flatten everything into one folder with collision protection. Optionally mirror skipped/unconverted files into `output/` so it becomes a complete drop-in copy of your archive.
- ⏯️ **Pausable & Cancellable Queue:** Pause, resume, or cancel large batch scans and conversions at any time without freezing the UI.
- 🌗 **Native Desktop App Shell:** Built with Tauri v2 + Rust, supporting System, Light, and Dark themes plus keyboard shortcuts (`Ctrl+O`, `Ctrl+F`, `Esc`, `↑/↓`).
- 🌍 **Bilingual Interface (English & Turkish):** Follows your operating system language by default and lets you switch anytime between **System**, **English**, and **Türkçe** in Settings.

---

## 📦 Installation & Prerequisites

### 1. Download ByteDiet
Grab the latest installer for **Windows**, **macOS**, or **Linux** from the [**GitHub Releases**](https://github.com/nazimcanislam/byte-diet/releases/latest) page or the [**Landing Page**](https://nazimcanislam.github.io/byte-diet/#download).

> [!NOTE]
> **Unsigned Binary Notice:** Because ByteDiet is an independent open-source project without a paid Apple/Microsoft code-signing certificate:
> - **Windows:** If SmartScreen appears, click **More info → Run anyway**.
> - **macOS (Apple Silicon M1–M4):** Gatekeeper may report *"ByteDiet is damaged and can't be opened"* because downloaded builds carry a quarantine attribute without Apple Developer notarization. After dragging `ByteDiet.app` to `/Applications`, clear the quarantine flag once in Terminal:
>   ```bash
>   xattr -cr /Applications/ByteDiet.app
>   ```
> - **macOS (Intel):** Allow via **System Settings → Privacy & Security → Open Anyway** or run the same `xattr -cr` command above.

### 2. Install FFmpeg & ImageMagick
ByteDiet does not bundle heavy external binaries — it automatically discovers `ffmpeg`, `ffprobe`, and `magick` from your system (or lets you set custom paths in Settings):

**Windows (WinGet)**
```powershell
winget install Gyan.FFmpeg
winget install ImageMagick.ImageMagick
```

**macOS (Homebrew)**
```bash
brew install ffmpeg imagemagick
```

**Linux (Ubuntu / Debian)**
```bash
sudo apt update && sudo apt install ffmpeg imagemagick
```

**Linux (Arch)**
```bash
sudo pacman -S ffmpeg imagemagick
```

---

## 🛠️ Building from Source

### Prerequisites
- [Bun](https://bun.sh/) (package manager & frontend build)
- [Rust & Cargo](https://rustup.rs/) (Tauri v2 backend)
- Platform Tauri v2 prerequisites ([Tauri docs](https://v2.tauri.app/start/prerequisites/))

### Commands
```bash
# Install frontend dependencies
bun install

# Run in development mode
bun run tauri dev

# Build frontend only
bun run build

# Run Rust unit + EXIF/metadata/size-check integration tests
cargo test --manifest-path src-tauri/Cargo.toml

# Create a production bundle
bun run tauri build

# Run or build the Astro landing page (docs/)
cd docs && bun install && bun run dev
cd docs && bun run build
```

---

## 🚀 Release Checklist (Version Bump)

When publishing a new version (e.g., `v0.2.0`), update the version string in all **5** places below:

1. `package.json` (`"version"`)
2. `src-tauri/tauri.conf.json` (`"version"` — also read by GitHub Actions release workflow)
3. `src-tauri/Cargo.toml` (`version`)
4. `docs/package.json` (`"version"`)
5. `docs/src/components/LandingPage.astro` (`#header-version` fallback badge)

Then commit, tag, and push to trigger `.github/workflows/release.yml` (changes inside `docs/` also automatically deploy the Astro website via `.github/workflows/deploy-docs.yml`):
```bash
git commit -am "chore: release vX.Y.Z"
git tag vX.Y.Z
git push origin main --tags
```

---

## 🤖 Built with AI (Vibe Coded)

ByteDiet is openly and proudly **vibe coded**!
- **Model:** Gemini 4 Neon
- **IDE / Agent Platform:** [Antigravity](https://antigravity.google/)
- **Project Specification:** You can inspect the full engineering spec and architectural rules used to guide development in [`GEMINI.md`](./GEMINI.md).

---

## 🔗 Related Projects

- 📸 [**gphotos-fixer**](https://nazimcanislam.github.io/gphotos-fixer/) — Fix broken timestamps and metadata in Google Photos Takeout exports. Pairs great with **ByteDiet** (fix your Takeout metadata first, then safely compress the archive!).

---

## 📄 License

Licensed under the [**MIT License**](./LICENSE).

---

<div align="center">

**🇬🇧 English** | **[🇹🇷 Türkçe](./README.tr.md)** | **[🌐 Landing Page](https://nazimcanislam.github.io/byte-diet/)** | **[📦 Releases](https://github.com/nazimcanislam/byte-diet/releases/latest)**

</div>
