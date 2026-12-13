use serde::{Deserialize, Serialize};
use std::env;
use std::ffi::OsStr;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::{AppHandle, Manager};

/// Harici komutları (ffmpeg/ffprobe) Windows'ta siyah konsol penceresi açmadan başlatır.
pub fn command_no_window<S: AsRef<OsStr>>(program: S) -> Command {
    let mut cmd = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
}

/// Kullanıcının ayarlar ekranından kaydedebileceği özel FFmpeg / FFprobe / ImageMagick yolları.
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct FfmpegPathsConfig {
    pub ffmpeg_path: Option<String>,
    pub ffprobe_path: Option<String>,
    pub magick_path: Option<String>,
}

/// Tek bir çalıştırılabilir dosyanın (ffmpeg veya ffprobe) doğrulama sonucu.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BinaryStatus {
    pub found: bool,
    pub path: Option<String>,
    pub version: Option<String>,
    pub source: String,
    pub error: Option<String>,
}

/// Sistemde tespit edilen donanım hızlandırıcı (GPU kodlayıcı) bilgisi.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HardwareAccelerator {
    pub encoder: String,
    pub codec: String,
    pub vendor: String,
    pub verified: bool,
    pub details: String,
}

/// HEIC / HEIF dosyalarının okuma ve yazma uyumluluğuna dair ön kontrol raporu.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HeicSupportInfo {
    pub can_decode: bool,
    pub can_encode: bool,
    pub has_warning: bool,
    pub title: String,
    pub reason: String,
    pub solution: String,
}

/// Ön yüze döndürülen tam FFmpeg + ImageMagick + GPU durum raporu.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FfmpegStatusReport {
    /// Çalışan işletim sistemi: "windows", "macos" veya "linux"
    pub platform: String,
    pub ffmpeg: BinaryStatus,
    pub ffprobe: BinaryStatus,
    pub magick: BinaryStatus,
    pub custom_ffmpeg_path: Option<String>,
    pub custom_ffprobe_path: Option<String>,
    pub custom_magick_path: Option<String>,
    pub searched_locations: Vec<String>,
    pub hardware_accelerators: Vec<HardwareAccelerator>,
    pub heic_support: HeicSupportInfo,
}

/// Ayar dosyasının (ffmpeg_config.json) tam yolunu döndürür.
/// `Result` döndürerek klasör oluşturma veya yol çözümleme hatalarını yukarı taşır (`?`).
fn config_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Uygulama yapılandırma klasörü bulunamadı: {e}"))?;

    if !config_dir.exists() {
        fs::create_dir_all(&config_dir)
            .map_err(|e| format!("Yapılandırma klasörü oluşturulamadı: {e}"))?;
    }

    Ok(config_dir.join("ffmpeg_config.json"))
}

/// Kayıtlı özel yolları diskten okur; dosya yoksa boş varsayılan döner.
pub fn load_config(app: &AppHandle) -> FfmpegPathsConfig {
    let Ok(path) = config_file_path(app) else {
        return FfmpegPathsConfig::default();
    };
    let Ok(content) = fs::read_to_string(path) else {
        return FfmpegPathsConfig::default();
    };
    serde_json::from_str(&content).unwrap_or_default()
}

/// Özel yolları diske JSON olarak kaydeder.
fn save_config(app: &AppHandle, config: &FfmpegPathsConfig) -> Result<(), String> {
    let path = config_file_path(app)?;
    let json = serde_json::to_string_pretty(config)
        .map_err(|e| format!("Ayarlar JSON formatına dönüştürülemedi: {e}"))?;
    fs::write(path, json).map_err(|e| format!("Ayar dosyası yazılamadı: {e}"))?;
    Ok(())
}

