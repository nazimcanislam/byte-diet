use crate::analyzer::{analyze_file, classify_extension, MediaAnalysisReport, MediaKind};
use crate::ffmpeg::{resolve_ffprobe_path, resolve_magick_path};
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Instant;
use tauri::{AppHandle, Emitter, State};

/// Devam eden klasör taramasını iptal etmek için paylaşılan durum bayrağı.
pub struct ScanCancelFlag(pub Arc<AtomicBool>);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanStartedEvent {
    pub folder_path: String,
    pub total_files: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanProgressEvent {
    pub processed: usize,
    pub total: usize,
    pub current_file: String,
    pub bloated_count: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanFileError {
    pub file_path: String,
    pub file_name: String,
    pub error: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderScanReport {
    pub folder_path: String,
    pub cancelled: bool,
    pub total_files: usize,
    pub analyzed_count: usize,
    pub bloated_count: usize,
    pub efficient_count: usize,
    pub video_count: usize,
    pub photo_count: usize,
    pub total_size_bytes: u64,
    pub total_estimated_new_bytes: u64,
    pub total_estimated_savings_bytes: u64,
    pub total_estimated_savings_percent: f64,
    pub duration_ms: u64,
    pub items: Vec<MediaAnalysisReport>,
    pub errors: Vec<ScanFileError>,
    /// Desteklenen medya listesinde olmayan diğer dosyalar (output bütünlüğü için kopyalanabilir).
    pub unrecognized_files: Vec<String>,
}

/// Tarama sırasında atlanması gereken sistem, çıktı veya yedek klasör isimleri.
fn should_skip_dir(name: &str) -> bool {
    let lower = name.to_ascii_lowercase();
    matches!(
        lower.as_str(),
        "_yedek" | "output" | "$recycle.bin" | "system volume information" | ".git" | "node_modules"
    )
}

/// İşletim sistemi tarafından otomatik oluşturulan önemsiz sistem dosyalarını atla.
fn should_skip_system_file(name: &str) -> bool {
    let lower = name.to_ascii_lowercase();
    matches!(lower.as_str(), "thumbs.db" | "desktop.ini" | ".ds_store")
}

/// Verilen klasördeki desteklenen medya dosyalarını (ve medya dışı dosyaları) salt okunur biçimde toplar.
pub fn collect_media_files(
    dir: &Path,
    recursive: bool,
    cancel_flag: &AtomicBool,
    out: &mut Vec<PathBuf>,
    unrecognized_out: &mut Vec<PathBuf>,
) -> Result<(), String> {
    if cancel_flag.load(Ordering::Relaxed) {
        return Ok(());
    }

    let entries = fs::read_dir(dir)
        .map_err(|e| format!("Klasör okunamadı ({}): {e}", dir.display()))?;

    for entry_res in entries {
        if cancel_flag.load(Ordering::Relaxed) {
            break;
        }

        let Ok(entry) = entry_res else {
            continue;
        };
        let path = entry.path();
        let Ok(file_type) = entry.file_type() else {
            continue;
        };

        // Sembolik bağlantıları takip edip sonsuz döngüye girmemek için yalnızca gerçek klasör/dosya al
        if file_type.is_dir() {
            if recursive {
                if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                    if should_skip_dir(name) {
                        continue;
                    }
                }
                let _ = collect_media_files(&path, true, cancel_flag, out, unrecognized_out);
            }
        } else if file_type.is_file() {
            if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                if should_skip_system_file(name) {
                    continue;
                }
            }
            let is_media = path
                .extension()
                .and_then(|e| e.to_str())
                .and_then(classify_extension)
                .is_some();
            if is_media {
                out.push(path);
            } else {
                unrecognized_out.push(path);
            }
        }
    }

    Ok(())
}

/// Toplanan dosyaları sabit sayıda iş parçacığı ile paralel analiz eder.
fn analyze_files_in_parallel(
    app: &AppHandle,
    ffprobe_path: Option<&str>,
    magick_path: Option<&str>,
    files: &[PathBuf],
    cancel_flag: &AtomicBool,
) -> (Vec<MediaAnalysisReport>, Vec<ScanFileError>) {
    let total = files.len();
    if total == 0 {
        return (Vec::new(), Vec::new());
    }

    let worker_count = std::thread::available_parallelism()
        .map(|n| n.get().clamp(2, 6))
        .unwrap_or(4)
        .min(total);

    let next_index = AtomicUsize::new(0);
    let processed_count = AtomicUsize::new(0);
    let bloated_count = AtomicUsize::new(0);
    let results: Mutex<Vec<MediaAnalysisReport>> = Mutex::new(Vec::with_capacity(total));
    let errors: Mutex<Vec<ScanFileError>> = Mutex::new(Vec::new());

    // `std::thread::scope`, yerel referansların (`files`, `ffprobe_path`) iş parçacıklarıyla
    // yaşam süresi hatası olmadan güvenle paylaşılmasını sağlar.
    std::thread::scope(|scope| {
        for _ in 0..worker_count {
            scope.spawn(|| {
                loop {
                    if cancel_flag.load(Ordering::SeqCst) {
                        break;
                    }

                    let idx = next_index.fetch_add(1, Ordering::Relaxed);
                    if idx >= total {
                        break;
                    }

                    let path = &files[idx];
                    let path_str = path.to_string_lossy().to_string();
                    let file_name = path
                        .file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or(&path_str)
                        .to_string();

                    match analyze_file(ffprobe_path, magick_path, &path_str) {
                        Ok(report) => {
                            if report.is_bloated {
                                bloated_count.fetch_add(1, Ordering::Relaxed);
                            }
                            if let Ok(mut guard) = results.lock() {
                                guard.push(report);
                            }
                        }
                        Err(err) => {
                            if let Ok(mut guard) = errors.lock() {
                                guard.push(ScanFileError {
                                    file_path: path_str,
                                    file_name: file_name.clone(),
                                    error: err,
                                });
                            }
                        }
                    }

                    if cancel_flag.load(Ordering::SeqCst) {
                        break;
                    }

                    let done = processed_count.fetch_add(1, Ordering::Relaxed) + 1;
                    let bloated_now = bloated_count.load(Ordering::Relaxed);

                    // Çok büyük klasörlerde arayüzü boğmamak için ilerleme olayını süz
                    if total <= 120 || done % 4 == 0 || done == total {
                        let _ = app.emit(
                            "scan-progress",
                            ScanProgressEvent {
                                processed: done,
                                total,
                                current_file: file_name,
                                bloated_count: bloated_now,
                            },
                        );
                    }
                }
            });
        }
    });

    let collected_results = results.into_inner().unwrap_or_default();
    let collected_errors = errors.into_inner().unwrap_or_default();
    (collected_results, collected_errors)
}

#[tauri::command]
pub async fn scan_folder(
    app: AppHandle,
    cancel_state: State<'_, ScanCancelFlag>,
    folder_path: String,
    include_subfolders: bool,
) -> Result<FolderScanReport, String> {
    let cancel_flag = Arc::clone(&cancel_state.0);
    cancel_flag.store(false, Ordering::Relaxed);

    tauri::async_runtime::spawn_blocking(move || {
        let start = Instant::now();
        let root = Path::new(&folder_path);
        if !root.is_dir() {
            return Err(format!("Geçerli bir klasör bulunamadı: {folder_path}"));
        }

        let ffprobe_path = resolve_ffprobe_path(&app).ok();
        let magick_path = resolve_magick_path(&app).ok();
        if ffprobe_path.is_none() && magick_path.is_none() {
            return Err("Analiz için FFprobe veya ImageMagick bulunamadı.".to_string());
        }
        let mut files = Vec::new();
        let mut unrecognized_paths = Vec::new();
        collect_media_files(
            root,
            include_subfolders,
            &cancel_flag,
            &mut files,
            &mut unrecognized_paths,
        )?;
        let unrecognized_files: Vec<String> = unrecognized_paths
            .into_iter()
            .map(|p| p.to_string_lossy().to_string())
            .collect();

        let total_files = files.len();
        let _ = app.emit(
            "scan-started",
            ScanStartedEvent {
                folder_path: folder_path.clone(),
                total_files,
            },
        );

        let (mut items, errors) = analyze_files_in_parallel(
            &app,
            ffprobe_path.as_deref(),
            magick_path.as_deref(),
            &files,
            &cancel_flag,
        );

        // En yüksek tahmini alan kazancı sağlayan dosyaları üste al
        items.sort_by(|a, b| {
            b.estimated_savings_bytes
                .cmp(&a.estimated_savings_bytes)
                .then_with(|| b.size_bytes.cmp(&a.size_bytes))
        });

        let cancelled = cancel_flag.load(Ordering::Relaxed);
        let analyzed_count = items.len();
        let bloated_count = items.iter().filter(|i| i.is_bloated).count();
        let efficient_count = analyzed_count.saturating_sub(bloated_count);
        let video_count = items.iter().filter(|i| i.kind == MediaKind::Video).count();
        let photo_count = items.iter().filter(|i| i.kind == MediaKind::Photo).count();

        let total_size_bytes: u64 = items.iter().map(|i| i.size_bytes).sum();
        let total_estimated_new_bytes: u64 = items.iter().map(|i| i.estimated_new_bytes).sum();
        let total_estimated_savings_bytes =
            total_size_bytes.saturating_sub(total_estimated_new_bytes);
        let total_estimated_savings_percent = if total_size_bytes > 0 {
            (total_estimated_savings_bytes as f64 / total_size_bytes as f64) * 100.0
        } else {
            0.0
        };

        Ok(FolderScanReport {
            folder_path,
            cancelled,
            total_files,
            analyzed_count,
            bloated_count,
            efficient_count,
            video_count,
            photo_count,
            total_size_bytes,
            total_estimated_new_bytes,
            total_estimated_savings_bytes,
            total_estimated_savings_percent,
            duration_ms: start.elapsed().as_millis() as u64,
            items,
            errors,
            unrecognized_files,
        })
    })
    .await
    .map_err(|e| format!("Klasör tarama görevi başarısız oldu: {e}"))?
}

#[tauri::command]
pub fn cancel_scan(cancel_state: State<'_, ScanCancelFlag>) {
    cancel_state.0.store(true, Ordering::SeqCst);
}

#[tauri::command]
pub fn is_directory(path: String) -> bool {
    Path::new(&path).is_dir()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_collect_media_files_skips_yedek_and_respects_recursive_flag() {
        let temp_root = std::env::temp_dir().join("byte_diet_scanner_test");
        let _ = fs::remove_dir_all(&temp_root);

        let sub_dir = temp_root.join("alt_klasor");
        let backup_dir = temp_root.join("_yedek");
        let output_dir = temp_root.join("output");
        fs::create_dir_all(&sub_dir).unwrap();
        fs::create_dir_all(&backup_dir).unwrap();
        fs::create_dir_all(&output_dir).unwrap();

        fs::write(temp_root.join("foto1.jpg"), b"x").unwrap();
        fs::write(temp_root.join("notlar.txt"), b"x").unwrap();
        fs::write(sub_dir.join("video1.mp4"), b"x").unwrap();
        fs::write(backup_dir.join("eski.png"), b"x").unwrap();
        fs::write(output_dir.join("cikti.webp"), b"x").unwrap();

        let cancel = AtomicBool::new(false);

        // Alt klasörler kapalıyken yalnızca kök dizindeki foto1.jpg bulunmalı, notlar.txt unrecognized olmalı
        let mut flat = Vec::new();
        let mut flat_other = Vec::new();
        collect_media_files(&temp_root, false, &cancel, &mut flat, &mut flat_other).unwrap();
        assert_eq!(flat.len(), 1);
        assert_eq!(flat_other.len(), 1);

        // Alt klasörler açıkken foto1.jpg + video1.mp4 bulunmalı; _yedek ve output atlanmalı
        let mut nested = Vec::new();
        let mut nested_other = Vec::new();
        collect_media_files(&temp_root, true, &cancel, &mut nested, &mut nested_other).unwrap();
        assert_eq!(nested.len(), 2);
        assert_eq!(nested_other.len(), 1);
        assert!(nested.iter().all(|p| {
            let s = p.to_string_lossy();
            !s.contains("_yedek") && !s.contains("output")
        }));

        let _ = fs::remove_dir_all(&temp_root);
    }
}
