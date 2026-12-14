<div align="center">

# 🥗 ByteDiet

**Akıllı Medya Denetçisi ve Güvenli Sıkıştırma Masaüstü Uygulaması**

*Disk alanı dolduğu için anılarını silme — önce denetle, sonra güvenle küçült.*

[![Web Sitesi](https://img.shields.io/badge/🌐_Web_Sitesi-Canlı-2563eb?style=flat-square)](https://nazimcanislam.github.io/byte-diet/tr/)
[![Sürümler](https://img.shields.io/github/v/release/nazimcanislam/byte-diet?style=flat-square&color=10b981&label=📦%20Sürüm)](https://github.com/nazimcanislam/byte-diet/releases/latest)
[![Lisans: MIT](https://img.shields.io/badge/📄_Lisans-MIT-6b7280?style=flat-square)](./LICENSE)
[![Tauri v2](https://img.shields.io/badge/🦀_Tauri_v2-Rust_+_TS-f59e0b?style=flat-square)](https://tauri.app/)

**[🇬🇧 English](./README.md)** | **🇹🇷 Türkçe** | **[🌐 Tanıtım Sayfası](https://nazimcanislam.github.io/byte-diet/tr/)** | **[📋 Proje Kuralları (`GEMINI.md`)](./GEMINI.md)**

</div>

---

## 💡 Neden ByteDiet?

Disk alanı dolduğunda pek çok kişi geçmişe ait değerli fotoğraf ve videolarını silmek zorunda kalıyor. Mevcut sıkıştırma araçları ise ya her dosyayı körlemesine yeniden kodlayarak zaten verimli dosyaların kalitesini bozuyor ya da orijinal EXIF tarihlerini ve klasör düzenini kaybediyor.

**ByteDiet farklı bir yaklaşım sunar:**
1. **Sadece dosya uzantısına veya kodeğe bakarak karar vermez.** Zaten `H.265 (HEVC)` veya `.mp4` olan bir video bile gereksiz yüksek bit hızı nedeniyle 5–10 kat fazla yer kaplayabilir.
2. Önce klasörünüzü **salt okunur tarar** ve gerçek veri yoğunluğunu (**videolar için BPP**, **fotoğraflar için Bayt/Piksel**) hesaplar.
3. Hem GPU (hızlı) hem CPU (maksimum sıkıştırma) için tahmini kazancı gösteren şeffaf bir **Denetim Raporu** sunar; ardından yalnızca gerçekten kazanç sağlayacak dosyaları sıkı veri güvenliği kilitleriyle dönüştürür.

---

## 📊 Ortalama Ne Kadar Alan Kazandırır?

Gerçek kazanç cihazınıza ve orijinal kayıt ayarlarına göre değişmekle birlikte kişisel arşivlerde tipik sonuçlar:

| Medya Türü | Ortalama Küçültme | Örnek |
| :--- | :---: | :--- |
| 🎬 **Videolar** (`H.264` → verimli `H.264` / `H.265` / `AV1`) | **%40 – %75** | 100 GB arşiv → ~30–60 GB |
| 🖼️ **Fotoğraflar** (Şişkin `JPG` / `PNG` / `BMP` / `HEIC` → `WebP` / `AVIF` / optimize `JPG`) | **%35 – %70** | 20 GB arşiv → ~7–13 GB |
| ✅ **Zaten verimli medya** | **%0 (Atlanır)** | Dokunulmaz — kalite bozulmaz |

---

## 🧠 Analiz Motoru Nasıl Çalışır?

### 🎬 Video Motoru (FFmpeg & FFprobe)
Çözünürlük, kare hızı (FPS) ve bit hızı üzerinden **BPP (Bits Per Pixel)** hesaplanır:

$$\text{BPP} = \frac{\text{Bitrate (bps)}}{W \times H \times \text{FPS}}$$

Karar eşikleri hem **çözünürlüğe** hem **FPS değerine** göre otomatik ölçeklenir (`(30 / clamp(FPS, 15, 120))^0.25`):
- **≤ 720p:** `0.15` BPP (30 FPS referansı)
- **1080p:** `0.12` BPP
- **1440p:** `0.10` BPP
- **≥ 4K:** `0.08` BPP

### 🖼️ Fotoğraf Motoru (ImageMagick)
Karolu (Tile Grid) `.heic`/`.heif` fotoğrafların tam çözünürlüğü ve şeffaflık (alpha) kanalı dikkate alınarak **Bayt/Piksel** (`dosya_boyutu / (W × H)`) ölçülür:
- **PNG (alphasız) / BMP / TIFF:** `> 0.45 Bayt/Piksel`
- **PNG (alphalı):** `> 0.90 Bayt/Piksel`
- **JPG / JPEG:** `> 0.65 Bayt/Piksel`
- **WebP / HEIC / AVIF:** `> 0.55 Bayt/Piksel`

---

## 🛡️ 4 Değiştirilemez Veri Güvenliği Kuralı

Anılarınızı korumak birincil önceliktir ve şu kurallar kod düzeyinde zorunlu tutulur:

1. **Kesin Boyut Kontrolü:** Sıkıştırılan dosya orijinalden gerçekten küçük değilse (`yeni_boyut >= orijinal_boyut`), yeni dosya anında silinir ve orijinale dokunulmaz.
2. **Çözünürlük Güvenlik Kilidi:** Dönüştürülen fotoğrafın genişlik/yükseklik değeri kaynakla eşleşmiyorsa (kırpılma veya tek karo okuma hatası gibi) çıktı reddedilip silinir.
3. **EXIF, Metadata ve Zaman Damgası Koruması:** Oluşturulma/değiştirilme/erişim tarihleri ve EXIF/konteyner etiketleri (`little_exif`, `kamadak-exif`, FFmpeg `-map_metadata 0`) korunur ve doğrulanır. Fotoğraf yönü (`-auto-orient` + `Orientation = 1`) normalize edilerek WebP/AVIF yan dönme sorunu engellenir.
4. **Varsayılan Olarak Tahribatsız:** Orijinal dosyalar asla kalıcı olarak silinmez. Tercihinize göre **yerinde bırakılır (varsayılan)**, `_yedek` klasörüne taşınır veya **Sistem Çöp Kutusu**'na gönderilir.

---

## ✨ Öne Çıkan Özellikler

- ⚡ **GPU Donanım Hızlandırma:** `NVENC` (NVIDIA), `Apple VideoToolbox` (Apple Silicon M1–M4 / macOS), `QSV` (Intel) ve `AMF` (AMD) kodlayıcılarını 1 karelik testle doğrular. Arayüzden istediğiniz GPU'yu seçebilir veya otomatik CPU (`libx264`, `libx265`, `libsvtav1`) yedeğine geçebilirsiniz.
- 🎛️ **Esnek Kodek ve Format Seçimi:** Modern kodekler (`H.265`, `AV1`, `WebP`, `AVIF`) zorunlu değil, öneridir — tam uyumluluk için `.mp4` (`H.264`) veya `.jpg` olarak da sıkıştırabilirsiniz.
- 📂 **Düzenli `output/` Klasör Yapısı:** Alt klasör hiyerarşisini birebir koruyabilir (`output/Aile/2022/...`) veya her şeyi tek klasörde çakışma korumalı toplayabilirsiniz. Dönüştürülmeyen/atlanan dosyaları da `output/` içine kopyalama seçeneğiyle kaynak klasörün eksiksiz bir yansımasını elde edersiniz.
- ⏯️ **Duraklatılabilir & İptal Edilebilir Kuyruk:** Büyük arşiv taramalarını ve dönüştürme kuyruğunu arayüzü kilitlemeden istediğiniz an duraklatabilir, devam ettirebilir veya iptal edebilirsiniz.
- 🌗 **Yerel Masaüstü Arayüzü:** Tauri v2 + Rust ile hafif masaüstü kabuğu, Sistem / Açık / Koyu tema desteği ve klavye kısayolları (`Ctrl+O`, `Ctrl+F`, `Esc`, `↑/↓`).
- 🌍 **Çift Dilli Arayüz (İngilizce & Türkçe):** Varsayılan olarak işletim sisteminizin dilini takip eder; Ayarlar'dan istediğiniz zaman **Sistem**, **English** veya **Türkçe** seçebilirsiniz.

---

## 📦 Kurulum ve Gereksinimler

### 1. ByteDiet'i İndirin
**Windows**, **macOS** veya **Linux** için güncel kurulum dosyasını [**GitHub Releases**](https://github.com/nazimcanislam/byte-diet/releases/latest) veya [**Tanıtım Sayfası**](https://nazimcanislam.github.io/byte-diet/tr/#download) üzerinden indirebilirsiniz.

> [!NOTE]
> **İmzasız Uygulama Notu:** ByteDiet ücretli bir Apple/Microsoft kod imzalama sertifikası olmayan bağımsız bir açık kaynak projesidir:
> - **Windows:** SmartScreen uyarısı çıkarsa **Ek bilgi → Yine de çalıştır** seçeneğini kullanın.
> - **macOS (Apple Silicon M1–M4):** İnternetten indirilen noter onaysız ARM64 uygulamalarına karantina bayrağı eklendiği için Gatekeeper *"ByteDiet hasarlı ve açılamıyor" (damaged)* uyarısı verebilir. `ByteDiet.app` dosyasını `/Applications` klasörüne taşıdıktan sonra Terminal'de tek seferlik şu komutu çalıştırın:
>   ```bash
>   xattr -cr /Applications/ByteDiet.app
>   ```
> - **macOS (Intel):** **Sistem Ayarları → Gizlilik ve Güvenlik → Yine de Aç** yolunu izleyin veya yukarıdaki `xattr -cr` komutunu çalıştırın.

### 2. FFmpeg ve ImageMagick Kurulumu
ByteDiet harici araçları içine gömmez; sisteminizdeki `ffmpeg`, `ffprobe` ve `magick` kurulumlarını otomatik bulur (veya Ayarlar'dan özel yol tanımlamanıza izin verir):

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

## 🛠️ Kaynaktan Derleme

### Gereksinimler
- [Bun](https://bun.sh/) (paket yöneticisi ve ön yüz derleme)
- [Rust & Cargo](https://rustup.rs/) (Tauri v2 backend)
- Platforma göre Tauri v2 sistem kütüphaneleri ([Tauri dokümantasyonu](https://v2.tauri.app/start/prerequisites/))

### Komutlar
```bash
# Ön yüz bağımlılıklarını yükle
bun install

# Geliştirme modunda başlat
bun run tauri dev

# Sadece ön yüzü derle
bun run build

# Rust birim + EXIF/metadata/boyut kontrolü testlerini çalıştır
cargo test --manifest-path src-tauri/Cargo.toml

# Kurulum paketini derle
bun run tauri build

# Astro tanıtım sitesini (docs/) geliştirme modunda çalıştır veya derle
cd docs && bun install && bun run dev
cd docs && bun run build
```

---

## 🚀 Sürüm Yayınlama Kontrol Listesi

Yeni bir sürüm yayınlarken (ör. `v0.2.0`) sürüm numarasını aşağıdaki **5** dosyada güncelleyin:

1. `package.json` (`"version"`)
2. `src-tauri/tauri.conf.json` (`"version"` — GitHub Actions sürüm iş akışı da bunu okur)
3. `src-tauri/Cargo.toml` (`version`)
4. `docs/package.json` (`"version"`)
5. `docs/src/components/LandingPage.astro` (`#header-version` yedek sürüm rozeti)

Ardından commit'leyip etiket oluşturarak `.github/workflows/release.yml` iş akışını tetikleyin (`docs/` içindeki değişiklikler ayrıca `.github/workflows/deploy-docs.yml` ile Astro sitesini GitHub Pages'e otomatik yayınlar):
```bash
git commit -am "chore: release vX.Y.Z"
git tag vX.Y.Z
git push origin main --tags
```

---

## 🤖 Yapay Zeka ile Geliştirildi (Vibe Coded)

ByteDiet açıkça ve şeffaf biçimde **vibe coded** bir projedir!
- **Model:** Gemini 4 Neon
- **IDE / Ajan Platformu:** [Antigravity](https://antigravity.google/)
- **Proje Şartnamesi:** Geliştirme boyunca rehber alınan tüm mimari ve veri güvenliği kurallarına [`GEMINI.md`](./GEMINI.md) dosyasından ulaşabilirsiniz.

---

## 🔗 İlgili Projeler

- 📸 [**gphotos-fixer**](https://nazimcanislam.github.io/gphotos-fixer/) — Google Fotoğraflar Takeout dışa aktarımlarındaki bozuk tarih ve metadata bilgilerini düzeltir. **ByteDiet** ile harika bir ikili oluşturur (önce Takeout tarihlerini düzelt, sonra arşivi güvenle sıkıştır!).

---

## 📄 Lisans

[**MIT Lisansı**](./LICENSE) ile lisanslanmıştır.

---

<div align="center">

**[🇬🇧 English](./README.md)** | **🇹🇷 Türkçe** | **[🌐 Tanıtım Sayfası](https://nazimcanislam.github.io/byte-diet/tr/)** | **[📦 Sürümler](https://github.com/nazimcanislam/byte-diet/releases/latest)**

</div>