/// Bir ikili dosya için aranacak olası yolları sırasıyla üretir.
fn build_candidate_paths(binary_name: &str, custom_path: Option<&str>) -> Vec<(String, PathBuf)> {
    let exe_name = if cfg!(windows) {
        format!("{binary_name}.exe")
    } else {
        binary_name.to_string()
    };

    let mut candidates: Vec<(String, PathBuf)> = Vec::new();

    // 1. Kullanıcının ayarlardan tanımladığı özel yol en yüksek önceliğe sahiptir.
    if let Some(custom) = custom_path {
        let trimmed = custom.trim();
        if !trimmed.is_empty() {
            let p = PathBuf::from(trimmed);
            // Kullanıcı klasör yolu verdiyse sonuna exe adını ekle
            let resolved = if p.is_dir() { p.join(&exe_name) } else { p };
            candidates.push(("Kullanıcı Ayarı".to_string(), resolved));
        }
    }

    // 2. Uygulamanın kendi çalıştırıldığı klasör (taşınabilir kurulum desteği)
    if let Ok(current_exe) = env::current_exe() {
        if let Some(parent) = current_exe.parent() {
            candidates.push(("Uygulama Klasörü".to_string(), parent.join(&exe_name)));
        }
    }

    // 3. Sistem PATH ortam değişkeni içindeki tüm klasörler
    if let Some(path_var) = env::var_os("PATH") {
        for dir in env::split_paths(&path_var) {
            candidates.push(("Sistem PATH".to_string(), dir.join(&exe_name)));
        }
    }

    // 4. Windows'ta sık kullanılan standart FFmpeg kurulum dizinleri
    if cfg!(windows) {
        let static_dirs = [
            r"C:\ffmpeg\bin",
            r"C:\Program Files\ffmpeg\bin",
            r"C:\Program Files (x86)\ffmpeg\bin",
            r"C:\ProgramData\chocolatey\bin",
        ];
        for dir in static_dirs {
            candidates.push(("Standart Kurulum Klasörü".to_string(), Path::new(dir).join(&exe_name)));
        }

        // ImageMagick genellikle sürüm numaralı klasöre kurulur (ör. C:\Program Files\ImageMagick-7.1.2-Q16-HDRI)
        if binary_name == "magick" {
            for base in [r"C:\Program Files", r"C:\Program Files (x86)"] {
                if let Ok(entries) = fs::read_dir(base) {
                    for entry in entries.flatten() {
                        let name = entry.file_name().to_string_lossy().to_string();
                        if name.to_ascii_lowercase().starts_with("imagemagick") {
                            candidates.push((
                                "ImageMagick Kurulum Klasörü".to_string(),
                                entry.path().join(&exe_name),
                            ));
                        }
                    }
                }
            }
        }

        if let Ok(local_app_data) = env::var("LOCALAPPDATA") {
            let winget_link = PathBuf::from(&local_app_data)
                .join("Microsoft")
                .join("WinGet")
                .join("Links")
                .join(&exe_name);
            candidates.push(("WinGet Bağlantısı".to_string(), winget_link));
        }

        if let Ok(user_profile) = env::var("USERPROFILE") {
            let scoop_shim = PathBuf::from(&user_profile)
                .join("scoop")
                .join("shims")
                .join(&exe_name);
            candidates.push(("Scoop Klasörü".to_string(), scoop_shim));
        }
    } else {
        // macOS (Homebrew Apple Silicon / Intel) ve Linux standart kurulum dizinleri
        // GUI uygulamaları Finder'dan başlatıldığında PATH içinde Homebrew yolları olmayabilir.
        let unix_dirs = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/snap/bin"];
        for dir in unix_dirs {
            candidates.push(("Standart Kurulum Klasörü".to_string(), Path::new(dir).join(&exe_name)));
        }
    }

    candidates
}

