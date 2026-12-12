use crate::ffmpeg::{command_no_window, resolve_ffprobe_path, resolve_magick_path};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::BufReader;
use std::path::Path;
use std::time::UNIX_EPOCH;
use tauri::AppHandle;

/// Desteklenen fotoğraf uzantıları (küçük harf).
const PHOTO_EXTENSIONS: &[&str] = &[
    "jpg", "jpeg", "jpe", "jfif", "png", "webp", "bmp", "tiff", "tif", "heic", "heif", "avif",
    "jp2", "j2k", "jxl", "tga", "ppm", "pgm", "pbm", "pnm", "qoi",
];

/// Desteklenen video (ve animasyonlu medya) uzantıları (küçük harf).
const VIDEO_EXTENSIONS: &[&str] = &[
    "mp4", "mkv", "mov", "qt", "avi", "webm", "m4v", "ts", "mts", "m2ts", "wmv", "asf", "flv",
    "f4v", "3gp", "3g2", "mpg", "mpeg", "mpe", "m2v", "vob", "ogv", "rm", "rmvb", "divx", "xvid",
    "mxf", "mod", "tod", "dv", "wtv", "gif",
];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum MediaKind {
    Video,
    Photo,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MetadataTag {
    pub key: String,
    pub value: String,
    pub source: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MetadataSummary {
    pub created_unix_secs: Option<u64>,
    pub modified_unix_secs: Option<u64>,
    pub has_exif: bool,
    pub exif_tag_count: usize,
    pub tags: Vec<MetadataTag>,
}

/// Video için BPP eşiği hesaplanırken kullanılan şeffaf parametreler.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BppParameters {
    pub resolution_tier: String,
    pub base_threshold_30fps: f64,
    pub fps_used: f64,
    pub fps_factor: f64,
    pub final_threshold_bpp: f64,
}

/// Dönüştürme aşamasında seçilebilecek hedef kodek/format seçeneği.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TargetOption {
    pub id: String,
    pub label: String,
    pub is_recommended: bool,
    pub estimated_new_bytes_gpu: u64,
    pub estimated_new_bytes_cpu: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaAnalysisReport {
    pub file_path: String,
    pub file_name: String,
    pub extension: String,
    pub kind: MediaKind,
    pub size_bytes: u64,
    pub width: u32,
    pub height: u32,
    pub codec: String,
    /// Video için: hesaplanan BPP; Fotoğraf için `None`.
    pub bpp: Option<f64>,
    /// Video için FPS + çözünürlük bazlı eşik detayları.
    pub bpp_parameters: Option<BppParameters>,
    /// Video için: FPS ve süre/bit hızı.
    pub fps: Option<f64>,
    pub duration_secs: Option<f64>,
    pub bitrate_bps: Option<f64>,
    pub bitrate_source: Option<String>,
    /// Fotoğraf için: Bayt / Piksel yoğunluğu ve alpha kanalı bilgisi.
    pub bytes_per_pixel: Option<f64>,
    pub density_threshold: Option<f64>,
    pub has_alpha: Option<bool>,
    pub pixel_format: Option<String>,
    /// Teşhis sonucu.
    pub is_bloated: bool,
    pub diagnosis_label: String,
    pub reason: String,
    pub recommendation: String,
    pub default_target: String,
    pub target_options: Vec<TargetOption>,
    pub estimated_new_bytes: u64,
    pub estimated_savings_bytes: u64,
    pub estimated_savings_percent: f64,
    /// Dosya zaman damgaları ve EXIF/konteyner metaverileri.
    pub metadata: MetadataSummary,
}

// --- FFprobe JSON ayrıştırma yapıları ---

#[derive(Debug, Deserialize)]
struct FfprobeOutput {
    streams: Option<Vec<FfprobeStream>>,
    format: Option<FfprobeFormat>,
}

#[derive(Debug, Deserialize)]
struct FfprobeStream {
    codec_type: Option<String>,
    codec_name: Option<String>,
    width: Option<u32>,
    height: Option<u32>,
    pix_fmt: Option<String>,
    r_frame_rate: Option<String>,
    avg_frame_rate: Option<String>,
    bit_rate: Option<String>,
    duration: Option<String>,
    nb_frames: Option<String>,
    tags: Option<HashMap<String, String>>,
    disposition: Option<FfprobeDisposition>,
}

#[derive(Debug, Deserialize)]
struct FfprobeDisposition {
    attached_pic: Option<u8>,
}

#[derive(Debug, Deserialize)]
struct FfprobeFormat {
    duration: Option<String>,
    bit_rate: Option<String>,
    tags: Option<HashMap<String, String>>,
}

/// Dosya uzantısına göre medya türünü belirler.
pub fn classify_extension(ext: &str) -> Option<MediaKind> {
    let lower = ext.trim().trim_start_matches('.').to_ascii_lowercase();
    if VIDEO_EXTENSIONS.contains(&lower.as_str()) {
        Some(MediaKind::Video)
    } else if PHOTO_EXTENSIONS.contains(&lower.as_str()) {
        Some(MediaKind::Photo)
    } else {
        None
    }
}

/// FFprobe kesirli FPS ifadesini ("60000/1001", "30/1", "25") ondalık sayıya çevirir.
pub fn parse_frame_rate(raw: &str) -> Option<f64> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed == "0/0" {
        return None;
    }
    if let Some((num_s, den_s)) = trimmed.split_once('/') {
        let num: f64 = num_s.trim().parse().ok()?;
        let den: f64 = den_s.trim().parse().ok()?;
        if den > 0.0 && num > 0.0 {
            Some(num / den)
        } else {
            None
        }
    } else {
        let val: f64 = trimmed.parse().ok()?;
        if val > 0.0 { Some(val) } else { None }
    }
}

