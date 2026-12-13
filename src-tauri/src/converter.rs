use crate::analyzer::{probe_photo_with_magick, probe_video_for_conversion, MediaKind};
use crate::ffmpeg::{
    command_no_window, inspect_ffmpeg_environment, resolve_ffmpeg_path, resolve_ffprobe_path,
    resolve_magick_path, HardwareAccelerator,
};
use crate::metadata::{
    apply_timestamps, capture_timestamps, read_exif_orientation,
    transfer_and_verify_photo_metadata, verify_and_apply_video_metadata,
    MetadataVerificationReport,
};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};

/// Toplu dönüştürme kuyruğunu duraklatmak ve iptal etmek için paylaşılan durum.
pub struct QueueControlState {
    pub paused: Arc<AtomicBool>,
    pub cancelled: Arc<AtomicBool>,
    pub running: Arc<AtomicBool>,
}

impl QueueControlState {
    pub fn new() -> Self {
        Self {
            paused: Arc::new(AtomicBool::new(false)),
            cancelled: Arc::new(AtomicBool::new(false)),
            running: Arc::new(AtomicBool::new(false)),
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QueueItemInput {
    pub file_path: String,
    pub kind: MediaKind,
    pub target: String,
    #[allow(dead_code)]
    pub has_alpha: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversionQueueRequest {
    pub items: Vec<QueueItemInput>,
    /// "fast_gpu" veya "max_cpu"
    pub profile: String,
    /// Kullanıcının seçtiği GPU üreticisi ("auto" veya ör. "NVIDIA NVENC", "Apple VideoToolbox", "Intel Quick Sync (QSV)", "AMD AMF")
    pub preferred_gpu_vendor: Option<String>,
    /// "keep_originals", "backup_folder" (_yedek) veya "trash" (Çöp Kutusu)
    pub backup_mode: String,
    /// "preserve_structure" (output/<alt_klasör>) veya "flatten" (tümü doğrudan output/)
    pub output_mode: String,
    /// Dönüştürülmeyen (atlanan, hata alan, seçilmeyen) dosyaların orijinalleri de output klasörüne kopyalansın mı?
    pub copy_skipped_to_output: bool,
    /// Tarama sonucunda seçilmemiş (ör. zaten verimli olan) dosya yolları — output bütünlüğü için kopyalanabilir.
    #[serde(default)]
    pub unselected_paths: Vec<String>,
    /// `output` ve `_yedek` klasörlerinin oluşturulacağı kök tarama dizini (opsiyonel).
    pub root_folder: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ConversionItemStatus {
    Converted,
    SkippedNotSmaller,
    Failed,
    Cancelled,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversionItemResult {
    pub file_path: String,
    pub file_name: String,
    pub status: ConversionItemStatus,
    pub output_path: Option<String>,
    pub backup_path: Option<String>,
    pub original_bytes: u64,
    pub new_bytes: u64,
    pub saved_bytes: u64,
    pub encoder_used: String,
    pub metadata_report: Option<MetadataVerificationReport>,
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QueueProgressEvent {
    pub index: usize,
    pub total: usize,
    pub current_file: String,
    pub paused: bool,
    pub converted_count: usize,
    pub skipped_count: usize,
    pub failed_count: usize,
    pub total_saved_bytes: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversionQueueSummary {
    pub cancelled: bool,
    pub total: usize,
    pub converted_count: usize,
    pub skipped_not_smaller_count: usize,
    pub failed_count: usize,
    pub cancelled_count: usize,
    pub total_original_bytes: u64,
    pub total_new_bytes: u64,
    pub total_saved_bytes: u64,
    pub metadata_verified_count: usize,
    pub metadata_warning_count: usize,
    pub copied_unselected_count: usize,
    pub total_files_in_output: usize,
    pub results: Vec<ConversionItemResult>,
}

/// Hedef video kodeği, profil ve seçilen GPU üreticisine göre FFmpeg kodlayıcı ve argümanlarını seçer.
fn select_video_encoder_args(
    target_codec: &str,
    profile: &str,
    preferred_gpu_vendor: Option<&str>,
    accelerators: &[HardwareAccelerator],
) -> (String, Vec<String>) {
    let want_gpu = profile == "fast_gpu";

    if want_gpu {
        let filtered_accels: Vec<&HardwareAccelerator> = match preferred_gpu_vendor {
            Some(vendor) if !vendor.is_empty() && vendor != "auto" => accelerators
                .iter()
                .filter(|a| a.vendor.eq_ignore_ascii_case(vendor))
                .collect(),
            _ => accelerators.iter().collect(),
        };

        let gpu_match = match target_codec {
            "h264" => ["h264_nvenc", "h264_videotoolbox", "h264_qsv", "h264_amf"]
                .iter()
                .find(|enc| filtered_accels.iter().any(|a| a.encoder == **enc))
                .copied(),
            "av1" => ["av1_nvenc", "av1_qsv", "av1_amf"]
                .iter()
                .find(|enc| filtered_accels.iter().any(|a| a.encoder == **enc))
                .copied(),
            _ => ["hevc_nvenc", "hevc_videotoolbox", "hevc_qsv", "hevc_amf"]
                .iter()
                .find(|enc| filtered_accels.iter().any(|a| a.encoder == **enc))
                .copied(),
        };

        if let Some(enc) = gpu_match {
            let args = match enc {
                "h264_nvenc" => vec![
                    "-c:v".into(),
                    enc.into(),
                    "-preset".into(),
                    "p5".into(),
                    "-cq".into(),
                    "24".into(),
                ],
                "hevc_nvenc" => vec![
                    "-c:v".into(),
                    enc.into(),
                    "-preset".into(),
                    "p5".into(),
                    "-cq".into(),
                    "26".into(),
                    "-tag:v".into(),
                    "hvc1".into(),
                ],
                "av1_nvenc" => vec![
                    "-c:v".into(),
                    enc.into(),
                    "-preset".into(),
                    "p5".into(),
                    "-cq".into(),
                    "28".into(),
                ],
                // Apple Silicon / macOS donanım kodlayıcısı (-q:v 1..100 ölçeğinde yüksek değer = daha yüksek kalite)
                "h264_videotoolbox" => vec![
                    "-c:v".into(),
                    enc.into(),
                    "-q:v".into(),
                    "65".into(),
                ],
                "hevc_videotoolbox" => vec![
                    "-c:v".into(),
                    enc.into(),
                    "-q:v".into(),
                    "62".into(),
                    "-tag:v".into(),
                    "hvc1".into(),
                ],
                "h264_qsv" | "hevc_qsv" | "av1_qsv" => vec![
                    "-c:v".into(),
                    enc.into(),
                    "-preset".into(),
                    "medium".into(),
                    "-global_quality".into(),
                    "25".into(),
                ],
                // AMF (AMD)
                _ => vec![
                    "-c:v".into(),
                    enc.into(),
                    "-quality".into(),
                    "quality".into(),
                    "-rc".into(),
                    "cqp".into(),
                    "-qp_i".into(),
                    "25".into(),
                    "-qp_p".into(),
                    "25".into(),
                ],
            };
            return (format!("{enc} (GPU)"), args);
        }
    }

    // CPU modu veya seçili kodek için GPU yedeği
    let cpu_label_suffix = if want_gpu { " (CPU Yedeği)" } else { " (CPU)" };
    match target_codec {
        "h264" => (
            format!("libx264{cpu_label_suffix}"),
            vec![
                "-c:v".into(),
                "libx264".into(),
                "-preset".into(),
                if want_gpu { "medium" } else { "slow" }.into(),
                "-crf".into(),
                "22".into(),
            ],
        ),
        "av1" => (
            format!("libsvtav1{cpu_label_suffix}"),
            vec![
                "-c:v".into(),
                "libsvtav1".into(),
                "-preset".into(),
                if want_gpu { "7" } else { "5" }.into(),
                "-crf".into(),
                "30".into(),
            ],
        ),
        _ => (
            format!("libx265{cpu_label_suffix}"),
            vec![
                "-c:v".into(),
                "libx265".into(),
                "-preset".into(),
                if want_gpu { "medium" } else { "slow" }.into(),
                "-crf".into(),
                "25".into(),
                "-tag:v".into(),
                "hvc1".into(),
            ],
        ),
    }
}

/// Hedef fotoğraf formatı için ImageMagick (`magick`) çıktı uzantısı ve argümanlarını üretir.
fn select_photo_magick_args(
    target_format: &str,
    profile: &str,
    can_encode_heic: bool,
) -> Result<(String, &'static str, Vec<String>), String> {
    let max_cpu = profile == "max_cpu";
    match target_format {
        "jpg" | "jpeg" => Ok((
            "ImageMagick (JPEG)".to_string(),
            "jpg",
            vec![
                "-quality".into(),
                if max_cpu { "82" } else { "86" }.into(),
                "-sampling-factor".into(),
                "4:2:0".into(),
                "-interlace".into(),
                "Plane".into(),
            ],
        )),
        "png" => Ok((
            "ImageMagick (PNG)".to_string(),
            "png",
            vec!["-define".into(), "png:compression-level=9".into()],
        )),
        "webp" => Ok((
            "ImageMagick (WebP)".to_string(),
            "webp",
            vec![
                "-quality".into(),
                if max_cpu { "78" } else { "82" }.into(),
                "-define".into(),
                if max_cpu {
                    "webp:method=6"
                } else {
                    "webp:method=4"
                }
                .into(),
            ],
        )),
        "avif" => Ok((
            "ImageMagick (AVIF)".to_string(),
            "avif",
            vec![
                "-quality".into(),
                if max_cpu { "62" } else { "68" }.into(),
                "-define".into(),
                if max_cpu {
                    "heic:speed=4"
                } else {
                    "heic:speed=6"
                }
                .into(),
            ],
        )),
        "heic" | "heif" => {
            if can_encode_heic {
                Ok((
                    "ImageMagick (HEIC)".to_string(),
                    "heic",
                    vec![
                        "-quality".into(),
                        if max_cpu { "72" } else { "78" }.into(),
                    ],
                ))
            } else {
                Err(
                    "Sisteminizdeki ImageMagick sürümü HEIC çıktı yazmayı (r--) desteklemiyor. Lütfen WebP, AVIF veya JPG seçin."
                        .to_string(),
                )
            }
        }
        other => Err(format!("Bilinmeyen hedef fotoğraf formatı: {other}")),
    }
}

/// Çıktı klasörünü belirler (`<kök>/output` veya `<kök>/output/<alt_klasör>`) ve gerekirse oluşturur.
fn resolve_output_dir(
    src: &Path,
    output_mode: &str,
    root_folder: Option<&str>,
) -> Result<PathBuf, String> {
    let base_output_dir = match root_folder {
        Some(root) if src.starts_with(root) => Path::new(root).join("output"),
        _ => src
            .parent()
            .ok_or_else(|| "Kaynak dosyanın üst klasörü bulunamadı.".to_string())?
            .join("output"),
    };

    let target_dir = if output_mode == "flatten" {
        base_output_dir
    } else {
        match root_folder {
            Some(root) if src.starts_with(root) => {
                let rel_parent = src
                    .parent()
                    .and_then(|p| p.strip_prefix(root).ok())
                    .unwrap_or_else(|| Path::new(""));
                base_output_dir.join(rel_parent)
            }
            _ => base_output_dir,
        }
    };

    if !target_dir.exists() {
        fs::create_dir_all(&target_dir)
            .map_err(|e| format!("output klasörü oluşturulamadı ({}): {e}", target_dir.display()))?;
    }

    Ok(target_dir)
}

/// Hedef `output` klasörü içinde çakışmayan geçici dosya yolu üretir.
fn build_temp_output_path(
    target_dir: &Path,
    src: &Path,
    out_ext: &str,
    item_idx: usize,
) -> PathBuf {
    let stem = src
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("bytediet");
    let pid = std::process::id();
    target_dir.join(format!(".{stem}.bytediet_tmp_{pid}_{item_idx}.{out_ext}"))
}

/// Hedef klasör içinde çakışmayan nihai çıktı dosya yolunu hesaplar (ör. tek klasöre toplamada aynı adlar için `_1`, `_2`).
fn resolve_unique_output_path(
    target_dir: &Path,
    src: &Path,
    out_ext: &str,
) -> Result<PathBuf, String> {
    let stem = src
        .file_stem()
        .and_then(|s| s.to_str())
        .ok_or_else(|| "Dosya adı okunamadı.".to_string())?;

    let desired = if out_ext.is_empty() {
        target_dir.join(stem)
    } else {
        target_dir.join(format!("{stem}.{out_ext}"))
    };
    if !desired.exists() {
        return Ok(desired);
    }

    for counter in 1..=9999 {
        let candidate = if out_ext.is_empty() {
            target_dir.join(format!("{stem}_{counter}"))
        } else {
            target_dir.join(format!("{stem}_{counter}.{out_ext}"))
        };
        if !candidate.exists() {
            return Ok(candidate);
        }
    }

    Err("Uygun bir çıktı dosya adı üretilemedi.".to_string())
}

/// Orijinal dosyayı tercihe göre yerinde bırakır, `_yedek` klasörüne veya Sistem Çöp Kutusu'na taşır.
fn backup_original_file(
    src: &Path,
    backup_mode: &str,
    root_folder: Option<&str>,
) -> Result<Option<String>, String> {
    if backup_mode == "keep_originals" {
        return Ok(Some("Orijinal yerinde korundu".to_string()));
    }
    if backup_mode == "trash" {
        trash::delete(src)
            .map_err(|e| format!("Dosya Çöp Kutusu'na taşınamadı: {e}"))?;
        return Ok(Some("Sistem Çöp Kutusu".to_string()));
    }

    // `_yedek` klasör yapısı: tarama kökü biliniyorsa göreli klasör hiyerarşisini koru
    let base_backup_dir = match root_folder {
        Some(root) if src.starts_with(root) => Path::new(root).join("_yedek"),
        _ => src
            .parent()
            .ok_or_else(|| "Üst klasör bulunamadı.".to_string())?
            .join("_yedek"),
    };

    let target_dir = match root_folder {
        Some(root) if src.starts_with(root) => {
            let rel_parent = src
                .parent()
                .and_then(|p| p.strip_prefix(root).ok())
                .unwrap_or_else(|| Path::new(""));
            base_backup_dir.join(rel_parent)
        }
        _ => base_backup_dir,
    };

    if !target_dir.exists() {
        fs::create_dir_all(&target_dir)
            .map_err(|e| format!("_yedek klasörü oluşturulamadı: {e}"))?;
    }

    let file_name = src
        .file_name()
        .ok_or_else(|| "Dosya adı okunamadı.".to_string())?;
    let mut backup_dest = target_dir.join(file_name);

    if backup_dest.exists() {
        let stem = src.file_stem().and_then(|s| s.to_str()).unwrap_or("dosya");
        let ext = src.extension().and_then(|s| s.to_str()).unwrap_or("");
        for i in 1..=999 {
            let candidate = if ext.is_empty() {
                target_dir.join(format!("{stem}_{i}"))
            } else {
                target_dir.join(format!("{stem}_{i}.{ext}"))
            };
            if !candidate.exists() {
                backup_dest = candidate;
                break;
            }
        }
    }

    fs::rename(src, &backup_dest).or_else(|_| {
        // Farklı disk/birim durumunda kopyala + doğrula + sil
        fs::copy(src, &backup_dest)?;
        fs::remove_file(src)
    }).map_err(|e| format!("Orijinal dosya _yedek klasörüne taşınamadı: {e}"))?;

    Ok(Some(backup_dest.to_string_lossy().to_string()))
}

/// Dönüştürülemeyen (atlanan, hata alan veya seçilmemiş) bir dosyanın orijinalini
/// zaman damgalarıyla birlikte `output` klasörüne kopyalar.
fn copy_original_to_output(
    src_path: &Path,
    timestamps: &crate::metadata::FileTimestamps,
    output_mode: &str,
    root_folder: Option<&str>,
) -> Result<String, String> {
    let target_dir = resolve_output_dir(src_path, output_mode, root_folder)?;
    let orig_ext = src_path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("");
    let dest = resolve_unique_output_path(&target_dir, src_path, orig_ext)?;
    fs::copy(src_path, &dest)
        .map_err(|e| format!("Orijinal dosya output klasörüne kopyalanamadı: {e}"))?;
    let _ = apply_timestamps(&dest, timestamps);
    Ok(dest.to_string_lossy().to_string())
}

/// Tek bir medya öğesini tüm veri güvenliği kurallarıyla (geçici dosya -> çözünürlük/metadata -> boyut kontrolü -> output/yedekleme) işler.
#[allow(clippy::too_many_arguments)]
fn process_single_item(
    ffmpeg_path: Option<&str>,
    ffprobe_path: Option<&str>,
    magick_path: Option<&str>,
    can_encode_heic: bool,
    accelerators: &[HardwareAccelerator],
    item: &QueueItemInput,
    item_idx: usize,
    profile: &str,
    preferred_gpu_vendor: Option<&str>,
    backup_mode: &str,
    output_mode: &str,
    copy_skipped_to_output: bool,
    root_folder: Option<&str>,
) -> ConversionItemResult {
    let src_path = Path::new(&item.file_path);
    let file_name = src_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or(&item.file_path)
        .to_string();

    let original_bytes = match fs::metadata(src_path) {
        Ok(m) => m.len(),
        Err(e) => {
            return ConversionItemResult {
                file_path: item.file_path.clone(),
                file_name,
                status: ConversionItemStatus::Failed,
                output_path: None,
                backup_path: None,
                original_bytes: 0,
                new_bytes: 0,
                saved_bytes: 0,
                encoder_used: "-".to_string(),
                metadata_report: None,
                message: format!("Orijinal dosya okunamadı: {e}"),
            };
        }
    };

    let timestamps = match capture_timestamps(src_path) {
        Ok(ts) => ts,
        Err(e) => {
            return ConversionItemResult {
                file_path: item.file_path.clone(),
                file_name,
                status: ConversionItemStatus::Failed,
                output_path: None,
                backup_path: None,
                original_bytes,
                new_bytes: original_bytes,
                saved_bytes: 0,
                encoder_used: "-".to_string(),
                metadata_report: None,
                message: e,
            };
        }
    };

    // Yardımcı: başarısızlıkta orijinal dosyayı (istendiyse) output'a kopyalayıp temiz sonuç döner
    let make_failed = |encoder_used: String, err_msg: String| -> ConversionItemResult {
        let preserved = if copy_skipped_to_output {
            copy_original_to_output(src_path, &timestamps, output_mode, root_folder).ok()
        } else {
            None
        };
        let suffix = if preserved.is_some() {
            " — Orijinal dosya output klasörüne kopyalandı."
        } else {
            ""
        };
        ConversionItemResult {
            file_path: item.file_path.clone(),
            file_name: file_name.clone(),
            status: ConversionItemStatus::Failed,
            output_path: preserved,
            backup_path: Some("Orijinale dokunulmadı".to_string()),
            original_bytes,
            new_bytes: original_bytes,
            saved_bytes: 0,
            encoder_used,
            metadata_report: None,
            message: format!("{err_msg}{suffix}"),
        }
    };

    // Kodlayıcı, çalıştırılacak program (videoda FFmpeg, fotoğrafta ImageMagick) ve argümanları belirle
    let mut expected_photo_dims: Option<(u32, u32, u32, u32)> = None;
    let (tool_bin, encoder_used, out_ext, tool_args): (&str, String, &'static str, Vec<String>) =
        match item.kind {
            MediaKind::Video => {
                let Some(ff) = ffmpeg_path else {
                    return make_failed(
                        "-".to_string(),
                        "Video dönüştürme için FFmpeg bulunamadı.".to_string(),
                    );
                };
                let src_ext = src_path
                    .extension()
                    .and_then(|e| e.to_str())
                    .map(|s| s.to_ascii_lowercase())
                    .unwrap_or_default();
                let out_ext = if src_ext == "mkv" { "mkv" } else { "mp4" };
                let (enc_name, enc_args) = select_video_encoder_args(
                    &item.target,
                    profile,
                    preferred_gpu_vendor,
                    accelerators,
                );

                // MOV/GIF/AVI/WMV gibi kapsayıcılarda ses, altyazı, piksel formatı ve tek-sayı çözünürlük uyumluluğunu kontrol et
                let probe_info = ffprobe_path
                    .and_then(|fp| probe_video_for_conversion(fp, src_path));

                let mut args: Vec<String> = vec!["-y".into(), "-i".into(), item.file_path.clone()];

                // Tek sayı genişlik/yükseklik (ör. GIF) H.264/HEVC/AV1 kodlayıcılarında hata vermemesi için çift sayıya hizala
                if let Some(ref info) = probe_info {
                    if info.width % 2 != 0 || info.height % 2 != 0 {
                        args.extend([
                            "-vf".into(),
                            "scale=trunc(iw/2)*2:trunc(ih/2)*2".into(),
                        ]);
                    }
                    // pal8 (GIF), rgb24, bgra, yuv422p vb. formatları evrensel yuv420p'ye çevir
                    let needs_yuv420p = match info.pix_fmt.as_deref() {
                        Some(pf) => !matches!(pf, "yuv420p" | "yuvj420p" | "yuv420p10le" | "p010le"),
                        None => src_ext == "gif",
                    };
                    if needs_yuv420p || src_ext == "gif" {
                        args.extend(["-pix_fmt".into(), "yuv420p".into()]);
                    }
                } else if src_ext == "gif" {
                    args.extend([
                        "-vf".into(),
                        "scale=trunc(iw/2)*2:trunc(ih/2)*2".into(),
                        "-pix_fmt".into(),
                        "yuv420p".into(),
                    ]);
                }

                args.extend(enc_args);
                args.extend(["-map".into(), "0:v:0".into(), "-map".into(), "0:a?".into()]);

                // Ses akışı: MP4 konteyneriyle uyumluysa kopyala, değilse (ör. MOV PCM, WMV, Vorbis) AAC'ye çevir
                let audio_mp4_safe = probe_info.as_ref().map_or(true, |info| {
                    info.audio_codecs.iter().all(|c| {
                        matches!(
                            c.as_str(),
                            "aac" | "mp3" | "ac3" | "eac3" | "alac" | "opus" | "flac"
                        )
                    })
                });
                if out_ext == "mkv" || audio_mp4_safe {
                    args.extend(["-c:a".into(), "copy".into()]);
                } else {
                    args.extend(["-c:a".into(), "aac".into(), "-b:a".into(), "192k".into()]);
                }

                // Altyazı akışı: MKV'de kopyala; MP4'te yalnızca uyumlu metin altyazılarını aktar
                if out_ext == "mkv" {
                    args.extend(["-map".into(), "0:s?".into(), "-c:s".into(), "copy".into()]);
                } else if let Some(ref info) = probe_info {
                    if !info.subtitle_codecs.is_empty() {
                        let all_mov_text = info
                            .subtitle_codecs
                            .iter()
                            .all(|c| c == "mov_text" || c == "tx3g");
                        let all_text = info.subtitle_codecs.iter().all(|c| {
                            matches!(
                                c.as_str(),
                                "mov_text" | "tx3g" | "subrip" | "srt" | "ass" | "ssa" | "webvtt"
                            )
                        });
                        if all_mov_text {
                            args.extend(["-map".into(), "0:s?".into(), "-c:s".into(), "copy".into()]);
                        } else if all_text {
                            args.extend([
                                "-map".into(),
                                "0:s?".into(),
                                "-c:s".into(),
                                "mov_text".into(),
                            ]);
                        }
                    }
                }

                args.extend(["-map_metadata".into(), "0".into()]);
                if out_ext == "mp4" {
                    args.extend(["-movflags".into(), "use_metadata_tags".into()]);
                }
                (ff, enc_name, out_ext, args)
            }
            MediaKind::Photo => {
                let Some(magick) = magick_path else {
                    return make_failed(
                        "-".to_string(),
                        "Fotoğraf dönüştürme için ImageMagick (magick.exe) bulunamadı.".to_string(),
                    );
                };

                // Çözünürlük güvenlik kilidi için kaynak boyutlarını ve yönlendirmeyi önceden oku
                if let Ok((src_w, src_h, _, _, _)) = probe_photo_with_magick(magick, src_path) {
                    let orient = read_exif_orientation(src_path);
                    let (exp_w, exp_h) = if matches!(orient, 5 | 6 | 7 | 8) {
                        (src_h, src_w)
                    } else {
                        (src_w, src_h)
                    };
                    expected_photo_dims = Some((src_w, src_h, exp_w, exp_h));
                }

                match select_photo_magick_args(&item.target, profile, can_encode_heic) {
                    Ok((enc_name, out_ext, enc_args)) => {
                        let input_frame = format!("{}[0]", item.file_path);
                        let mut args: Vec<String> = vec![input_frame, "-auto-orient".into()];
                        args.extend(enc_args);
                        (magick, enc_name, out_ext, args)
                    }
                    Err(err) => {
                        return make_failed("-".to_string(), err);
                    }
                }
            }
        };

    let target_dir = match resolve_output_dir(src_path, output_mode, root_folder) {
        Ok(d) => d,
        Err(e) => return make_failed(encoder_used, e),
    };

    let tmp_path = build_temp_output_path(&target_dir, src_path, out_ext, item_idx);

    // Seçili motoru (Video -> FFmpeg, Fotoğraf -> ImageMagick) çalıştır
    let mut cmd = command_no_window(tool_bin);
    cmd.args(&tool_args).arg(&tmp_path);
    let output = cmd.output();

    match output {
        Ok(out) if out.status.success() => {}
        Ok(out) => {
            let _ = fs::remove_file(&tmp_path);
            let stderr = String::from_utf8_lossy(&out.stderr);
            let tail = stderr
                .lines()
                .rev()
                .take(4)
                .collect::<Vec<_>>()
                .into_iter()
                .rev()
                .collect::<Vec<_>>()
                .join(" | ");
            return make_failed(encoder_used, format!("Dönüştürme hatası: {tail}"));
        }
        Err(e) => {
            let _ = fs::remove_file(&tmp_path);
            return make_failed(encoder_used, format!("Dönüştürücü başlatılamadı: {e}"));
        }
    }

    // FOTOĞRAF ÇÖZÜNÜRLÜK GÜVENLİK KİLİDİ: Çıktı boyutunun kırpılmadığını veya karo olmadığını doğrula
    if item.kind == MediaKind::Photo {
        if let (Some(magick), Some((src_w, src_h, exp_w, exp_h))) =
            (magick_path, expected_photo_dims)
        {
            match probe_photo_with_magick(magick, &tmp_path) {
                Ok((out_w, out_h, _, _, _)) => {
                    let matches_expected = (out_w == exp_w && out_h == exp_h)
                        || (out_w == src_w && out_h == src_h);
                    if !matches_expected {
                        let _ = fs::remove_file(&tmp_path);
                        return make_failed(
                            encoder_used,
                            format!(
                                "Çözünürlük güvenlik kilidi: Çıktı ({out_w}×{out_h}) kaynak boyutla ({exp_w}×{exp_h}) eşleşmediği için reddedildi"
                            ),
                        );
                    }
                }
                Err(e) => {
                    let _ = fs::remove_file(&tmp_path);
                    return make_failed(
                        encoder_used,
                        format!("Çıktı fotoğraf doğrulanamadı: {e}"),
                    );
                }
            }
        }
    }

    // EXIF ve dosya zaman damgalarını geçici çıktıya aktar + doğrula
    let metadata_report = match item.kind {
        MediaKind::Photo => transfer_and_verify_photo_metadata(src_path, &tmp_path, &timestamps),
        MediaKind::Video => {
            let probe_bin = ffprobe_path.unwrap_or("ffprobe");
            verify_and_apply_video_metadata(probe_bin, src_path, &tmp_path, &timestamps)
        }
    };

    let metadata_report = match metadata_report {
        Ok(rep) => rep,
        Err(e) => {
            let _ = fs::remove_file(&tmp_path);
            return make_failed(
                encoder_used,
                format!("Metadata/EXIF aktarımı başarısız oldu: {e}"),
            );
        }
    };

    // DEĞİŞTİRİLEMEZ KURAL 1: Boyut Kontrolü Zorunluluğu
    let new_bytes = fs::metadata(&tmp_path).map(|m| m.len()).unwrap_or(0);
    if new_bytes == 0 || new_bytes >= original_bytes {
        let _ = fs::remove_file(&tmp_path);

        // Kullanıcı "Atlanan dosyaları da koru" seçeneğini açtıysa orijinali bozmadan output'a kopyala
        let (copied_out, msg) = if copy_skipped_to_output {
            let orig_ext = src_path
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("");
            match resolve_unique_output_path(&target_dir, src_path, orig_ext)
                .and_then(|dest| {
                    fs::copy(src_path, &dest)
                        .map_err(|e| format!("Atlanan dosya kopyalanamadı: {e}"))?;
                    let _ = apply_timestamps(&dest, &timestamps);
                    Ok(dest)
                }) {
                Ok(dest) => (
                    Some(dest.to_string_lossy().to_string()),
                    format!(
                        "Yeni dosya ({new_bytes} B) küçülmedi; orijinal dosya değiştirilmeden output klasörüne kopyalandı."
                    ),
                ),
                Err(copy_err) => (
                    None,
                    format!(
                        "Yeni dosya ({new_bytes} B) küçülmedi, orijinale dokunulmadı. (Kopyalama uyarısı: {copy_err})"
                    ),
                ),
            }
        } else {
            (
                None,
                format!(
                    "Yeni dosya ({new_bytes} B) orijinalden ({original_bytes} B) küçük değil; yeni dosya silindi, orijinale dokunulmadı."
                ),
            )
        };

        return ConversionItemResult {
            file_path: item.file_path.clone(),
            file_name,
            status: ConversionItemStatus::SkippedNotSmaller,
            output_path: copied_out,
            backup_path: Some("Orijinale dokunulmadı".to_string()),
            original_bytes,
            new_bytes,
            saved_bytes: 0,
            encoder_used,
            metadata_report: Some(metadata_report),
            message: msg,
        };
    }

    // Nihai çıktı yolunu `output` klasörü içinde belirle
    let final_output = match resolve_unique_output_path(&target_dir, src_path, out_ext) {
        Ok(p) => p,
        Err(e) => {
            let _ = fs::remove_file(&tmp_path);
            return ConversionItemResult {
                file_path: item.file_path.clone(),
                file_name,
                status: ConversionItemStatus::Failed,
                output_path: None,
                backup_path: None,
                original_bytes,
                new_bytes,
                saved_bytes: 0,
                encoder_used,
                metadata_report: Some(metadata_report),
                message: e,
            };
        }
    };

    // Geçici dosyayı nihai `output` yoluna taşı ve zaman damgasını güvenceye al
    if let Err(e) = fs::rename(&tmp_path, &final_output) {
        let _ = fs::remove_file(&tmp_path);
        return ConversionItemResult {
            file_path: item.file_path.clone(),
            file_name,
            status: ConversionItemStatus::Failed,
            output_path: None,
            backup_path: None,
            original_bytes,
            new_bytes,
            saved_bytes: 0,
            encoder_used,
            metadata_report: Some(metadata_report),
            message: format!("Çıktı dosyası output klasörüne taşınamadı: {e}"),
        };
    }

    let _ = apply_timestamps(&final_output, &timestamps);

    // Çıktı güvenle yazıldıktan sonra orijinal dosyayı seçilen yedek moduna göre işle
    let backup_path = match backup_original_file(src_path, backup_mode, root_folder) {
        Ok(b) => b,
        Err(e) => Some(format!("Yedekleme uyarısı (çıktı oluşturuldu): {e}")),
    };

    let saved_bytes = original_bytes.saturating_sub(new_bytes);

    ConversionItemResult {
        file_path: item.file_path.clone(),
        file_name,
        status: ConversionItemStatus::Converted,
        output_path: Some(final_output.to_string_lossy().to_string()),
        backup_path,
        original_bytes,
        new_bytes,
        saved_bytes,
        encoder_used,
        metadata_report: Some(metadata_report),
        message: "Başarıyla dönüştürüldü ve metaveriler doğrulandı.".to_string(),
    }
}

#[tauri::command]
pub async fn start_conversion_queue(
    app: AppHandle,
    queue_state: State<'_, QueueControlState>,
    request: ConversionQueueRequest,
) -> Result<ConversionQueueSummary, String> {
    if queue_state.running.swap(true, Ordering::SeqCst) {
        return Err("Zaten devam eden bir dönüştürme kuyruğu var.".to_string());
    }

    queue_state.paused.store(false, Ordering::SeqCst);
    queue_state.cancelled.store(false, Ordering::SeqCst);

    let paused_flag = Arc::clone(&queue_state.paused);
    let cancelled_flag = Arc::clone(&queue_state.cancelled);
    let running_flag = Arc::clone(&queue_state.running);

    let task_res = tauri::async_runtime::spawn_blocking(move || {
        // Kuyruk hangi yoldan çıkarsa çıksın running_flag'i sıfırlamak için RAII koruyucu
        struct RunningGuard(Arc<AtomicBool>);
        impl Drop for RunningGuard {
            fn drop(&mut self) {
                self.0.store(false, Ordering::SeqCst);
            }
        }
        let _guard = RunningGuard(running_flag);

        let ffmpeg_path = resolve_ffmpeg_path(&app).ok();
        let ffprobe_path = resolve_ffprobe_path(&app).ok();
        let magick_path = resolve_magick_path(&app).ok();
        let env_report = inspect_ffmpeg_environment(&app);
        let accelerators = env_report.hardware_accelerators;
        let can_encode_heic = env_report.heic_support.can_encode;

        let total = request.items.len();
        let mut results = Vec::with_capacity(total);
        let mut converted_count = 0usize;
        let mut skipped_not_smaller_count = 0usize;
        let mut failed_count = 0usize;
        let mut cancelled_count = 0usize;
        let mut total_original_bytes = 0u64;
        let mut total_new_bytes = 0u64;
        let mut total_saved_bytes = 0u64;
        let mut metadata_verified_count = 0usize;
        let mut metadata_warning_count = 0usize;

        for (idx, item) in request.items.iter().enumerate() {
            // Duraklatma kontrolü
            while paused_flag.load(Ordering::SeqCst) {
                if cancelled_flag.load(Ordering::SeqCst) {
                    break;
                }
                let _ = app.emit(
                    "queue-progress",
                    QueueProgressEvent {
                        index: idx,
                        total,
                        current_file: "Kuyruk duraklatıldı...".to_string(),
                        paused: true,
                        converted_count,
                        skipped_count: skipped_not_smaller_count,
                        failed_count,
                        total_saved_bytes,
                    },
                );
                thread::sleep(Duration::from_millis(200));
            }

            if cancelled_flag.load(Ordering::SeqCst) {
                // Kalan öğeleri iptal edildi olarak işaretle
                for rem in &request.items[idx..] {
                    let fname = Path::new(&rem.file_path)
                        .file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or(&rem.file_path)
                        .to_string();
                    cancelled_count += 1;
                    results.push(ConversionItemResult {
                        file_path: rem.file_path.clone(),
                        file_name: fname,
                        status: ConversionItemStatus::Cancelled,
                        output_path: None,
                        backup_path: None,
                        original_bytes: 0,
                        new_bytes: 0,
                        saved_bytes: 0,
                        encoder_used: "-".to_string(),
                        metadata_report: None,
                        message: "Kullanıcı tarafından iptal edildi.".to_string(),
                    });
                }
                break;
            }

            let current_name = Path::new(&item.file_path)
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or(&item.file_path)
                .to_string();

            let _ = app.emit(
                "queue-progress",
                QueueProgressEvent {
                    index: idx + 1,
                    total,
                    current_file: current_name,
                    paused: false,
                    converted_count,
                    skipped_count: skipped_not_smaller_count,
                    failed_count,
                    total_saved_bytes,
                },
            );

            let res = process_single_item(
                ffmpeg_path.as_deref(),
                ffprobe_path.as_deref(),
                magick_path.as_deref(),
                can_encode_heic,
                &accelerators,
                item,
                idx,
                &request.profile,
                request.preferred_gpu_vendor.as_deref(),
                &request.backup_mode,
                &request.output_mode,
                request.copy_skipped_to_output,
                request.root_folder.as_deref(),
            );

            match res.status {
                ConversionItemStatus::Converted => {
                    converted_count += 1;
                    total_original_bytes += res.original_bytes;
                    total_new_bytes += res.new_bytes;
                    total_saved_bytes += res.saved_bytes;
                    if let Some(ref mr) = res.metadata_report {
                        if mr.timestamps_preserved && mr.exif_preserved {
                            metadata_verified_count += 1;
                        } else {
                            metadata_warning_count += 1;
                        }
                    }
                }
                ConversionItemStatus::SkippedNotSmaller => {
                    skipped_not_smaller_count += 1;
                    total_original_bytes += res.original_bytes;
                    total_new_bytes += res.original_bytes;
                }
                ConversionItemStatus::Failed => {
                    failed_count += 1;
                    total_original_bytes += res.original_bytes;
                    total_new_bytes += res.original_bytes;
                }
                ConversionItemStatus::Cancelled => {
                    cancelled_count += 1;
                }
            }

            let _ = app.emit("queue-item-finished", &res);
            results.push(res);
        }

        // Seçilmemiş (ör. zaten verimli olan) dosyaları da `output` bütünlüğü için kopyala
        let mut copied_unselected_count = 0usize;
        if request.copy_skipped_to_output && !cancelled_flag.load(Ordering::SeqCst) {
            for raw_path in &request.unselected_paths {
                if cancelled_flag.load(Ordering::SeqCst) {
                    break;
                }
                let p = Path::new(raw_path);
                if !p.is_file() {
                    continue;
                }
                if let Ok(ts) = capture_timestamps(p) {
                    if copy_original_to_output(
                        p,
                        &ts,
                        &request.output_mode,
                        request.root_folder.as_deref(),
                    )
                    .is_ok()
                    {
                        copied_unselected_count += 1;
                    }
                }
            }
        }

        let files_written_from_queue = results.iter().filter(|r| r.output_path.is_some()).count();
        let total_files_in_output = files_written_from_queue + copied_unselected_count;

        Ok(ConversionQueueSummary {
            cancelled: cancelled_flag.load(Ordering::SeqCst),
            total,
            converted_count,
            skipped_not_smaller_count,
            failed_count,
            cancelled_count,
            total_original_bytes,
            total_new_bytes,
            total_saved_bytes,
            metadata_verified_count,
            metadata_warning_count,
            copied_unselected_count,
            total_files_in_output,
            results,
        })
    })
    .await
    .map_err(|e| format!("Dönüştürme kuyruğu görevi başarısız oldu: {e}"))?;

    task_res
}

#[tauri::command]
pub fn pause_conversion_queue(queue_state: State<'_, QueueControlState>) {
    queue_state.paused.store(true, Ordering::SeqCst);
}

#[tauri::command]
pub fn resume_conversion_queue(queue_state: State<'_, QueueControlState>) {
    queue_state.paused.store(false, Ordering::SeqCst);
}

#[tauri::command]
pub fn cancel_conversion_queue(queue_state: State<'_, QueueControlState>) {
    queue_state.cancelled.store(true, Ordering::SeqCst);
    queue_state.paused.store(false, Ordering::SeqCst);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_size_check_rejects_larger_output_and_keeps_original() {
        let Some(ffmpeg) = std::env::var_os("PATH").and_then(|p| {
            std::env::split_paths(&p)
                .map(|d| d.join(if cfg!(windows) { "ffmpeg.exe" } else { "ffmpeg" }))
                .find(|c| c.is_file())
                .map(|c| c.to_string_lossy().to_string())
        }) else {
            return;
        };
        let Some(ffprobe) = std::env::var_os("PATH").and_then(|p| {
            std::env::split_paths(&p)
                .map(|d| d.join(if cfg!(windows) { "ffprobe.exe" } else { "ffprobe" }))
                .find(|c| c.is_file())
                .map(|c| c.to_string_lossy().to_string())
        }) else {
            return;
        };

        let Some(magick) = std::env::var_os("PATH").and_then(|p| {
            std::env::split_paths(&p)
                .map(|d| d.join(if cfg!(windows) { "magick.exe" } else { "magick" }))
                .find(|c| c.is_file())
                .map(|c| c.to_string_lossy().to_string())
        }) else {
            return;
        };

        let dir = std::env::temp_dir().join("byte_diet_size_guard_test");
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        // Çok küçük sıkıştırılmış bir JPEG üret, sonra PNG'ye çevir (PNG her zaman daha büyük olacaktır!)
        let src_jpg = dir.join("tiny.jpg");
        let status = command_no_window(&ffmpeg)
            .args([
                "-y",
                "-f",
                "lavfi",
                "-i",
                "testsrc=size=256x256:rate=1",
                "-frames:v",
                "1",
                "-q:v",
                "25",
            ])
            .arg(&src_jpg)
            .output()
            .unwrap();
        assert!(status.status.success());

        let item = QueueItemInput {
            file_path: src_jpg.to_string_lossy().to_string(),
            kind: MediaKind::Photo,
            target: "png".to_string(),
            has_alpha: false,
        };

        let res = process_single_item(
            Some(&ffmpeg),
            Some(&ffprobe),
            Some(&magick),
            false,
            &[],
            &item,
            0,
            "max_cpu",
            None,
            "keep_originals",
            "preserve_structure",
            false,
            Some(&dir.to_string_lossy()),
        );

        assert!(matches!(res.status, ConversionItemStatus::SkippedNotSmaller));
        assert!(res.output_path.is_none());
        // Orijinal dosya yerinde durmalı ve `_yedek` oluşturulmamış olmalı
        assert!(src_jpg.exists());
        assert!(!dir.join("_yedek").exists());

        // Şimdi `copy_skipped_to_output = true` ile dene: orijinal `output/tiny.jpg` olarak kopyalanmalı
        let res_copy = process_single_item(
            Some(&ffmpeg),
            Some(&ffprobe),
            Some(&magick),
            false,
            &[],
            &item,
            1,
            "max_cpu",
            None,
            "keep_originals",
            "preserve_structure",
            true,
            Some(&dir.to_string_lossy()),
        );
        assert!(matches!(res_copy.status, ConversionItemStatus::SkippedNotSmaller));
        let copied_path = res_copy.output_path.expect("Atlanan dosya output'a kopyalanmalıydı");
        assert!(Path::new(&copied_path).exists());
        assert!(copied_path.contains("output"));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_output_dir_preserve_structure_vs_flatten() {
        let root = std::env::temp_dir().join("byte_diet_output_mode_test");
        let _ = fs::remove_dir_all(&root);
        let kisisel = root.join("Kisisel");
        let kediler = root.join("Kediler");
        fs::create_dir_all(&kisisel).unwrap();
        fs::create_dir_all(&kediler).unwrap();

        let src1 = kisisel.join("foto.jpg");
        let src2 = kediler.join("foto.jpg");
        fs::write(&src1, b"1").unwrap();
        fs::write(&src2, b"2").unwrap();

        let root_str = root.to_string_lossy().to_string();

        // 1. Mevcut klasör yapısını koru: output/Kisisel ve output/Kediler oluşmalı
        let dir1 = resolve_output_dir(&src1, "preserve_structure", Some(&root_str)).unwrap();
        assert_eq!(dir1, root.join("output").join("Kisisel"));

        // 2. Tek klasöre topla: her ikisi de doğrudan output/ altında çakışmadan adlandırılmalı
        let flat_dir = resolve_output_dir(&src1, "flatten", Some(&root_str)).unwrap();
        assert_eq!(flat_dir, root.join("output"));

        let out1 = resolve_unique_output_path(&flat_dir, &src1, "webp").unwrap();
        fs::write(&out1, b"a").unwrap();
        let out2 = resolve_unique_output_path(&flat_dir, &src2, "webp").unwrap();
        assert_ne!(out1, out2);
        assert!(out2.file_name().unwrap().to_string_lossy().contains("foto_1.webp"));

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn test_backup_folder_moves_original_safely() {
        let dir = std::env::temp_dir().join("byte_diet_backup_test");
        let _ = fs::remove_dir_all(&dir);
        let sub = dir.join("tatil");
        fs::create_dir_all(&sub).unwrap();

        let src = sub.join("foto.jpg");
        fs::write(&src, b"orijinal-icerik").unwrap();

        let backup_path = backup_original_file(&src, "backup_folder", Some(&dir.to_string_lossy()))
            .unwrap()
            .unwrap();

        assert!(!src.exists());
        assert!(Path::new(&backup_path).exists());
        assert!(backup_path.contains("_yedek"));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_apple_videotoolbox_encoder_selection() {
        let accels = vec![
            HardwareAccelerator {
                encoder: "h264_videotoolbox".to_string(),
                codec: "H.264 (AVC)".to_string(),
                vendor: "Apple VideoToolbox".to_string(),
                verified: true,
                details: "test".to_string(),
            },
            HardwareAccelerator {
                encoder: "hevc_videotoolbox".to_string(),
                codec: "HEVC (H.265)".to_string(),
                vendor: "Apple VideoToolbox".to_string(),
                verified: true,
                details: "test".to_string(),
            },
        ];

        // HEVC -> hevc_videotoolbox + hvc1 etiketi + -q:v
        let (hevc_label, hevc_args) =
            select_video_encoder_args("hevc", "fast_gpu", Some("auto"), &accels);
        assert_eq!(hevc_label, "hevc_videotoolbox (GPU)");
        assert!(hevc_args.contains(&"hevc_videotoolbox".to_string()));
        assert!(hevc_args.contains(&"-q:v".to_string()));
        assert!(hevc_args.contains(&"hvc1".to_string()));

        // H.264 -> h264_videotoolbox
        let (h264_label, h264_args) =
            select_video_encoder_args("h264", "fast_gpu", Some("Apple VideoToolbox"), &accels);
        assert_eq!(h264_label, "h264_videotoolbox (GPU)");
        assert!(h264_args.contains(&"h264_videotoolbox".to_string()));
        assert!(h264_args.contains(&"-q:v".to_string()));

        // AV1 -> Apple M1'de donanım kodlayıcısı olmadığı için otomatik CPU yedeğine geçmeli
        let (av1_label, av1_args) =
            select_video_encoder_args("av1", "fast_gpu", Some("auto"), &accels);
        assert_eq!(av1_label, "libsvtav1 (CPU Yedeği)");
        assert!(av1_args.contains(&"libsvtav1".to_string()));
    }
}