/// Verilen yoldaki `ffmpeg` veya `ffprobe` ikilisini `-version` komutuyla doğrular.
fn verify_binary(path: &Path) -> Result<String, String> {
    if !path.is_file() {
        return Err("Dosya bulunamadı".to_string());
    }

    let output = command_no_window(path)
        .arg("-version")
        .output()
        .map_err(|e| format!("Çalıştırılamadı: {e}"))?;

    if !output.status.success() {
        return Err(format!("Hata kodu ile sonlandı: {}", output.status));
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let first_line = stdout
        .lines()
        .next()
        .unwrap_or("Sürüm okunamadı")
        .trim()
        .to_string();

    Ok(first_line)
}

/// Aday yolları tarayarak ilk geçerli ikiliyi döndürür.
/// `searched` listesine kontrol edilen konumları ekler (kullanıcıya şeffaf bilgi için).
fn locate_binary(
    binary_name: &str,
    custom_path: Option<&str>,
    searched: &mut Vec<String>,
) -> BinaryStatus {
    let candidates = build_candidate_paths(binary_name, custom_path);
    let mut last_error: Option<String> = None;

    for (source, candidate) in candidates {
        let display = candidate.to_string_lossy().to_string();
        if !searched.contains(&display) {
            searched.push(display.clone());
        }

        match verify_binary(&candidate) {
            Ok(version_line) => {
                return BinaryStatus {
                    found: true,
                    path: Some(display),
                    version: Some(version_line),
                    source,
                    error: None,
                };
            }
            Err(err) => {
                // Özel yol verilmişse kullanıcıya neden başarısız olduğunu göster
                if source == "Kullanıcı Ayarı" {
                    last_error = Some(format!("Özel yol geçersiz ({display}): {err}"));
                }
            }
        }
    }

    BinaryStatus {
        found: false,
        path: None,
        version: None,
        source: "Bulunamadı".to_string(),
        error: last_error.or_else(|| {
            Some(format!(
                "{binary_name} sistemde bulunamadı. Lütfen FFmpeg kurun veya ayarlardan yolunu gösterin."
            ))
        }),
    }
}

/// FFmpeg içindeki donanım hızlandırıcıları (NVENC, Apple VideoToolbox, QSV, AMF) 1 karelik test ile doğrular.
/// `ffmpeg_path` ödünç alınır (`&str`), yeni sahiplik gerekmez.
fn detect_hardware_accelerators(ffmpeg_path: &str) -> Vec<HardwareAccelerator> {
    let targets = [
        ("h264_nvenc", "H.264 (AVC)", "NVIDIA NVENC"),
        ("hevc_nvenc", "HEVC (H.265)", "NVIDIA NVENC"),
        ("av1_nvenc", "AV1", "NVIDIA NVENC"),
        ("h264_videotoolbox", "H.264 (AVC)", "Apple VideoToolbox"),
        ("hevc_videotoolbox", "HEVC (H.265)", "Apple VideoToolbox"),
        ("h264_qsv", "H.264 (AVC)", "Intel Quick Sync (QSV)"),
        ("hevc_qsv", "HEVC (H.265)", "Intel Quick Sync (QSV)"),
        ("av1_qsv", "AV1", "Intel Quick Sync (QSV)"),
        ("h264_amf", "H.264 (AVC)", "AMD AMF"),
        ("hevc_amf", "HEVC (H.265)", "AMD AMF"),
        ("av1_amf", "AV1", "AMD AMF"),
    ];

    // Önce FFmpeg'in derlenmiş kodlayıcı listesini al (desteklenmeyenleri hızlı elemek için)
    let encoders_out = command_no_window(ffmpeg_path)
        .args(["-hide_banner", "-encoders"])
        .output();

    let available_text = match encoders_out {
        Ok(out) if out.status.success() => String::from_utf8_lossy(&out.stdout).to_string(),
        _ => return Vec::new(),
    };

    let mut found = Vec::new();

    for (encoder, codec, vendor) in targets {
        if !available_text.contains(encoder) {
            continue;
        }

        // Gerçek sürücü ve GPU uyumluluğunu 1 siyah kare kodlayarak doğrula
        let probe = command_no_window(ffmpeg_path)
            .args([
                "-hide_banner",
                "-loglevel",
                "error",
                "-f",
                "lavfi",
                "-i",
                "color=c=black:s=256x256:d=0.04",
                "-frames:v",
                "1",
                "-c:v",
                encoder,
                "-f",
                "null",
                "-",
            ])
            .output();

        if let Ok(result) = probe {
            if result.status.success() {
                found.push(HardwareAccelerator {
                    encoder: encoder.to_string(),
                    codec: codec.to_string(),
                    vendor: vendor.to_string(),
                    verified: true,
                    details: format!("{vendor} donanım kodlaması aktif ve doğrulandı"),
                });
            }
        }
    }

    found
}

/// ImageMagick'in .heic / .heif dosyalarını çözme ve yazma yeteneğini önceden kontrol eder.
fn inspect_heic_support(magick_path: Option<&str>) -> HeicSupportInfo {
    let (magick_bin_name, install_cmd) = if cfg!(windows) {
        ("magick.exe", "winget install ImageMagick.ImageMagick")
    } else if cfg!(target_os = "macos") {
        ("magick", "brew install imagemagick")
    } else {
        ("magick", "sudo apt install imagemagick")
    };

    let Some(path) = magick_path else {
        return HeicSupportInfo {
            can_decode: false,
            can_encode: false,
            has_warning: true,
            title: "Fotoğraf Motoru (ImageMagick) Bulunamadı".to_string(),
            reason: format!("Fotoğraf analizi ve dönüştürmesi (özellikle karolu .heic/.heif ve WebP) için ImageMagick ({magick_bin_name}) gereklidir."),
            solution: format!("{install_cmd} komutuyla kurabilir veya ayarlardan {magick_bin_name} yolunu tanımlayabilirsiniz."),
        };
    };

    let format_text = command_no_window(path)
        .args(["-list", "format"])
        .output()
        .ok()
        .filter(|o| o.status.success())
        .map(|o| String::from_utf8_lossy(&o.stdout).to_string())
        .unwrap_or_default();

    let mut can_decode = false;
    let mut can_encode = false;

    for line in format_text.lines() {
        let tokens: Vec<&str> = line.split_whitespace().collect();
        if tokens.len() >= 3 {
            let fmt = tokens[0].trim_end_matches('*');
            if fmt.eq_ignore_ascii_case("HEIC") || fmt.eq_ignore_ascii_case("HEIF") {
                let mode = tokens[2];
                if mode.contains('r') {
                    can_decode = true;
                }
                if mode.contains('w') {
                    can_encode = true;
                }
            }
        }
    }

    if !can_decode {
        HeicSupportInfo {
            can_decode: false,
            can_encode,
            has_warning: true,
            title: "HEIC / HEIF Okuma Desteği Eksik (ImageMagick)".to_string(),
            reason: "Kurulu ImageMagick derlemesinde libheif (HEIC/HEIF) desteği bulunmuyor.".to_string(),
            solution: format!("ImageMagick'in güncel sürümünü kurun: {install_cmd}"),
        }
    } else if !can_encode {
        HeicSupportInfo {
            can_decode: true,
            can_encode: false,
            has_warning: true,
            title: "HEIC / HEIF Durumu: Okuma Hazır, HEIC Çıktı Kapalı".to_string(),
            reason: "ImageMagick (libheif) kurulumunuz karolu .heic/.heif fotoğrafları tam çözünürlükte sorunsuz okuyup WebP, AVIF veya JPG'e çevirebilir; ancak yeni .heic dosya yazma (r--) bu derlemede kapalıdır.".to_string(),
            solution: "HEIC/HEIF fotoğraflar için hedef format olarak WebP, AVIF veya JPG seçin. Dönüştürülemeyen dosyalar olursa orijinalleri output klasöründe korunur.".to_string(),
        }
    } else {
        HeicSupportInfo {
            can_decode: true,
            can_encode: true,
            has_warning: false,
            title: "HEIC / HEIF Tam Destekli (ImageMagick)".to_string(),
            reason: "ImageMagick kurulumunuz HEIC/HEIF okuma ve yazma işlemlerini tam destekliyor.".to_string(),
            solution: "Ek işlem gerekmez.".to_string(),
        }
    }
}

/// Sistem genelindeki FFmpeg, FFprobe, ImageMagick durumunu ve aktif GPU hızlandırıcıları raporlar.
pub fn inspect_ffmpeg_environment(app: &AppHandle) -> FfmpegStatusReport {
    let config = load_config(app);
    let mut searched_locations = Vec::new();

    let ffmpeg = locate_binary(
        "ffmpeg",
        config.ffmpeg_path.as_deref(),
        &mut searched_locations,
    );

    // Eğer kullanıcı sadece ffmpeg klasörünü/yolunu verdiyse, yanındaki ffprobe'u da akıllıca dene
    let inferred_ffprobe = if config.ffprobe_path.is_none() {
        config.ffmpeg_path.as_ref().and_then(|p| {
            let path = Path::new(p);
            path.parent().map(|dir| {
                let probe_name = if cfg!(windows) { "ffprobe.exe" } else { "ffprobe" };
                dir.join(probe_name).to_string_lossy().to_string()
            })
        })
    } else {
        config.ffprobe_path.clone()
    };

    let ffprobe = locate_binary(
        "ffprobe",
        inferred_ffprobe.as_deref(),
        &mut searched_locations,
    );

    let magick = locate_binary(
        "magick",
        config.magick_path.as_deref(),
        &mut searched_locations,
    );

    let hardware_accelerators = match ffmpeg.path.as_deref() {
        Some(path) if ffmpeg.found => detect_hardware_accelerators(path),
        _ => Vec::new(),
    };

    let heic_support = inspect_heic_support(if magick.found {
        magick.path.as_deref()
    } else {
        None
    });

    FfmpegStatusReport {
        platform: env::consts::OS.to_string(),
        ffmpeg,
        ffprobe,
        magick,
        custom_ffmpeg_path: config.ffmpeg_path,
        custom_ffprobe_path: config.ffprobe_path,
        custom_magick_path: config.magick_path,
        searched_locations,
        hardware_accelerators,
        heic_support,
    }
}

/// Şu an geçerli `magick` (ImageMagick) ikilisinin yolunu döndürür; yoksa açıklayıcı hata verir.
pub fn resolve_magick_path(app: &AppHandle) -> Result<String, String> {
    let config = load_config(app);
    let mut searched = Vec::new();
    let status = locate_binary("magick", config.magick_path.as_deref(), &mut searched);
    status.path.ok_or_else(|| {
        status.error.unwrap_or_else(|| {
            let bin_name = if cfg!(windows) { "magick.exe" } else { "magick" };
            format!("ImageMagick ({bin_name}) bulunamadı. Lütfen ImageMagick kurun veya ayarlardan yolunu tanımlayın.")
        })
    })
}

/// Şu an geçerli `ffmpeg` ikilisinin yolunu döndürür; yoksa açıklayıcı hata verir.
pub fn resolve_ffmpeg_path(app: &AppHandle) -> Result<String, String> {
    let config = load_config(app);
    let mut searched = Vec::new();
    let status = locate_binary("ffmpeg", config.ffmpeg_path.as_deref(), &mut searched);
    status.path.ok_or_else(|| {
        status
            .error
            .unwrap_or_else(|| "ffmpeg bulunamadı. Lütfen ayarlardan yolunu tanımlayın.".to_string())
    })
}

/// Şu an geçerli `ffprobe` ikilisinin yolunu döndürür; yoksa açıklayıcı hata verir.
pub fn resolve_ffprobe_path(app: &AppHandle) -> Result<String, String> {
    let config = load_config(app);
    let mut searched = Vec::new();

    let inferred_ffprobe = if config.ffprobe_path.is_none() {
        config.ffmpeg_path.as_ref().and_then(|p| {
            Path::new(p).parent().map(|dir| {
                let probe_name = if cfg!(windows) { "ffprobe.exe" } else { "ffprobe" };
                dir.join(probe_name).to_string_lossy().to_string()
            })
        })
    } else {
        config.ffprobe_path.clone()
    };

    let status = locate_binary("ffprobe", inferred_ffprobe.as_deref(), &mut searched);
    status.path.ok_or_else(|| {
        status
            .error
            .unwrap_or_else(|| "ffprobe bulunamadı. Lütfen ayarlardan yolunu tanımlayın.".to_string())
    })
}

#[tauri::command]
pub async fn check_ffmpeg_status(app: AppHandle) -> Result<FfmpegStatusReport, String> {
    // Arka plan iş parçacığında çalıştırarak UI'ın donmasını engelliyoruz
    tauri::async_runtime::spawn_blocking(move || inspect_ffmpeg_environment(&app))
        .await
        .map_err(|e| format!("FFmpeg kontrol görevi başarısız oldu: {e}"))
}

#[tauri::command]
pub async fn save_ffmpeg_paths(
    app: AppHandle,
    ffmpeg_path: Option<String>,
    ffprobe_path: Option<String>,
    magick_path: Option<String>,
) -> Result<FfmpegStatusReport, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let normalize = |val: Option<String>| -> Option<String> {
            val.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
        };

        let config = FfmpegPathsConfig {
            ffmpeg_path: normalize(ffmpeg_path),
            ffprobe_path: normalize(ffprobe_path),
            magick_path: normalize(magick_path),
        };
        save_config(&app, &config)?;
        Ok(inspect_ffmpeg_environment(&app))
    })
    .await
    .map_err(|e| format!("Ayar kaydetme görevi başarısız oldu: {e}"))?
}