/// MKV/WebM/MOV etiketlerindeki "HH:MM:SS.mmm" süre biçimini saniyeye çevirir.
fn parse_hms_duration(raw: &str) -> Option<f64> {
    let trimmed = raw.trim();
    if let Ok(secs) = trimmed.parse::<f64>() {
        return if secs.is_finite() && secs > 0.0 {
            Some(secs)
        } else {
            None
        };
    }
    let mut parts = trimmed.split(':');
    let h: f64 = parts.next()?.parse().ok()?;
    let m: f64 = parts.next()?.parse().ok()?;
    let s: f64 = parts.next()?.parse().ok()?;
    let total = h * 3600.0 + m * 60.0 + s;
    if total.is_finite() && total > 0.0 {
        Some(total)
    } else {
        None
    }
}

/// Etiket haritasından (büyük/küçük harf duyarsız) DURATION değerini okur.
fn extract_duration_from_tags(tags: Option<&HashMap<String, String>>) -> Option<f64> {
    let map = tags?;
    map.iter()
        .find(|(k, _)| k.eq_ignore_ascii_case("duration"))
        .and_then(|(_, v)| parse_hms_duration(v))
}

/// Akış listesi içinden geçerli çözünürlüğe sahip ana video akışını seçer.
/// Bazı `.mov` dosyalarında ilk akış veri/küçük resim olabildiği için boyut kontrolü de yapılır.
fn select_primary_video_stream(streams: &[FfprobeStream]) -> Option<&FfprobeStream> {
    streams
        .iter()
        .find(|s| {
            s.codec_type.as_deref() == Some("video")
                && s.disposition.as_ref().and_then(|d| d.attached_pic) != Some(1)
                && s.width.unwrap_or(0) > 0
                && s.height.unwrap_or(0) > 0
        })
        .or_else(|| {
            streams.iter().find(|s| {
                s.codec_type.as_deref() == Some("video")
                    && s.width.unwrap_or(0) > 0
                    && s.height.unwrap_or(0) > 0
            })
        })
}

/// Dönüştürme sırasında güvenli akış/kodek seçimi için FFprobe ile özet video akış bilgisi.
#[derive(Debug, Clone)]
pub struct VideoConversionProbe {
    pub width: u32,
    pub height: u32,
    pub pix_fmt: Option<String>,
    pub audio_codecs: Vec<String>,
    pub subtitle_codecs: Vec<String>,
}

/// Dönüştürücü için ses, altyazı, piksel formatı ve boyut bilgisini hızlıca okur.
pub fn probe_video_for_conversion(
    ffprobe_path: &str,
    file_path: &Path,
) -> Option<VideoConversionProbe> {
    let probe = run_ffprobe(ffprobe_path, file_path).ok()?;
    let streams = probe.streams.unwrap_or_default();
    let video = select_primary_video_stream(&streams)?;
    let width = video.width.unwrap_or(0);
    let height = video.height.unwrap_or(0);
    let pix_fmt = video.pix_fmt.clone();

    let audio_codecs = streams
        .iter()
        .filter(|s| s.codec_type.as_deref() == Some("audio"))
        .filter_map(|s| s.codec_name.clone())
        .map(|c| c.to_ascii_lowercase())
        .collect();

    let subtitle_codecs = streams
        .iter()
        .filter(|s| s.codec_type.as_deref() == Some("subtitle"))
        .filter_map(|s| s.codec_name.clone())
        .map(|c| c.to_ascii_lowercase())
        .collect();

    Some(VideoConversionProbe {
        width,
        height,
        pix_fmt,
        audio_codecs,
        subtitle_codecs,
    })
}

/// Piksel formatının şeffaflık (alpha) kanalı içerip içermediğini kontrol eder.
/// Not: "gray" gibi kelimelerde 'a' geçtiği için basit `contains('a')` yerine kesin format adları kontrol edilir.
pub fn has_alpha_pix_fmt(pix_fmt: &str) -> bool {
    let lower = pix_fmt.to_ascii_lowercase();
    let alpha_prefixes = [
        "rgba", "bgra", "argb", "abgr", "ya8", "ya16", "yuva", "gbrap", "pal8",
    ];
    alpha_prefixes.iter().any(|prefix| lower.starts_with(prefix))
}

