export type DocsLang = "en" | "tr";

export interface DocsContent {
  lang: DocsLang;
  ogLocale: string;
  title: string;
  description: string;
  ogImageAlt: string;

  brandHomeAria: string;
  navAria: string;
  navSavings: string;
  navHowItWorks: string;
  navSafety: string;
  navDownload: string;
  navSetup: string;
  themeToggleAria: string;
  themeToggleTitle: string;

  heroEyebrow: string;
  heroTitleLine1: string;
  heroTitleLine2: string;
  heroLeadHtml: string;
  heroDownloadDefault: string;
  heroViewSource: string;
  heroMeta: string;

  previewAria: string;
  previewWindowTitle: string;
  previewGpuBadge: string;
  previewScanned: string;
  previewScannedVal: string;
  previewOrigSize: string;
  previewEstSavings: string;
  previewColFile: string;
  previewColDensity: string;
  previewColVerdict: string;
  previewColSavings: string;
  previewBloated: string;
  previewEfficient: string;
  previewSkipped: string;
  previewTiledHeic: string;

  savingsHeading: string;
  savingsSub: string;
  savingsVideoTag: string;
  savingsVideoTitle: string;
  savingsVideoDesc: string;
  savingsPhotoTag: string;
  savingsPhotoTitle: string;
  savingsPhotoDesc: string;
  estimatorTag: string;
  estimatorTitle: string;
  estimatorCurrentSize: string;
  estimatorConservative: string;
  estimatorTypicalHigh: string;
  estimatorLowDefault: string;
  estimatorHighDefault: string;
  estimatorNote: string;

  howHeading: string;
  howSubHtml: string;
  howVideoTitle: string;
  howVideoDescHtml: string;
  howVideoFormula: string;
  howVideoBulletsHtml: string[];
  howPhotoTitle: string;
  howPhotoDescHtml: string;
  howPhotoFormula: string;
  howPhotoBulletsHtml: string[];

  safetyHeading: string;
  safetySub: string;
  safetyRules: Array<{ num: string; title: string; descHtml: string }>;

  downloadHeading: string;
  downloadStatusDefault: string;
  winBadge: string;
  winDescHtml: string;
  winBtnDefault: string;
  macBadge: string;
  macDescHtml: string;
  macBtnDefault: string;
  linuxBadge: string;
  linuxDescHtml: string;
  linuxBtnDefault: string;
  unsignedNoticeHtml: string;

  setupHeading: string;
  setupSubHtml: string;
  setupTabsAria: string;
  copyLabel: string;
  copyAptLabel: string;

  companionTag: string;
  companionTitle: string;
  companionDescHtml: string;
  companionCta: string;

  vibeTag: string;
  vibeTitle: string;
  vibeDescHtml: string;
  vibeCta: string;

  footerLicense: string;
  footerBy: string;
  footerAltReadmeLabel: string;
  footerAltReadmeUrl: string;
  footerReleases: string;
  footerMit: string;

  clientStrings: {
    savedSuffix: string;
    copied: string;
    failed: string;
    dlWindows: string;
    dlMacos: string;
    dlLinux: string;
    latestReleaseTpl: string;
    winExe: string;
    winMsi: string;
    macArm: string;
    macIntel: string;
    macAny: string;
    linAppImage: string;
    linDeb: string;
    linRpm: string;
  };
}

