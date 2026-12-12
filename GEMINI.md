# Proje Adı: ByteDiet
**Teknoloji Yığını:** Tauri v2 (Rust Backend) + Vanilla TypeScript / Vite / HTML / CSS (Frontend) + Bun (Paket Yöneticisi) + FFmpeg / FFprobe (Video Motoru) + ImageMagick (Fotoğraf Motoru)

---

## 1. Projenin Amacı ve Felsefesi
**ByteDiet**, disk alanı dolduğu için geçmişe ait değerli fotoğraf ve videolarını silmek zorunda kalan kullanıcıların bu kaybı bir daha yaşamaması için geliştirilen **açık kaynaklı, masaüstü tabanlı akıllı bir medya denetçisi ve güvenli sıkıştırma aracıdır.**

### Temel Farkımız Nedir?
* Yazılım **sadece dosya uzantısına veya kodeğine bakarak karar vermez.**
* Bir videonun zaten `HEVC (H.265)` veya `MP4` olması verimli olduğu anlamına gelmez; kötü işlenmiş bir dosya gereğinden 5-10 kat fazla yer kaplayabilir.
* ByteDiet önce klasördeki tüm medyayı salt okunur tarar, **veri yoğunluğunu (BPP ve Bayt/Piksel)** hesaplar, şeffaf bir **Denetim Raporu** sunar ve ardından kullanıcı kontrolünde güvenli dönüştürme yapar.

---

## 2. Çekirdek Analiz ve Dönüştürme Kuralları

### A. Video Motoru: FFmpeg & FFprobe
* **BPP (Bits Per Pixel) Hesabı:** `ffprobe` ile genişlik ($W$), yükseklik ($H$), kare hızı ($\text{FPS}$) ve bit hızı ($\text{Bitrate}$) okunur:

$$\text{BPP} = \frac{\text{Bitrate (bps)}}{W \times H \times \text{FPS}}$$

* **Çözünürlük + FPS Duyarlı Karar Eşiği:**
  * 30 FPS referans taban eşikleri: $\le$720p `0.15`, 1080p `0.12`, 1440p `0.10`, $\ge$4K `0.08`.
  * FPS çarpanı: `(30.0 / FPS.clamp(15.0, 120.0)).powf(0.25)` ile hedef eşik ölçeklenir ve raporda şeffafça gösterilir.
* **Seçilebilir Video Kodekleri:** Modern kodekler zorunlu değil, **öneri/seçenektir**. Bir `H.264` videosu daha verimli `H.264` olarak yeniden kodlanabilir veya isteğe bağlı `H.265 (HEVC)` / `AV1` seçilebilir.
* **GPU Seçimi ve Profiller:**
  * **Hızlı Mod (GPU — Önerilen):** `h264/hevc/av1` için `nvenc`, `qsv`, `amf` kodlayıcıları 1 karelik testle doğrulanır. Kullanıcı arayüzden hangi GPU üreticisini kullanacağını seçebilir (`Otomatik` veya belirli GPU). Seçili kodekte GPU yoksa otomatik CPU yedeğine geçer.
  * **Maksimum Sıkıştırma Modu (CPU):** `libsvtav1`, `libx265`, `libx264` ile en küçük boyutu hedefler. GPU ve CPU profilleri için tahmini alan kazançları ayrı hesaplanır.

### B. Fotoğraf Motoru: ImageMagick (`magick`)
* **Desteklenen Formatlar:** `.jpg`, `.jpeg`, `.png`, `.webp`, `.bmp`, `.tiff`, `.tif`, `.heic`, `.heif`, `.avif`.
* **Analiz (`magick identify`):** Karolu (Tile Grid) `.heic`/`.heif` fotoğrafların tam çözünürlüğü (tek `512×512` karo değil) ve alpha kanalı doğru okunur:

$$\text{Yoğunluk} = \frac{\text{Dosya Boyutu (Byte)}}{W \times H}$$

  * Şeffaflık (alpha) içermeyen PNG için `> 0.45 Bayt/Piksel`, alpha içeren PNG için `> 0.90`, BMP/TIFF için `> 0.45`, JPG için `> 0.65`, WebP/HEIC/AVIF için `> 0.55` eşiği uygulanır.