/// Video için çözünürlük ve FPS'i dikkate alan hedef BPP eşiğini hesaplar.
/// - 1080p @ 30 FPS için taban eşik: 0.120 (GEMINI.md standardı)
/// - Yüksek FPS'te ardışık kare benzerliği arttığı için BPP eşiği hafifçe düşer;
///   düşük FPS'te kare başına biraz daha yüksek BPP normal kabul edilir.
pub fn compute_video_bpp_threshold(width: u32, height: u32, fps: f64) -> BppParameters {
    let pixels = (width as u64) * (height as u64);

    let (resolution_tier, base_threshold_30fps) = if pixels <= 1280 * 720 {
        ("720p ve altı (HD)".to_string(), 0.15)
    } else if pixels <= 1920 * 1080 {
        ("1080p (Full HD)".to_string(), 0.12)
    } else if pixels <= 2560 * 1440 {
        ("1440p (2K/QHD)".to_string(), 0.10)
    } else {
        ("4K ve üzeri (UHD)".to_string(), 0.08)
    };

    // FPS etkisini hesaplamaya kat (15-120 FPS aralığında normalize edilmiş 4. kök ölçeği)
    let safe_fps = if fps.is_finite() && fps > 0.0 {
        fps
    } else {
        30.0
    };
    let fps_factor = (30.0 / safe_fps.clamp(15.0, 120.0)).powf(0.25);
    let final_threshold_bpp = base_threshold_30fps * fps_factor;

    BppParameters {
        resolution_tier,
        base_threshold_30fps,
        fps_used: safe_fps,
        fps_factor,
        final_threshold_bpp,
    }
}

/// Dosya sisteminden oluşturulma/değiştirilme zamanlarını ve EXIF + FFprobe etiketlerini okur.
fn extract_metadata_summary(
    path: &Path,
    format_tags: Option<&HashMap<String, String>>,
    stream_tags: Option<&HashMap<String, String>>,
) -> MetadataSummary {
    let fs_meta = fs::metadata(path).ok();
    let created_unix_secs = fs_meta
        .as_ref()
        .and_then(|m| m.created().ok())
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs());

    let modified_unix_secs = fs_meta
        .as_ref()
        .and_then(|m| m.modified().ok())
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs());

    let mut tags: Vec<MetadataTag> = Vec::new();
    let mut exif_tag_count = 0usize;

    // 1. Fotoğraf ve kapsayıcılardan EXIF bloklarını saf Rust (kamadak-exif) ile oku
    if let Ok(file) = fs::File::open(path) {
        let mut reader = BufReader::new(file);
        if let Ok(exif_data) = exif::Reader::new().read_from_container(&mut reader) {
            for field in exif_data.fields() {
                exif_tag_count += 1;
                // İlk 24 önemli EXIF alanını ön izleme listesine al
                if tags.len() < 24 {
                    let key = field.tag.to_string();
                    let value = field.display_value().with_unit(&exif_data).to_string();
                    if !value.trim().is_empty() {
                        tags.push(MetadataTag {
                            key,
                            value,
                            source: "EXIF".to_string(),
                        });
                    }
                }
            }
        }
    }

    // 2. FFprobe konteyner ve akış etiketlerini ekle (video creation_time, encoder vb.)
    if let Some(map) = format_tags {
        for (k, v) in map {
            if !v.trim().is_empty() {
                tags.push(MetadataTag {
                    key: k.clone(),
                    value: v.clone(),
                    source: "Konteyner".to_string(),
                });
            }
        }
    }
    if let Some(map) = stream_tags {
        for (k, v) in map {
            if !v.trim().is_empty()
                && !tags.iter().any(|t| t.key.eq_ignore_ascii_case(k))
            {
                tags.push(MetadataTag {
                    key: k.clone(),
                    value: v.clone(),
                    source: "Akış".to_string(),
                });
            }
        }
    }

    MetadataSummary {
        created_unix_secs,
        modified_unix_secs,
        has_exif: exif_tag_count > 0,
        exif_tag_count,
        tags,
    }
}

/// FFprobe'u çalıştırıp ayrıştırılmış JSON yapısını döndürür.
fn run_ffprobe(ffprobe_path: &str, file_path: &Path) -> Result<FfprobeOutput, String> {
    let output = command_no_window(ffprobe_path)
        .args([
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
        ])
        .arg(file_path)
        .output()
        .map_err(|e| format!("ffprobe çalıştırılamadı: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!(
            "ffprobe dosyayı okuyamadı (kod {}): {}",
            output.status,
            stderr.trim()
        ));
    }

    serde_json::from_slice::<FfprobeOutput>(&output.stdout)
        .map_err(|e| format!("ffprobe JSON çıktısı çözümlenemedi: {e}"))
}

/// ImageMagick (`magick identify`) ile fotoğrafın tam çözünürlüğünü (karolu HEIC dahil),
/// formatını ve alpha kanalını okur.
pub fn probe_photo_with_magick(
    magick_path: &str,
    file_path: &Path,
) -> Result<(u32, u32, String, String, bool), String> {
    let input_frame = format!("{}[0]", file_path.to_string_lossy());
    let output = command_no_window(magick_path)
        .args(["identify", "-format", "%w|%h|%m|%[channels]"])
        .arg(&input_frame)
        .output()
        .map_err(|e| format!("ImageMagick (magick identify) çalıştırılamadı: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!(
            "ImageMagick dosyayı okuyamadı (kod {}): {}",
            output.status,
            stderr.trim()
        ));
    }

    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let parts: Vec<&str> = stdout.split('|').collect();
    if parts.len() < 4 {
        return Err(format!("ImageMagick çıktı formatı beklenenden farklı: {stdout}"));
    }

    let width: u32 = parts[0]
        .trim()
        .parse()
        .map_err(|_| format!("Genişlik okunamadı: {}", parts[0]))?;
    let height: u32 = parts[1]
        .trim()
        .parse()
        .map_err(|_| format!("Yükseklik okunamadı: {}", parts[1]))?;

    if width == 0 || height == 0 {
        return Err("Fotoğraf çözünürlüğü sıfır olarak okundu.".to_string());
    }

    let codec = parts[2].trim().to_ascii_lowercase();
    let channels = parts[3].trim().to_ascii_lowercase();
    let has_alpha = channels.ends_with('a') && channels != "gray";

    Ok((width, height, codec, channels, has_alpha))
}