export const DOCS_CONTENT: Record<DocsLang, DocsContent> = {
  en: {
    lang: "en",
    ogLocale: "en_US",
    title: "ByteDiet — Smart Media Auditor & Safe Compression App",
    description:
      "Open-source desktop app that audits photo and video data density (BPP & Bytes/Pixel) and safely compresses bloated media while preserving EXIF, timestamps, and folder structure.",
    ogImageAlt: "ByteDiet — Put your archive on a diet. Shrink bloated 10 GB photo & video archives down to 2.1 GB safely.",

    brandHomeAria: "ByteDiet Home",
    navAria: "Primary",
    navSavings: "Savings",
    navHowItWorks: "How It Works",
    navSafety: "Safety",
    navDownload: "Download",
    navSetup: "Setup",
    themeToggleAria: "Toggle color theme",
    themeToggleTitle: "Switch Light / Dark theme",

    heroEyebrow: "Open Source · Tauri v2 + Rust · Windows, macOS & Linux",
    heroTitleLine1: "Don't delete your memories.",
    heroTitleLine2: "Audit and shrink them safely.",
    heroLeadHtml:
      "ByteDiet scans your photo and video archives read-only, measures true data density (<strong>BPP</strong> and <strong>Bytes/Pixel</strong>), and compresses only the bloated files — preserving every EXIF tag, original timestamp, and folder structure.",
    heroDownloadDefault: "Download ByteDiet",
    heroViewSource: "View Source",
    heroMeta: "Free & MIT Licensed · Powered by FFmpeg & ImageMagick · Zero telemetry",

    previewAria: "ByteDiet Audit Report Preview",
    previewWindowTitle: "ByteDiet — Audit Report (Family Archive)",
    previewGpuBadge: "GPU Ready (NVENC)",
    previewScanned: "Scanned",
    previewScannedVal: "1,428 files",
    previewOrigSize: "Original Size",
    previewEstSavings: "Est. Savings",
    previewColFile: "File",
    previewColDensity: "Density",
    previewColVerdict: "Verdict",
    previewColSavings: "Est. Savings",
    previewBloated: "Bloated",
    previewEfficient: "Efficient",
    previewSkipped: "Skipped",
    previewTiledHeic: "Tiled HEIC · 6.8 MB",

    savingsHeading: "Built so you never have to delete old photos again",
    savingsSub:
      "When storage fills up, blind batch converters either wreck already-efficient files or strip your creation dates. ByteDiet measures first, shows you the math, and only touches files that are genuinely oversized.",
    savingsVideoTag: "Videos · H.264 / HEVC / AV1",
    savingsVideoTitle: "Typical Video Reduction",
    savingsVideoDesc:
      "Smartphone, action-cam, and screen recordings often encode at 3–8× higher bitrates than necessary. Re-encoding with GPU (fast) or CPU (max compression) reclaims gigabytes with virtually identical visual quality.",
    savingsPhotoTag: "Photos · JPG / PNG / HEIC / WebP / AVIF",
    savingsPhotoTitle: "Typical Photo Reduction",
    savingsPhotoDesc:
      "Unoptimized JPEGs, alpha-less PNGs, BMPs, and bloated HEIC photos shrink dramatically into WebP, AVIF, or optimized JPEG — with full resolution verification and EXIF dates intact.",
    estimatorTag: "Interactive Estimate",
    estimatorTitle: "Estimate Your Archive",
    estimatorCurrentSize: "Current archive size:",
    estimatorConservative: "Conservative (~40%)",
    estimatorTypicalHigh: "Typical High (~65%)",
    estimatorLowDefault: "~100 GB saved",
    estimatorHighDefault: "~163 GB saved",
    estimatorNote: "Already-efficient files are automatically skipped (0% quality loss).",

    howHeading: "Never judged by file extension alone",
    howSubHtml:
      "An <code>.mp4</code> or <code>HEVC</code> file isn't automatically efficient. ByteDiet inspects actual pixel density before recommending any conversion.",
    howVideoTitle: "Video Engine (FFmpeg & FFprobe)",
    howVideoDescHtml:
      "Calculates <strong>Bits Per Pixel (BPP)</strong> from bitrate, resolution, and frame rate, then applies a resolution &amp; FPS-aware threshold:",
    howVideoFormula: "BPP = Bitrate (bps) / (Width × Height × FPS)",
    howVideoBulletsHtml: [
      "<strong>≤ 720p:</strong> <code>0.15</code> BPP · <strong>1080p:</strong> <code>0.12</code> · <strong>1440p:</strong> <code>0.10</code> · <strong>≥ 4K:</strong> <code>0.08</code>",
      "Auto-scales for 15–120 FPS via <code>(30 / FPS)^0.25</code>",
      "Verifies <strong>NVENC</strong>, <strong>QSV</strong>, and <strong>AMF</strong> with a 1-frame hardware test, or falls back to CPU (<code>libsvtav1</code>, <code>libx265</code>, <code>libx264</code>)",
    ],
    howPhotoTitle: "Photo Engine (ImageMagick)",
    howPhotoDescHtml:
      "Measures <strong>Bytes Per Pixel</strong> across JPG, PNG, WebP, BMP, TIFF, HEIC, HEIF, and AVIF — with accurate tiled-grid HEIC dimensions and alpha-channel checks:",
    howPhotoFormula: "Density = File Size (Bytes) / (Width × Height)",
    howPhotoBulletsHtml: [
      "<strong>PNG (no alpha) / BMP / TIFF:</strong> <code>&gt; 0.45 B/px</code> · <strong>PNG (alpha):</strong> <code>&gt; 0.90 B/px</code>",
      "<strong>JPG:</strong> <code>&gt; 0.65 B/px</code> · <strong>WebP / HEIC / AVIF:</strong> <code>&gt; 0.55 B/px</code>",
      "Applies <code>-auto-orient</code> and normalizes EXIF <code>Orientation = 1</code> so WebP/AVIF never rotate sideways",
    ],

    safetyHeading: "4 Unbreakable Data Safety Rules",
    safetySub:
      "Protecting personal archives is non-negotiable. Every conversion passes through strict automated verification before anything is kept.",
    safetyRules: [
      {
        num: "01",
        title: "Strict Size Check",
        descHtml:
          "If the compressed output is not strictly smaller than the original (<code>new &ge; original</code>), the new file is deleted immediately and the original stays untouched.",
      },
      {
        num: "02",
        title: "Resolution Safety Lock",
        descHtml:
          "Converted photos are verified pixel-for-pixel against the source width and height. Any unexpected crop or single-tile HEIC decode is rejected automatically.",
      },
      {
        num: "03",
        title: "EXIF & Timestamp Preservation",
        descHtml:
          "Creation, modification, and access timestamps plus EXIF and container metadata are copied and verified after every single file completes.",
      },
      {
        num: "04",
        title: "Non-Destructive Output",
        descHtml:
          "Originals are never permanently deleted. Results go into a clean <code>output/</code> tree (optionally mirroring skipped files), while originals stay in place, move to <code>_yedek</code>, or go to System Trash.",
      },
    ],

    downloadHeading: "Download ByteDiet",
    downloadStatusDefault:
      "Pre-built installers for Windows, macOS, and Linux via GitHub Releases.",
    winBadge: "64-bit",
    winDescHtml:
      "Native Tauri v2 desktop app (WebView2). Choose NSIS <code>.exe</code> or <code>.msi</code> installer.",
    winBtnDefault: "Download for Windows",
    macBadge: "Apple Silicon & Intel",
    macDescHtml: "Disk image (<code>.dmg</code>) builds for both M-series Macs and Intel Macs.",
    macBtnDefault: "Download for macOS",
    linuxBadge: "x86_64",
    linuxDescHtml:
      "Portable <code>.AppImage</code>, Debian/Ubuntu <code>.deb</code>, and Fedora/RHEL <code>.rpm</code> packages.",
    linuxBtnDefault: "Download for Linux",
    unsignedNoticeHtml:
      "<strong>Unsigned Open-Source Binary Note:</strong> ByteDiet does not use a paid Microsoft/Apple code-signing certificate. On <strong>Windows</strong>, click <em>More info → Run anyway</em> in SmartScreen. On <strong>macOS</strong>, run <code>xattr -cr /Applications/ByteDiet.app</code> or open via <em>System Settings → Privacy &amp; Security → Open Anyway</em>.",

    setupHeading: "Quick Setup: FFmpeg & ImageMagick",
    setupSubHtml:
      "ByteDiet keeps its installer lightweight by using your system's <code>ffmpeg</code>, <code>ffprobe</code>, and <code>magick</code> binaries — auto-detected on launch.",
    setupTabsAria: "Operating system setup commands",
    copyLabel: "Copy",
    copyAptLabel: "Copy apt",

    companionTag: "Companion Project",
    companionTitle: "Using Google Photos Takeout?",
    companionDescHtml:
      "Pair ByteDiet with <strong>gphotos-fixer</strong>: first repair broken Takeout dates and metadata, then run ByteDiet to safely shrink the archive while keeping every fixed timestamp intact.",
    companionCta: "Visit gphotos-fixer →",

    vibeTag: "Openly Vibe Coded",
    vibeTitle: "Built with Gemini 4 Neon & Antigravity",
    vibeDescHtml:
      "ByteDiet is transparently built with <strong>Gemini 4 Neon</strong> inside <strong>Antigravity</strong>, guided by an explicit engineering spec and automated Rust safety tests. Read the full spec in <code>GEMINI.md</code>.",
    vibeCta: "Read GEMINI.md →",

    footerLicense: "MIT License",
    footerBy: "By",
    footerAltReadmeLabel: "Türkçe README",
    footerAltReadmeUrl: "https://github.com/nazimcanislam/byte-diet/blob/main/README.tr.md",
    footerReleases: "Releases",
    footerMit: "MIT License",

    clientStrings: {
      savedSuffix: "saved",
      copied: "Copied!",
      failed: "Failed",
      dlWindows: "Download for Windows",
      dlMacos: "Download for macOS",
      dlLinux: "Download for Linux",
      latestReleaseTpl: "Latest release: {version} — direct downloads from GitHub Releases.",
      winExe: "Windows Installer (.exe)",
      winMsi: "Windows MSI (.msi)",
      macArm: "macOS Apple Silicon (.dmg)",
      macIntel: "macOS Intel (.dmg)",
      macAny: "macOS (.dmg)",
      linAppImage: "Linux AppImage",
      linDeb: "Debian / Ubuntu (.deb)",
      linRpm: "Fedora / RHEL (.rpm)",
    },
  },

  tr: {
    lang: "tr",
    ogLocale: "tr_TR",
    title: "ByteDiet — Akıllı Medya Denetçisi ve Güvenli Sıkıştırma Aracı",
    description:
      "Fotoğraf ve video veri yoğunluğunu (BPP ve Bayt/Piksel) ölçen; EXIF, tarih ve klasör yapısını koruyarak yalnızca şişkin dosyaları güvenle sıkıştıran açık kaynaklı masaüstü uygulaması.",
    ogImageAlt: "ByteDiet — Arşivini diyete sok. Şişkin 10 GB fotoğraf ve video arşivlerini güvenle 2.1 GB seviyesine indir.",

    brandHomeAria: "ByteDiet Ana Sayfa",
    navAria: "Ana Menü",
    navSavings: "Tasarruf",
    navHowItWorks: "Nasıl Çalışır?",
    navSafety: "Güvenlik",
    navDownload: "İndir",
    navSetup: "Kurulum",
    themeToggleAria: "Renk temasını değiştir",
    themeToggleTitle: "Açık / Koyu tema değiştir",

    heroEyebrow: "Açık Kaynak · Tauri v2 + Rust · Windows, macOS ve Linux",
    heroTitleLine1: "Anılarını silmek zorunda kalma.",
    heroTitleLine2: "Denetle ve güvenle küçült.",
    heroLeadHtml:
      "ByteDiet fotoğraf ve video arşivlerini salt okunur tarar, gerçek veri yoğunluğunu (<strong>BPP</strong> ve <strong>Bayt/Piksel</strong>) ölçer ve yalnızca şişkin dosyaları sıkıştırır — tüm EXIF etiketlerini, orijinal tarihleri ve klasör yapısını eksiksiz korur.",
    heroDownloadDefault: "ByteDiet'i İndir",
    heroViewSource: "Kaynak Kodu",
    heroMeta: "Ücretsiz ve MIT Lisanslı · FFmpeg & ImageMagick ile güçlendirildi · Sıfır telemetri",

    previewAria: "ByteDiet Denetim Raporu Önizlemesi",
    previewWindowTitle: "ByteDiet — Denetim Raporu (Aile Arşivi)",
    previewGpuBadge: "GPU Hazır (NVENC)",
    previewScanned: "Taranan",
    previewScannedVal: "1.428 dosya",
    previewOrigSize: "Mevcut Boyut",
    previewEstSavings: "Tahmini Kazanç",
    previewColFile: "Dosya",
    previewColDensity: "Yoğunluk",
    previewColVerdict: "Teşhis",
    previewColSavings: "Kazanç",
    previewBloated: "Şişkin",
    previewEfficient: "Verimli",
    previewSkipped: "Atlandı",
    previewTiledHeic: "Karolu HEIC · 6.8 MB",

    savingsHeading: "Eski fotoğraflarını bir daha asla silmemen için yapıldı",
    savingsSub:
      "Disk dolduğunda körlemesine çalışan toplu dönüştürücüler ya zaten verimli dosyaların kalitesini bozar ya da çekim tarihlerini siler. ByteDiet önce ölçer, hesabı şeffafça gösterir ve sadece gerçekten şişkin dosyalara dokunur.",
    savingsVideoTag: "Videolar · H.264 / HEVC / AV1",
    savingsVideoTitle: "Tipik Video Tasarrufu",
    savingsVideoDesc:
      "Telefon, aksiyon kamerası ve ekran kayıtları çoğu zaman gerekenden 3–8 kat yüksek bit hızında kodlanır. GPU (hızlı) veya CPU (maksimum sıkıştırma) ile yeniden kodlama, görsel kaliteyi koruyarak gigabaytlarca yer açar.",
    savingsPhotoTag: "Fotoğraflar · JPG / PNG / HEIC / WebP / AVIF",
    savingsPhotoTitle: "Tipik Fotoğraf Tasarrufu",
    savingsPhotoDesc:
      "Optimize edilmemiş JPEG, şeffaflıksız PNG, BMP ve şişkin HEIC fotoğraflar WebP, AVIF veya verimli JPEG olarak dramatik biçimde küçülür — tam çözünürlük kilidi ve EXIF tarihleri korunarak.",
    estimatorTag: "Etkileşimli Tahmin",
    estimatorTitle: "Arşivini Hesapla",
    estimatorCurrentSize: "Mevcut arşiv boyutu:",
    estimatorConservative: "Muhafazakâr (~%40)",
    estimatorTypicalHigh: "Tipik Yüksek (~%65)",
    estimatorLowDefault: "~100 GB kazanç",
    estimatorHighDefault: "~163 GB kazanç",
    estimatorNote: "Zaten verimli olan dosyalar otomatik atlanır (%0 kalite kaybı).",

    howHeading: "Sadece dosya uzantısına bakarak karar vermez",
    howSubHtml:
      "Bir <code>.mp4</code> veya <code>HEVC</code> dosyasının modern uzantılı olması verimli olduğu anlamına gelmez. ByteDiet dönüştürme önermeden önce gerçek piksel yoğunluğunu ölçer.",
    howVideoTitle: "Video Motoru (FFmpeg & FFprobe)",
    howVideoDescHtml:
      "Bit hızı, çözünürlük ve kare hızından <strong>Bits Per Pixel (BPP)</strong> değerini hesaplar; çözünürlük ve FPS duyarlı eşik uygular:",
    howVideoFormula: "BPP = Bit Hızı (bps) / (Genişlik × Yükseklik × FPS)",
    howVideoBulletsHtml: [
      "<strong>≤ 720p:</strong> <code>0.15</code> BPP · <strong>1080p:</strong> <code>0.12</code> · <strong>1440p:</strong> <code>0.10</code> · <strong>≥ 4K:</strong> <code>0.08</code>",
      "15–120 FPS arası için <code>(30 / FPS)^0.25</code> çarpanıyla otomatik ölçeklenir",
      "<strong>NVENC</strong>, <strong>QSV</strong> ve <strong>AMF</strong> kodlayıcılarını 1 karelik testle doğrular; yoksa CPU'ya (<code>libsvtav1</code>, <code>libx265</code>, <code>libx264</code>) geçer",
    ],
    howPhotoTitle: "Fotoğraf Motoru (ImageMagick)",
    howPhotoDescHtml:
      "JPG, PNG, WebP, BMP, TIFF, HEIC, HEIF ve AVIF dosyalarında <strong>Bayt / Piksel</strong> yoğunluğunu ölçer — karolu (tile grid) HEIC boyutlarını ve alpha kanalını doğru okur:",
    howPhotoFormula: "Yoğunluk = Dosya Boyutu (Bayt) / (Genişlik × Yükseklik)",
    howPhotoBulletsHtml: [
      "<strong>PNG (alpha yok) / BMP / TIFF:</strong> <code>&gt; 0.45 B/px</code> · <strong>PNG (alpha var):</strong> <code>&gt; 0.90 B/px</code>",
      "<strong>JPG:</strong> <code>&gt; 0.65 B/px</code> · <strong>WebP / HEIC / AVIF:</strong> <code>&gt; 0.55 B/px</code>",
      "<code>-auto-orient</code> uygular ve EXIF <code>Orientation = 1</code> olarak normalize eder (WebP/AVIF yan dönme sorunu önlenir)",
    ],

    safetyHeading: "4 Değiştirilemez Veri Güvenliği Kuralı",
    safetySub:
      "Kişisel arşivini korumak birincil önceliktir. Her dönüştürme sonucu tutulmadan önce sıkı otomatik doğrulamadan geçer.",
    safetyRules: [
      {
        num: "01",
        title: "Kesin Boyut Kontrolü",
        descHtml:
          "Sıkıştırılan çıktı orijinal dosyadan gerçekten küçük değilse (<code>yeni &ge; orijinal</code>), yeni dosya anında silinir ve orijinale asla dokunulmaz.",
      },
      {
        num: "02",
        title: "Çözünürlük Güvenlik Kilidi",
        descHtml:
          "Dönüştürülen fotoğrafların piksel genişlik ve yüksekliği kaynakla birebir doğrulanır. Beklenmeyen kırpılma veya tek karo HEIC hatası anında reddedilir.",
      },
      {
        num: "03",
        title: "EXIF ve Tarih Koruması",
        descHtml:
          "Oluşturulma, değiştirilme ve erişim zaman damgaları ile EXIF ve konteyner etiketleri her dosya sonrasında kopyalanır ve doğrulanır.",
      },
      {
        num: "04",
        title: "Zararsız Çıktı Yapısı",
        descHtml:
          "Orijinaller asla kalıcı silinmez. Çıktılar temiz bir <code>output/</code> klasörüne yazılır (atlanan dosyalar isteğe bağlı kopyalanır); orijinaller yerinde kalır, <code>_yedek</code> klasörüne veya Çöp Kutusu'na taşınır.",
      },
    ],

    downloadHeading: "ByteDiet'i İndir",
    downloadStatusDefault:
      "GitHub Releases üzerinden Windows, macOS ve Linux için hazır kurulum paketleri.",
    winBadge: "64-bit",
    winDescHtml:
      "Yerel Tauri v2 masaüstü uygulaması (WebView2). NSIS <code>.exe</code> veya <code>.msi</code> kurucusunu seç.",
    winBtnDefault: "Windows için İndir",
    macBadge: "Apple Silicon & Intel",
    macDescHtml: "Hem M-serisi hem de Intel Mac'ler için disk görüntüsü (<code>.dmg</code>) paketleri.",
    macBtnDefault: "macOS için İndir",
    linuxBadge: "x86_64",
    linuxDescHtml:
      "Taşınabilir <code>.AppImage</code>, Debian/Ubuntu <code>.deb</code> ve Fedora/RHEL <code>.rpm</code> paketleri.",
    linuxBtnDefault: "Linux için İndir",
    unsignedNoticeHtml:
      "<strong>İmzasız Açık Kaynak Uygulama Notu:</strong> ByteDiet ücretli bir Microsoft/Apple kod imzalama sertifikası kullanmaz. <strong>Windows</strong>'ta SmartScreen ekranında <em>Ek bilgi → Yine de çalıştır</em> seçeneğini kullanabilir; <strong>macOS</strong>'ta <code>xattr -cr /Applications/ByteDiet.app</code> çalıştırabilir veya <em>Sistem Ayarları → Gizlilik ve Güvenlik → Yine de Aç</em> yolunu izleyebilirsin.",

    setupHeading: "Hızlı Kurulum: FFmpeg ve ImageMagick",
    setupSubHtml:
      "ByteDiet kurulum boyutunu hafif tutmak için sistemindeki <code>ffmpeg</code>, <code>ffprobe</code> ve <code>magick</code> araçlarını kullanır ve açılışta otomatik algılar.",
    setupTabsAria: "İşletim sistemi kurulum komutları",
    copyLabel: "Kopyala",
    copyAptLabel: "apt Kopyala",

    companionTag: "Tamamlayıcı Proje",
    companionTitle: "Google Fotoğraflar Takeout mu kullanıyorsun?",
    companionDescHtml:
      "ByteDiet'i <strong>gphotos-fixer</strong> ile birlikte kullan: önce bozuk Takeout tarihlerini ve metaverilerini onar, ardından ByteDiet ile tüm düzeltilmiş tarihleri koruyarak arşivini güvenle küçült.",
    companionCta: "gphotos-fixer'ı İncele →",

    vibeTag: "Şeffaf Vibe Coding",
    vibeTitle: "Gemini 4 Neon ve Antigravity ile Geliştirildi",
    vibeDescHtml:
      "ByteDiet, <strong>Antigravity</strong> içinde <strong>Gemini 4 Neon</strong> ile, açık bir mühendislik şartnamesi ve otomatik Rust güvenlik testleri rehberliğinde şeffafça geliştirildi. Tüm teknik kuralları <code>GEMINI.md</code> içinde okuyabilirsin.",
    vibeCta: "GEMINI.md Dosyasını Oku →",

    footerLicense: "MIT Lisansı",
    footerBy: "Geliştirici:",
    footerAltReadmeLabel: "English README",
    footerAltReadmeUrl: "https://github.com/nazimcanislam/byte-diet/blob/main/README.md",
    footerReleases: "Sürümler",
    footerMit: "MIT Lisansı",

    clientStrings: {
      savedSuffix: "kazanç",
      copied: "Kopyalandı!",
      failed: "Hata",
      dlWindows: "Windows için İndir",
      dlMacos: "macOS için İndir",
      dlLinux: "Linux için İndir",
      latestReleaseTpl: "Son sürüm: {version} — GitHub Releases doğrudan indirme bağlantıları.",
      winExe: "Windows Kurulum (.exe)",
      winMsi: "Windows MSI (.msi)",
      macArm: "macOS Apple Silicon (.dmg)",
      macIntel: "macOS Intel (.dmg)",
      macAny: "macOS (.dmg)",
      linAppImage: "Linux AppImage",
      linDeb: "Debian / Ubuntu (.deb)",
      linRpm: "Fedora / RHEL (.rpm)",
    },
  },
};