* **Seçilebilir Fotoğraf Formatları:** Bir `.jpg` yine verimli `.jpg` olarak kalabilir; ayrıca `.webp`, `.avif`, `.heic` (destekliyorsa) seçenekleri sunulur.
* **Yönlendirme (Orientation):** Fotoğraflar `magick "<dosya>[0]" -auto-orient` ile dik konuma getirilir ve aktarılan EXIF'te `Orientation = 1` olarak normalize edilir (WebP yan dönme sorunu önlenir).
* **HEIC/HEIF Ön Kontrolü:** Açılışta `magick -list format` ile HEIC okuma/yazma desteği kontrol edilir ve GPU bölümünün altında sebep/çözüm bilgisiyle kullanıcıya bildirilir.

### C. Harici Araç Dağıtımı
* `ffmpeg`, `ffprobe` ve `magick` uygulama içine gömülmez; kullanıcı sistemine kurar (`winget install Gyan.FFmpeg`, `winget install ImageMagick.ImageMagick`).
* Uygulama açılışında PATH, standart kurulum dizinleri ve kullanıcı yapılandırması (`ffmpeg_config.json`) otomatik taranır; durum yeşil/kırmızı olarak gösterilir ve ayarlardan özel yol tanımlanabilir.

### D. Çıktı (`output`) ve Klasör Yapısı
* Tüm dönüştürülen dosyalar taranan kök klasör içindeki **`output`** klasörüne yazılır.
* **Klasör Düzeni Seçeneği:**
  * **Mevcut klasör yapısını koru (Varsayılan):** `output/Kişisel/...`, `output/Kediler/...` gibi alt klasör hiyerarşisi korunur.
  * **Her şeyi tek bir klasöre yerleştir:** Tüm dosyalar doğrudan `output/` içine çakışma korumalı adlandırmayla (`_1`, `_2`) konur.
* **Bütünlük Koruması:** *"Dönüştürülmeyen (atlanan, hata alan, seçilmeyen) tüm dosyaları da `output` klasörüne kopyala"* seçeneği (varsayılan açık) ile `output/` klasörü kaynak klasörün eksiksiz bir yansıması olur.
* Klasör tarayıcısı `_yedek` ve `output` klasörlerini otomatik atlar.

---

## 3. Değiştirilemez Veri Güvenliği Kuralları
Kullanıcının anılarını korumak birincil önceliktir. Kod yazılırken şu kurallar asla ihlal edilmemelidir:

1. **Boyut Kontrolü Zorunluluğu:** Sıkıştırılan yeni dosyanın boyutu, orijinal dosyadan **gerçekten küçük değilse** (`new_bytes >= original_bytes`) yeni dosya silinir ve orijinal dosyaya kesinlikle dokunulmaz.
2. **Çözünürlük Güvenlik Kilidi:** Dönüştürülen fotoğrafın çıktı piksel genişlik/yüksekliği kaynak boyutla eşleşmiyorsa (kırpılma / tek karo hatası gibi) çıktı anında reddedilip silinir ve orijinal korunur.
3. **Metadata, EXIF ve Zaman Damgası Koruma:** Dönüştürülen tüm fotoğraf ve videolarda orijinal dosyanın oluşturulma/değiştirilme/erişim tarihleri ve EXIF/konteyner etiketleri (`little_exif`, `kamadak-exif`, FFmpeg `-map_metadata 0`) korunur ve işlem sonrası doğrulanır.
4. **Güvenli Yedekleme:** Orijinal dosyalar asla kalıcı olarak silinmez; kullanıcı tercihine göre **yerinde bırakılır (varsayılan)**, `_yedek` klasörüne taşınır veya **Sistem Çöp Kutusu**'na (`trash`) gönderilir.

---

## 4. Mevcut Kod Haritası (Tamamlanan Yapı)

### Backend (`src-tauri/src/`)
* `main.rs` / `lib.rs` — Tauri v2 başlatıcı, `tauri-plugin-dialog`, `ScanCancelFlag` ve `QueueControlState` yönetimi.
* `ffmpeg.rs` — `ffmpeg`, `ffprobe`, `magick` otomatik keşif, özel yol kaydetme (`check_ffmpeg_status`, `save_ffmpeg_paths`), GPU kodlayıcı doğrulama ve HEIC ön kontrolü.
* `analyzer.rs` — Video (`ffprobe`) ve fotoğraf (`magick identify` + `ffprobe` yedeği) tekil analiz motoru (`analyze_single_media`), FPS-duyarlı BPP eşiği, `TargetOption` GPU/CPU tahminleri.
* `scanner.rs` — Salt okunur paralel klasör tarama (`scan_folder`, `cancel_scan`, `is_directory`), `_yedek`/`output` dışlama, `scan-started`/`scan-progress` olayları.
* `metadata.rs` — Dosya zaman damgaları (`FileTimes` + Windows `set_created`), `little_exif` EXIF aktarımı, `Orientation = 1` normalizasyonu, video metadata doğrulama ve EXIF/zaman damgası entegrasyon testleri.
* `converter.rs` — Duraklatılabilir/iptal edilebilir kuyruk (`start_conversion_queue`, `pause/resume/cancel`), GPU seçimi, ImageMagick fotoğraf dönüştürme + çözünürlük kilidi, boyut kontrolü, `output/` yapısı ve güvenli yedekleme.