/// Tek bir video veya fotoğraf dosyasını salt okunur biçimde analiz eder.
/// Videolar için `ffprobe`, fotoğraflar için öncelikle `ImageMagick` (`magick`) kullanılır.
pub fn analyze_file(
    ffprobe_path: Option<&str>,
    magick_path: Option<&str>,
    file_path_str: &str,
) -> Result<MediaAnalysisReport, String> {
    let path = Path::new(file_path_str);
    if !path.is_file() {
        return Err(format!("Dosya bulunamadı: {file_path_str}"));
    }

    let extension = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .ok_or_else(|| "Dosya uzantısı okunamadı.".to_string())?;

    let kind = classify_extension(&extension).ok_or_else(|| {
        format!("Desteklenmeyen dosya uzantısı: .{extension}")
    })?;

    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or(file_path_str)
        .to_string();

    let size_bytes = fs::metadata(path)
        .map_err(|e| format!("Dosya boyutu okunamadı: {e}"))?
        .len();

    if size_bytes == 0 {
        return Err("Dosya boş (0 bayt).".to_string());
    }

    match kind {
        MediaKind::Photo => {
            if let Some(magick) = magick_path {
                let (width, height, codec, channels, has_alpha) =
                    probe_photo_with_magick(magick, path)?;
                let metadata = extract_metadata_summary(path, None, None);
                return analyze_photo_metrics(
                    file_path_str,
                    file_name,
                    extension,
                    size_bytes,
                    width,
                    height,
                    codec,
                    channels,
                    has_alpha,
                    metadata,
                );
            }

            // ImageMagick yoksa yalnızca geçici yedek olarak ffprobe denenir
            let ffprobe = ffprobe_path.ok_or_else(|| {
                "Fotoğraf analizi için ImageMagick (magick.exe) bulunamadı.".to_string()
            })?;
            let probe = run_ffprobe(ffprobe, path)?;
            let streams = probe.streams.unwrap_or_default();
            let primary_stream = streams
                .iter()
                .find(|s| {
                    s.codec_type.as_deref() == Some("video")
                        && s.disposition.as_ref().and_then(|d| d.attached_pic) != Some(1)
                })
                .ok_or_else(|| "Dosyada görüntü akışı bulunamadı.".to_string())?;

            let width = primary_stream
                .width
                .filter(|&w| w > 0)
                .ok_or_else(|| "Görüntü genişliği okunamadı.".to_string())?;
            let height = primary_stream
                .height
                .filter(|&h| h > 0)
                .ok_or_else(|| "Görüntü yüksekliği okunamadı.".to_string())?;
            let codec = primary_stream
                .codec_name
                .clone()
                .unwrap_or_else(|| "bilinmiyor".to_string());
            let pix_fmt = primary_stream
                .pix_fmt
                .clone()
                .unwrap_or_else(|| "bilinmiyor".to_string());
            let has_alpha = has_alpha_pix_fmt(&pix_fmt);
            let metadata = extract_metadata_summary(
                path,
                probe.format.as_ref().and_then(|f| f.tags.as_ref()),
                primary_stream.tags.as_ref(),
            );

            analyze_photo_metrics(
                file_path_str,
                file_name,
                extension,
                size_bytes,
                width,
                height,
                codec,
                pix_fmt,
                has_alpha,
                metadata,
            )
        }
        MediaKind::Video => {
            let ffprobe = ffprobe_path.ok_or_else(|| {
                "Video analizi için ffprobe bulunamadı. Lütfen FFmpeg kurun veya yolunu ayarlayın."
                    .to_string()
            })?;
            let probe = run_ffprobe(ffprobe, path)?;
            let streams = probe.streams.unwrap_or_default();

            let primary_stream = select_primary_video_stream(&streams)
                .ok_or_else(|| "Dosyada video akışı bulunamadı.".to_string())?;

            let width = primary_stream
                .width
                .filter(|&w| w > 0)
                .ok_or_else(|| "Video genişliği okunamadı.".to_string())?;
            let height = primary_stream
                .height
                .filter(|&h| h > 0)
                .ok_or_else(|| "Video yüksekliği okunamadı.".to_string())?;
            let codec = primary_stream
                .codec_name
                .clone()
                .unwrap_or_else(|| "bilinmiyor".to_string());
            let metadata = extract_metadata_summary(
                path,
                probe.format.as_ref().and_then(|f| f.tags.as_ref()),
                primary_stream.tags.as_ref(),
            );

            // Tek karelik statik GIF dosyalarını video yerine fotoğraf olarak değerlendir
            if extension == "gif" {
                let nb_frames = primary_stream
                    .nb_frames
                    .as_deref()
                    .and_then(|n| n.trim().parse::<u64>().ok());
                let has_duration = primary_stream
                    .duration
                    .as_deref()
                    .and_then(|d| d.parse::<f64>().ok())
                    .or_else(|| {
                        probe
                            .format
                            .as_ref()
                            .and_then(|f| f.duration.as_deref())
                            .and_then(|d| d.parse::<f64>().ok())
                    })
                    .is_some_and(|d| d > 0.0);

                if nb_frames == Some(1) || (!has_duration && nb_frames.is_none()) {
                    let pix_fmt = primary_stream
                        .pix_fmt
                        .clone()
                        .unwrap_or_else(|| "pal8".to_string());
                    let has_alpha = has_alpha_pix_fmt(&pix_fmt);
                    return analyze_photo_metrics(
                        file_path_str,
                        file_name,
                        extension,
                        size_bytes,
                        width,
                        height,
                        codec,
                        pix_fmt,
                        has_alpha,
                        metadata,
                    );
                }
            }

            analyze_video_stream(
                file_path_str,
                file_name,
                extension,
                size_bytes,
                width,
                height,
                codec,
                primary_stream,
                probe.format.as_ref(),
                metadata,
            )
        }
    }
}