### Frontend (`src/`)
* `main.ts` — Uygulama başlatıcı, Tauri olay dinleyicileri (`scan-started`, `scan-progress`, `queue-progress`), sürükle-bırak ve masaüstü klavye kısayolları (`Ctrl+O`, `Ctrl+F`, `Esc`, `↑/↓`).
* `types.ts` — Rust DTO'ları ile birebir uyumlu TypeScript arayüzleri.
* `state.ts` — Merkezi uygulama durumu, tema yönetimi (`Sistem` / `Açık` / `Koyu`, `localStorage`), filtre/sıralama ve motor sağlık özeti.
* `api.ts` — Tüm Tauri `invoke` ve `dialog` çağrıları.
* `format.ts` / `icons.ts` — Boyut/tarih/bitrate biçimlendiricileri ve sıfır bağımlılıklı tek tip SVG ikon seti.
* `ui/` — Modüler App Shell bileşenleri: `render.ts` (DOM-kararlı ilerleme güncelleyicileri), `sidebar.ts`, `statusBar.ts`, `folderView.ts`, `inspectorDrawer.ts`, `optionsDrawer.ts`, `queueView.ts`, `singleView.ts`, `settingsView.ts`.
* `styles/` — Sistem temasına uyumlu tasarım katmanları: `tokens.css`, `layout.css` (`100vh` App Shell), `components.css`.

---

## 5. Geliştirme Yönergeleri ve Komutlar (Yeni Sohbetler İçin)

* **Rust Seviyesi ve Kod Stili:** Geliştirici Rust dilinde başlangıç seviyesindedir. Karmaşık makrolar, derin trait hiyerarşileri veya gereksiz lifetime soyutlamaları kurma. **Sade, modüler ve okunabilir** Rust kodu yaz; sahiplik (ownership/borrowing) ve hata yönetimi (`Result`, `?`) noktalarına kısa Türkçe yorumlar ekle.
* **Güncel Tauri v2 Standartları:** Tauri v2 `#[tauri::command]`, `Emitter`, `State` ve `capabilities/default.json` yapısına sadık kal.
* **Arayüzü Kilitlememe & DOM Kararlılığı:** Ağır işleri `tauri::async_runtime::spawn_blocking` içinde yürüt. `scan-progress` ve `queue-progress` olaylarında tüm `#app` DOM'unu baştan çizme (`render()` yerine yalnızca ilerleme elemanlarını güncelle) ki **İptal Et** ve **Duraklat** düğmeleri her an tıklanabilir kalsın.
* **Test ve Doğrulama Komutları:**
  * Ön yüz derleme: `bun run build`
  * Uygulamayı geliştirme modunda başlatma: `bun run tauri dev`
  * Rust birim + EXIF/metaveri/boyut kontrolü testleri: `cargo test --manifest-path src-tauri\Cargo.toml`
  * Rust derleme kontrolü: `cargo build --manifest-path src-tauri\Cargo.toml`

### Kilometre Taşı Durumu
1. **Adım 1:** Tauri v2 iskeleti + araç keşfi + tekil medya BPP/yoğunluk analizi — **Tamamlandı ✅**
2. **Adım 2:** Paralel klasör tarama + etkileşimli Denetim Raporu tablosu + modal inceleme — **Tamamlandı ✅**
3. **Adım 3:** GPU donanım hızlandırıcı doğrulama + kullanıcı GPU seçimi + ImageMagick fotoğraf motoru — **Tamamlandı ✅**
4. **Adım 4:** EXIF/zaman damgası korumalı, çözünürlük/boyut doğrulamalı, `output` düzeni destekli toplu dönüştürme kuyruğu + otomatik testler — **Tamamlandı ✅**
5. **Adım 5:** Masaüstü App Shell arayüz yenilemesi (Sidebar, sağ Inspector/Ayar çekmeceleri, durum çubuğu, Sistem/Açık/Koyu tema) + modüler ön yüz mimarisi — **Tamamlandı ✅**