#[allow(clippy::too_many_arguments)]
fn analyze_video_stream(
    file_path: &str,
    file_name: String,
    extension: String,
    size_bytes: u64,
    width: u32,
    height: u32,
    codec: String,
    stream: &FfprobeStream,
    format: Option<&FfprobeFormat>,
    metadata: MetadataSummary,
) -> Result<MediaAnalysisReport, String> {
    let fps = stream
        .avg_frame_rate
        .as_deref()
        .and_then(parse_frame_rate)
        .or_else(|| stream.r_frame_rate.as_deref().and_then(parse_frame_rate))
        .unwrap_or(30.0);

    let duration_secs = stream
        .duration
        .as_deref()
        .and_then(|d| d.parse::<f64>().ok())
        .or_else(|| {
            format
                .and_then(|f| f.duration.as_deref())
                .and_then(|d| d.parse::<f64>().ok())
        })
        .or_else(|| extract_duration_from_tags(stream.tags.as_ref()))
        .or_else(|| extract_duration_from_tags(format.and_then(|f| f.tags.as_ref())))
        .or_else(|| {
            stream
                .nb_frames
                .as_deref()
                .and_then(|n| n.trim().parse::<f64>().ok())
                .filter(|&n| n > 0.0 && fps > 0.0)
                .map(|n| n / fps)
        })
        .filter(|&d| d.is_finite() && d > 0.0);

    // Bit hızını önce video akışından, yoksa konteynerden, o da yoksa boyut/süre oranından al
    let (bitrate_bps, bitrate_source) = if let Some(br) = stream
        .bit_rate
        .as_deref()
        .and_then(|b| b.parse::<f64>().ok())
        .filter(|&b| b > 0.0)
    {
        (br, "Video Akışı".to_string())
    } else if let Some(br) = format
        .and_then(|f| f.bit_rate.as_deref())
        .and_then(|b| b.parse::<f64>().ok())
        .filter(|&b| b > 0.0)
    {
        (br, "Konteyner Toplam".to_string())
    } else if let Some(dur) = duration_secs {
        (((size_bytes as f64) * 8.0) / dur, "Dosya Boyutu / Süre".to_string())
    } else {
        return Err("Videonun bit hızı ve süresi okunamadığı için BPP hesaplanamadı.".to_string());
    };

    let pixel_rate = (width as f64) * (height as f64) * fps;
    let bpp = bitrate_bps / pixel_rate;
    let bpp_params = compute_video_bpp_threshold(width, height, fps);

    let is_bloated = bpp > bpp_params.final_threshold_bpp;
    let codec_lower = codec.to_ascii_lowercase();
    let is_h264 = codec_lower == "h264" || codec_lower == "avc1";
    let is_hevc = codec_lower == "hevc" || codec_lower == "h265";
    let is_av1 = codec_lower == "av1";

    let estimate_for_bpp = |target_bpp: f64| -> u64 {
        if !is_bloated {
            return size_bytes;
        }
        let ratio = (target_bpp / bpp).clamp(0.10, 0.92);
        let new_bytes = ((size_bytes as f64) * ratio).round() as u64;
        new_bytes.min(size_bytes.saturating_sub(1))
    };

    let est_h264_gpu = estimate_for_bpp(bpp_params.final_threshold_bpp * 1.00);
    let est_h264_cpu = estimate_for_bpp(bpp_params.final_threshold_bpp * 0.86);
    let est_hevc_gpu = estimate_for_bpp(bpp_params.final_threshold_bpp * 0.84);
    let est_hevc_cpu = estimate_for_bpp(bpp_params.final_threshold_bpp * 0.68);
    let est_av1_gpu = estimate_for_bpp(bpp_params.final_threshold_bpp * 0.72);
    let est_av1_cpu = estimate_for_bpp(bpp_params.final_threshold_bpp * 0.56);

    let target_options = vec![
        TargetOption {
            id: "h264".to_string(),
            label: if is_h264 {
                "H.264 (Aynı Kodek — Verimli)".to_string()
            } else {
                "H.264 (Yüksek Uyumluluk)".to_string()
            },
            is_recommended: false,
            estimated_new_bytes_gpu: est_h264_gpu,
            estimated_new_bytes_cpu: est_h264_cpu,
        },
        TargetOption {
            id: "hevc".to_string(),
            label: if is_hevc {
                "H.265 / HEVC (Aynı Kodek — Verimli)".to_string()
            } else {
                "H.265 / HEVC".to_string()
            },
            is_recommended: is_bloated && !is_av1,
            estimated_new_bytes_gpu: est_hevc_gpu,
            estimated_new_bytes_cpu: est_hevc_cpu,
        },
        TargetOption {
            id: "av1".to_string(),
            label: if is_av1 {
                "AV1 (Aynı Kodek — Verimli)".to_string()
            } else {
                "AV1 (Maksimum Sıkıştırma)".to_string()
            },
            is_recommended: is_bloated,
            estimated_new_bytes_gpu: est_av1_gpu,
            estimated_new_bytes_cpu: est_av1_cpu,
        },
    ];

    // Varsayılan hedef olarak dosyanın kendi kodeği korunur; kullanıcı isterse H.265 / AV1 seçebilir
    let default_target = if is_av1 {
        "av1".to_string()
    } else if is_hevc {
        "hevc".to_string()
    } else {
        "h264".to_string()
    };

    let estimated_new_bytes = target_options
        .iter()
        .find(|opt| opt.id == default_target)
        .map(|opt| opt.estimated_new_bytes_gpu)
        .unwrap_or(size_bytes);

    let (diagnosis_label, reason, recommendation) = if is_bloated {
        (
            "Verimsiz / Şişkin".to_string(),
            format!(
                "BPP değeri ({bpp:.3}), {} ({:.2} FPS) için hesaplanan {:.3} eşiğinin üzerinde. (Kodek: {})",
                bpp_params.resolution_tier, fps, bpp_params.final_threshold_bpp, codec
            ),
            "Mevcut kodekte daha verimli yeniden kodlama yapabilir veya daha fazla alan için H.265 / AV1 seçebilirsiniz.".to_string(),
        )
    } else {
        (
            "Verimli".to_string(),
            format!(
                "BPP değeri ({bpp:.3}), {} ({:.2} FPS) için hesaplanan {:.3} eşiğinin altında.",
                bpp_params.resolution_tier, fps, bpp_params.final_threshold_bpp
            ),
            "Yeniden sıkıştırma önerilmez; dosya zaten verimli kodlanmış.".to_string(),
        )
    };

    let estimated_savings_bytes = size_bytes.saturating_sub(estimated_new_bytes);
    let estimated_savings_percent = if size_bytes > 0 {
        (estimated_savings_bytes as f64 / size_bytes as f64) * 100.0
    } else {
        0.0
    };

    Ok(MediaAnalysisReport {
        file_path: file_path.to_string(),
        file_name,
        extension,
        kind: MediaKind::Video,
        size_bytes,
        width,
        height,
        codec,
        bpp: Some(bpp),
        bpp_parameters: Some(bpp_params),
        fps: Some(fps),
        duration_secs,
        bitrate_bps: Some(bitrate_bps),
        bitrate_source: Some(bitrate_source),
        bytes_per_pixel: None,
        density_threshold: None,
        has_alpha: None,
        pixel_format: stream.pix_fmt.clone(),
        is_bloated,
        diagnosis_label,
        reason,
        recommendation,
        default_target,
        target_options,
        estimated_new_bytes,
        estimated_savings_bytes,
        estimated_savings_percent,
        metadata,
    })
}

#[allow(clippy::too_many_arguments)]
fn analyze_photo_metrics(
    file_path: &str,
    file_name: String,
    extension: String,
    size_bytes: u64,
    width: u32,
    height: u32,
    codec: String,
    pix_fmt: String,
    has_alpha: bool,
    metadata: MetadataSummary,
) -> Result<MediaAnalysisReport, String> {
    let total_pixels = (width as f64) * (height as f64);
    let density = (size_bytes as f64) / total_pixels;

    // Format bazlı eşik ve öneri metni belirle
    let (threshold, rec_bloated) = match extension.as_str() {
        "png" if !has_alpha => (
            0.45,
            "Şeffaflık içermeyen yüksek yoğunluklu PNG — aynı formatta optimize edebilir veya önerilen WebP/AVIF/HEIC seçeneklerini kullanabilirsiniz.",
        ),
        "png" => (
            0.90,
            "Alpha kanallı büyük PNG — PNG optimizasyonu yapabilir veya alpha destekli WebP/AVIF seçebilirsiniz.",
        ),
        "bmp" | "tiff" | "tif" | "tga" | "ppm" | "pgm" | "pbm" | "pnm" => (
            0.45,
            "Sıkıştırılmamış veya çok büyük fotoğraf formatı — JPG, WebP, HEIC veya AVIF dönüşümü yüksek kazanç sağlar.",
        ),
        "gif" => (
            0.45,
            "Statik GIF görseli — WebP veya AVIF dönüşümü şeffaflığı koruyarak yüksek alan kazancı sağlar.",
        ),
        "jpg" | "jpeg" | "jpe" | "jfif" => (
            0.65,
            "Yüksek Bayt/Piksel yoğunluğu — JPG olarak daha verimli sıkıştırabilir veya önerilen WebP/HEIC/AVIF formatlarını seçebilirsiniz.",
        ),
        // webp, heic, heif, avif, jp2, j2k, jxl, qoi
        _ => (
            0.55,
            "Modern formatta olsa da piksel yoğunluğu yüksek — aynı formatta veya farklı modern formatlarda yeniden sıkıştırabilirsiniz.",
        ),
    };

    let is_bloated = density > threshold;
    let estimate_for_density = |target_density: f64| -> u64 {
        if !is_bloated {
            return size_bytes;
        }
        let ratio = (target_density / density).clamp(0.10, 0.90);
        let new_bytes = ((size_bytes as f64) * ratio).round() as u64;
        new_bytes.min(size_bytes.saturating_sub(1))
    };

    let is_jpg = matches!(extension.as_str(), "jpg" | "jpeg" | "jpe" | "jfif");
    let is_png = extension == "png";
    let is_webp = extension == "webp";
    let is_heic = extension == "heic" || extension == "heif";
    let is_avif = extension == "avif";

    let mut target_options = Vec::new();
    if !has_alpha {
        target_options.push(TargetOption {
            id: "jpg".to_string(),
            label: if is_jpg {
                "JPG (Aynı Format — Verimli)".to_string()
            } else {
                "JPG".to_string()
            },
            is_recommended: false,
            estimated_new_bytes_gpu: estimate_for_density(0.43),
            estimated_new_bytes_cpu: estimate_for_density(0.37),
        });
    }
    if is_png {
        target_options.push(TargetOption {
            id: "png".to_string(),
            label: "PNG (Aynı Format — Kayıpsız Optimize)".to_string(),
            is_recommended: false,
            estimated_new_bytes_gpu: estimate_for_density(if has_alpha { 0.78 } else { 0.70 }),
            estimated_new_bytes_cpu: estimate_for_density(if has_alpha { 0.68 } else { 0.60 }),
        });
    }
    target_options.push(TargetOption {
        id: "webp".to_string(),
        label: if is_webp {
            "WebP (Aynı Format — Verimli)".to_string()
        } else {
            "WebP".to_string()
        },
        is_recommended: is_bloated && !is_avif,
        estimated_new_bytes_gpu: estimate_for_density(if has_alpha { 0.46 } else { 0.31 }),
        estimated_new_bytes_cpu: estimate_for_density(if has_alpha { 0.39 } else { 0.25 }),
    });
    if !has_alpha {
        target_options.push(TargetOption {
            id: "heic".to_string(),
            label: if is_heic {
                "HEIC (Aynı Format — Verimli)".to_string()
            } else {
                "HEIC".to_string()
            },
            is_recommended: false,
            estimated_new_bytes_gpu: estimate_for_density(0.28),
            estimated_new_bytes_cpu: estimate_for_density(0.22),
        });
    }
    target_options.push(TargetOption {
        id: "avif".to_string(),
        label: if is_avif {
            "AVIF (Aynı Format — Verimli)".to_string()
        } else {
            "AVIF (Maksimum Sıkıştırma)".to_string()
        },
        is_recommended: is_bloated,
        estimated_new_bytes_gpu: estimate_for_density(if has_alpha { 0.40 } else { 0.25 }),
        estimated_new_bytes_cpu: estimate_for_density(if has_alpha { 0.33 } else { 0.19 }),
    });

    // Varsayılan hedef: sıkıştırılabilir formatlarda kendi formatını koru, ham BMP/TIFF için WebP
    let default_target = if is_jpg {
        "jpg".to_string()
    } else if is_png {
        "png".to_string()
    } else if is_webp {
        "webp".to_string()
    } else if is_heic {
        "heic".to_string()
    } else if is_avif {
        "avif".to_string()
    } else {
        "webp".to_string()
    };

    let estimated_new_bytes = target_options
        .iter()
        .find(|opt| opt.id == default_target)
        .map(|opt| opt.estimated_new_bytes_gpu)
        .unwrap_or(size_bytes);

    let (diagnosis_label, reason, recommendation) = if is_bloated {
        let alpha_text = if extension == "png" {
            if has_alpha {
                " (Alpha kanalı var)"
            } else {
                " (Alpha kanalı yok)"
            }
        } else {
            ""
        };

        (
            "Verimsiz / Şişkin".to_string(),
            format!(
                "Yoğunluk {density:.3} Bayt/Piksel (eşik: {threshold:.2}){alpha_text}."
            ),
            rec_bloated.to_string(),
        )
    } else {
        (
            "Verimli".to_string(),
            format!("Yoğunluk {density:.3} Bayt/Piksel (eşik: {threshold:.2} altında)."),
            "Yeniden sıkıştırma önerilmez; fotoğraf zaten verimli boyutta.".to_string(),
        )
    };

    let estimated_savings_bytes = size_bytes.saturating_sub(estimated_new_bytes);
    let estimated_savings_percent = if size_bytes > 0 {
        (estimated_savings_bytes as f64 / size_bytes as f64) * 100.0
    } else {
        0.0
    };

    Ok(MediaAnalysisReport {
        file_path: file_path.to_string(),
        file_name,
        extension,
        kind: MediaKind::Photo,
        size_bytes,
        width,
        height,
        codec,
        bpp: None,
        bpp_parameters: None,
        fps: None,
        duration_secs: None,
        bitrate_bps: None,
        bitrate_source: None,
        bytes_per_pixel: Some(density),
        density_threshold: Some(threshold),
        has_alpha: Some(has_alpha),
        pixel_format: Some(pix_fmt),
        is_bloated,
        diagnosis_label,
        reason,
        recommendation,
        default_target,
        target_options,
        estimated_new_bytes,
        estimated_savings_bytes,
        estimated_savings_percent,
        metadata,
    })
}

#[tauri::command]
pub async fn analyze_single_media(
    app: AppHandle,
    file_path: String,
) -> Result<MediaAnalysisReport, String> {
    // Ağır disk/process işlerini ana iş parçacığından ayırıyoruz
    tauri::async_runtime::spawn_blocking(move || {
        let ffprobe_path = resolve_ffprobe_path(&app).ok();
        let magick_path = resolve_magick_path(&app).ok();
        analyze_file(ffprobe_path.as_deref(), magick_path.as_deref(), &file_path)
    })
    .await
    .map_err(|e| format!("Analiz görevi başarısız oldu: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_frame_rate() {
        let ntsc = parse_frame_rate("30000/1001").expect("NTSC FPS ayrıştırılmalı");
        assert!((ntsc - 29.97).abs() < 0.01);
        assert_eq!(parse_frame_rate("60/1"), Some(60.0));
        assert_eq!(parse_frame_rate("0/0"), None);
    }

    #[test]
    fn test_has_alpha_pix_fmt() {
        assert!(has_alpha_pix_fmt("rgba"));
        assert!(has_alpha_pix_fmt("yuva420p"));
        assert!(has_alpha_pix_fmt("pal8"));
        assert!(!has_alpha_pix_fmt("gray"));
        assert!(!has_alpha_pix_fmt("rgb24"));
        assert!(!has_alpha_pix_fmt("yuv420p"));
    }

    #[test]
    fn test_bpp_threshold_includes_fps() {
        let p30 = compute_video_bpp_threshold(1920, 1080, 30.0);
        let p60 = compute_video_bpp_threshold(1920, 1080, 60.0);
        let p24 = compute_video_bpp_threshold(1920, 1080, 24.0);

        // 1080p @ 30 FPS için eşik tam 0.12 olmalı
        assert!((p30.final_threshold_bpp - 0.12).abs() < 1e-6);
        // 60 FPS'te eşik daha düşük, 24 FPS'te biraz daha yüksek olmalı
        assert!(p60.final_threshold_bpp < p30.final_threshold_bpp);
        assert!(p24.final_threshold_bpp > p30.final_threshold_bpp);
    }

    #[test]
    fn test_classify_all_requested_photo_extensions() {
        for ext in [
            "jpg", "jpeg", "jpe", "jfif", "png", "webp", "bmp", "tiff", "tif", "heic", "heif",
            "avif", "jp2", "jxl", "tga", "qoi",
        ] {
            assert_eq!(classify_extension(ext), Some(MediaKind::Photo));
        }
        for ext in [
            "mp4", "mkv", "mov", "MOV", "qt", "gif", "GIF", "avi", "webm", "m4v", "ts", "mts",
            "m2ts", "wmv", "asf", "flv", "f4v", "3gp", "3g2", "mpg", "mpeg", "vob", "ogv", "mxf",
            "mod", "tod",
        ] {
            assert_eq!(classify_extension(ext), Some(MediaKind::Video));
        }
        assert_eq!(classify_extension("txt"), None);
    }

    #[test]
    fn test_parse_hms_duration() {
        let secs = parse_hms_duration("00:01:23.500").expect("HMS süre ayrıştırılmalı");
        assert!((secs - 83.5).abs() < 1e-6);
        assert_eq!(parse_hms_duration("12.5"), Some(12.5));
        assert_eq!(parse_hms_duration("00:00:00"), None);
    }

    #[test]
    fn test_max_cpu_estimate_saves_more_than_fast_gpu_for_bloated_video() {
        let stream = FfprobeStream {
            codec_type: Some("video".to_string()),
            codec_name: Some("h264".to_string()),
            width: Some(1920),
            height: Some(1080),
            pix_fmt: Some("yuv420p".to_string()),
            r_frame_rate: Some("30/1".to_string()),
            avg_frame_rate: Some("30/1".to_string()),
            bit_rate: Some("25000000".to_string()),
            duration: Some("10.0".to_string()),
            nb_frames: None,
            tags: None,
            disposition: None,
        };
        let meta = MetadataSummary {
            created_unix_secs: None,
            modified_unix_secs: None,
            has_exif: false,
            exif_tag_count: 0,
            tags: Vec::new(),
        };
        let report = analyze_video_stream(
            "test.mp4",
            "test.mp4".to_string(),
            "mp4".to_string(),
            31_250_000,
            1920,
            1080,
            "h264".to_string(),
            &stream,
            None,
            meta,
        )
        .unwrap();

        assert!(report.is_bloated);
        for opt in &report.target_options {
            assert!(opt.estimated_new_bytes_cpu < opt.estimated_new_bytes_gpu);
        }
    }
}
