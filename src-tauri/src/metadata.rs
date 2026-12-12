use crate::ffmpeg::command_no_window;
use little_exif::exif_tag::ExifTag;
use little_exif::metadata::Metadata;
use serde::Serialize;
use std::collections::HashMap;
use std::fs::{self, FileTimes, OpenOptions};
use std::io::BufReader;
use std::path::Path;
use std::time::SystemTime;

/// Orijinal dosyanın oluşturulma, değiştirilme ve erişim zaman damgaları.
#[derive(Debug, Clone)]
pub struct FileTimestamps {
    pub created: Option<SystemTime>,
    pub modified: Option<SystemTime>,
    pub accessed: Option<SystemTime>,
}

/// Dönüştürme sonrası EXIF ve metadata doğrulama raporu.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MetadataVerificationReport {
    pub timestamps_preserved: bool,
    pub source_exif_tags: usize,
    pub output_exif_tags: usize,
    pub exif_preserved: bool,
    pub details: String,
}

/// Dosya sisteminden orijinal zaman damgalarını okur.
pub fn capture_timestamps(path: &Path) -> Result<FileTimestamps, String> {
    let meta = fs::metadata(path)
        .map_err(|e| format!("Dosya zaman damgaları okunamadı ({}): {e}", path.display()))?;

    Ok(FileTimestamps {
        created: meta.created().ok(),
        modified: meta.modified().ok(),
        accessed: meta.accessed().ok(),
    })
}

/// Yakalanan zaman damgalarını hedef dosyaya yazar (Windows'ta oluşturulma tarihi dahil).
pub fn apply_timestamps(path: &Path, ts: &FileTimestamps) -> Result<(), String> {
    let file = OpenOptions::new()
        .write(true)
        .open(path)
        .map_err(|e| format!("Zaman damgası yazmak için dosya açılamadı ({}): {e}", path.display()))?;

    let mut times = FileTimes::new();
    if let Some(modified) = ts.modified {
        times = times.set_modified(modified);
    }
    if let Some(accessed) = ts.accessed {
        times = times.set_accessed(accessed);
    }

    #[cfg(windows)]
    {
        use std::os::windows::fs::FileTimesExt;
        if let Some(created) = ts.created {
            times = times.set_created(created);
        }
    }

    file.set_times(times)
        .map_err(|e| format!("Dosya zaman damgaları uygulanamadı ({}): {e}", path.display()))
}

/// `little_exif` kütüphanesinin okuyup yazabildiği fotoğraf uzantılarını denetler.
pub fn supports_little_exif(path: &Path) -> bool {
    let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
        return false;
    };
    matches!(
        ext.to_ascii_lowercase().as_str(),
        "jpg" | "jpeg" | "png" | "webp" | "tiff" | "tif" | "heic" | "heif" | "avif"
    )
}

/// Fotoğrafın EXIF Orientation değerini (1..=8) okur; bulunamazsa 1 (Normal) döner.
pub fn read_exif_orientation(path: &Path) -> u16 {
    let Ok(file) = fs::File::open(path) else {
        return 1;
    };
    let mut reader = BufReader::new(file);
    let Ok(exif_data) = exif::Reader::new().read_from_container(&mut reader) else {
        return 1;
    };
    exif_data
        .get_field(exif::Tag::Orientation, exif::In::PRIMARY)
        .and_then(|field| field.value.get_uint(0))
        .map(|v| v as u16)
        .filter(|&v| (1..=8).contains(&v))
        .unwrap_or(1)
}

/// EXIF Orientation (2..=8) değerini pikselleri dik konuma getiren FFmpeg `-vf` filtresine çevirir.
#[allow(dead_code)]
pub fn orientation_to_ffmpeg_vf(orientation: u16) -> Option<&'static str> {
    match orientation {
        2 => Some("hflip"),
        3 => Some("hflip,vflip"),
        4 => Some("vflip"),
        5 => Some("transpose=0"),
        6 => Some("transpose=1"),
        7 => Some("transpose=3"),
        8 => Some("transpose=2"),
        _ => None,
    }
}

/// Fotoğraftaki `kamadak-exif` etiket sayısını okur (bağımsız doğrulama için).
pub fn count_kamadak_exif_tags(path: &Path) -> usize {
    let Ok(file) = fs::File::open(path) else {
        return 0;
    };
    let mut reader = BufReader::new(file);
    let Ok(exif_data) = exif::Reader::new().read_from_container(&mut reader) else {
        return 0;
    };
    exif_data.fields().count()
}

/// Fotoğrafın EXIF bloklarını `little_exif` ile okur (desteklenmiyorsa `None` döner).
pub fn read_photo_exif(path: &Path) -> Result<Option<Metadata>, String> {
    if !supports_little_exif(path) {
        return Ok(None);
    }

    match Metadata::new_from_path(path) {
        Ok(meta) => {
            let tag_count = (&meta).into_iter().count();
            if tag_count == 0 {
                Ok(None)
            } else {
                Ok(Some(meta))
            }
        }
        Err(err) => {
            // Dosyada hiç EXIF segmenti yoksa hata vermek yerine boş kabul et
            let msg = err.to_string();
            if msg.contains("No EXIF") || msg.contains("not found") || msg.contains("Unexpected") {
                Ok(None)
            } else {
                // Bozuk/eksik EXIF durumlarında kamadak-exif etiket sayısını kontrol et
                if count_kamadak_exif_tags(path) == 0 {
                    Ok(None)
                } else {
                    Err(format!("Kaynak EXIF okunamadı ({}): {msg}", path.display()))
                }
            }
        }
    }
}

/// Fotoğrafa EXIF verisini yazar ve ardından hedef dosyadan geri okuyarak doğrular.
pub fn transfer_and_verify_photo_metadata(
    src: &Path,
    dst: &Path,
    timestamps: &FileTimestamps,
) -> Result<MetadataVerificationReport, String> {
    let src_kamadak_count = count_kamadak_exif_tags(src);
    let mut exif_opt = read_photo_exif(src)?;
    let src_little_count = exif_opt.as_ref().map(|m| (&*m).into_iter().count()).unwrap_or(0);
    let source_exif_tags = src_little_count.max(src_kamadak_count);

    if let Some(ref mut meta) = exif_opt {
        if supports_little_exif(dst) {
            // Pikseller FFmpeg tarafından dik (upright) hale getirildiği için Orientation etiketini
            // 1 (Normal) olarak sabitle; böylece hiçbir görüntüleyici fotoğrafı ikinci kez çevirmez!
            if read_exif_orientation(src) != 1 {
                meta.set_tag(ExifTag::Orientation(vec![1]));
            }
            meta.write_to_file(dst).map_err(|e| {
                format!(
                    "EXIF verisi hedef dosyaya yazılamadı ({}): {e}",
                    dst.display()
                )
            })?;
        }
    }

    // Zaman damgalarını EXIF yazımından SONRA uygula (çünkü write_to_file modified zamanını günceller!)
    apply_timestamps(dst, timestamps)?;

    let timestamps_preserved = verify_timestamps_match(dst, timestamps);

    let dst_little_count = read_photo_exif(dst)?
        .map(|m| (&m).into_iter().count())
        .unwrap_or(0);
    let dst_kamadak_count = count_kamadak_exif_tags(dst);
    let output_exif_tags = dst_little_count.max(dst_kamadak_count);

    let exif_preserved = if source_exif_tags == 0 {
        true
    } else {
        output_exif_tags >= source_exif_tags
            || (dst_little_count > 0 && dst_little_count >= src_little_count)
    };

    let details = if source_exif_tags == 0 {
        if timestamps_preserved {
            "Kaynak fotoğrafta EXIF etiketi yoktu; dosya zaman damgaları korundu.".to_string()
        } else {
            "Zaman damgaları doğrulanamadı.".to_string()
        }
    } else if exif_preserved && timestamps_preserved {
        format!(
            "EXIF ({output_exif_tags}/{source_exif_tags} etiket) ve dosya zaman damgaları başarıyla korundu."
        )
    } else {
        format!(
            "Metaveri doğrulama uyarısı: EXIF {output_exif_tags}/{source_exif_tags}, zaman damgası={timestamps_preserved}."
        )
    };

    Ok(MetadataVerificationReport {
        timestamps_preserved,
        source_exif_tags,
        output_exif_tags,
        exif_preserved,
        details,
    })
}

/// FFprobe üzerinden konteyner etiketlerini okuyarak videoda metadata korunumunu doğrular.
pub fn verify_and_apply_video_metadata(
    ffprobe_path: &str,
    src: &Path,
    dst: &Path,
    timestamps: &FileTimestamps,
) -> Result<MetadataVerificationReport, String> {
    apply_timestamps(dst, timestamps)?;
    let timestamps_preserved = verify_timestamps_match(dst, timestamps);

    let src_tags = read_ffprobe_format_tags(ffprobe_path, src);
    let dst_tags = read_ffprobe_format_tags(ffprobe_path, dst);

    // Muxer tarafından otomatik güncellenen teknik etiketler dışındaki kullanıcı/kamera etiketlerini kontrol et
    let meaningful_keys: Vec<String> = src_tags
        .keys()
        .filter(|k| {
            let lower = k.to_ascii_lowercase();
            !matches!(
                lower.as_str(),
                "encoder" | "major_brand" | "minor_version" | "compatible_brands"
            )
        })
        .cloned()
        .collect();

    let mut preserved_count = 0usize;
    let mut missing = Vec::new();
    for key in &meaningful_keys {
        if let Some(src_val) = src_tags.get(key) {
            let found_in_dst = dst_tags
                .iter()
                .any(|(dk, dv)| dk.eq_ignore_ascii_case(key) && dv == src_val);
            if found_in_dst {
                preserved_count += 1;
            } else {
                missing.push(key.clone());
            }
        }
    }

    let source_exif_tags = meaningful_keys.len();
    let output_exif_tags = preserved_count;
    let exif_preserved = missing.is_empty();

    let details = if source_exif_tags == 0 {
        "Video zaman damgaları korundu (ek konteyner etiketi bulunmuyor).".to_string()
    } else if exif_preserved && timestamps_preserved {
        format!(
            "Video metaverileri ({output_exif_tags}/{source_exif_tags} etiket) ve zaman damgaları korundu."
        )
    } else {
        format!(
            "Eksik video etiketleri: [{}], zaman damgası={timestamps_preserved}",
            missing.join(", ")
        )
    };

    Ok(MetadataVerificationReport {
        timestamps_preserved,
        source_exif_tags,
        output_exif_tags,
        exif_preserved,
        details,
    })
}

fn verify_timestamps_match(dst: &Path, expected: &FileTimestamps) -> bool {
    let Ok(actual) = fs::metadata(dst) else {
        return false;
    };
    let modified_ok = match (expected.modified, actual.modified().ok()) {
        (Some(exp), Some(act)) => {
            let diff = exp.duration_since(act).or_else(|_| act.duration_since(exp));
            diff.map(|d| d.as_secs() <= 2).unwrap_or(false)
        }
        _ => true,
    };

    #[cfg(windows)]
    let created_ok = match (expected.created, actual.created().ok()) {
        (Some(exp), Some(act)) => {
            let diff = exp.duration_since(act).or_else(|_| act.duration_since(exp));
            diff.map(|d| d.as_secs() <= 2).unwrap_or(false)
        }
        _ => true,
    };
    #[cfg(not(windows))]
    let created_ok = true;

    modified_ok && created_ok
}

fn read_ffprobe_format_tags(ffprobe_path: &str, path: &Path) -> HashMap<String, String> {
    #[derive(serde::Deserialize)]
    struct Probe {
        format: Option<FormatBlock>,
    }
    #[derive(serde::Deserialize)]
    struct FormatBlock {
        tags: Option<HashMap<String, String>>,
    }

    let Ok(out) = command_no_window(ffprobe_path)
        .args(["-v", "quiet", "-print_format", "json", "-show_format"])
        .arg(path)
        .output()
    else {
        return HashMap::new();
    };
    if !out.status.success() {
        return HashMap::new();
    }
    serde_json::from_slice::<Probe>(&out.stdout)
        .ok()
        .and_then(|p| p.format)
        .and_then(|f| f.tags)
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;
    use little_exif::exif_tag::ExifTag;
    use std::time::{Duration, UNIX_EPOCH};

    fn find_system_tool(name: &str) -> Option<String> {
        let exe = if cfg!(windows) {
            format!("{name}.exe")
        } else {
            name.to_string()
        };
        let path_var = std::env::var_os("PATH")?;
        for dir in std::env::split_paths(&path_var) {
            let candidate = dir.join(&exe);
            if candidate.is_file() {
                return Some(candidate.to_string_lossy().to_string());
            }
        }
        None
    }

    #[test]
    fn test_timestamps_preserved_on_disk() {
        let dir = std::env::temp_dir().join("byte_diet_ts_test");
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let src = dir.join("orig.bin");
        let dst = dir.join("converted.bin");
        fs::write(&src, b"original-data").unwrap();
        fs::write(&dst, b"small").unwrap();

        // Kaynak dosyaya geçmiş tarih (2020-01-01) ata
        let past = UNIX_EPOCH + Duration::from_secs(1_577_836_800);
        let past_ts = FileTimestamps {
            created: Some(past),
            modified: Some(past),
            accessed: Some(past),
        };
        apply_timestamps(&src, &past_ts).unwrap();

        let captured = capture_timestamps(&src).unwrap();
        apply_timestamps(&dst, &captured).unwrap();
        assert!(verify_timestamps_match(&dst, &captured));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_photo_exif_preserved_across_jpg_webp_avif_conversions() {
        let Some(ffmpeg) = find_system_tool("ffmpeg") else {
            eprintln!("Sistemde ffmpeg bulunamadı, entegrasyon testi atlanıyor.");
            return;
        };

        let dir = std::env::temp_dir().join("byte_diet_exif_test");
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let src_jpg = dir.join("camera_photo.jpg");
        let status = command_no_window(&ffmpeg)
            .args([
                "-y",
                "-f",
                "lavfi",
                "-i",
                "testsrc=size=320x240:rate=1",
                "-frames:v",
                "1",
                "-q:v",
                "2",
            ])
            .arg(&src_jpg)
            .output()
            .unwrap();
        assert!(status.status.success(), "Test JPEG oluşturulamadı");

        // Kaynak fotoğrafa gerçekçi kamera EXIF etiketleri yaz
        let mut src_meta = Metadata::new();
        src_meta.set_tag(ExifTag::Make("ByteDietCam".to_string()));
        src_meta.set_tag(ExifTag::Model("BD-Pro-1".to_string()));
        src_meta.set_tag(ExifTag::DateTimeOriginal("2024:07:15 14:30:00".to_string()));
        src_meta.set_tag(ExifTag::ImageDescription("Test EXIF Koruma".to_string()));
        src_meta.set_tag(ExifTag::ISO(vec![200]));
        src_meta.write_to_file(&src_jpg).unwrap();

        // Geçmiş zaman damgası ver
        let past = UNIX_EPOCH + Duration::from_secs(1_721_053_800);
        apply_timestamps(
            &src_jpg,
            &FileTimestamps {
                created: Some(past),
                modified: Some(past),
                accessed: Some(past),
            },
        )
        .unwrap();
        let src_ts = capture_timestamps(&src_jpg).unwrap();

        // Hedef formatlara dönüştür (JPG -> JPG, JPG -> WebP, JPG -> AVIF) ve EXIF'i aktar + doğrula
        let targets = [
            ("out.jpg", vec!["-c:v", "mjpeg", "-q:v", "6"]),
            ("out.webp", vec!["-c:v", "libwebp", "-quality", "75"]),
            (
                "out.avif",
                vec!["-c:v", "libaom-av1", "-still-picture", "1", "-crf", "32"],
            ),
        ];

        for (out_name, args) in targets {
            let dst = dir.join(out_name);
            let mut cmd = command_no_window(&ffmpeg);
            cmd.args(["-y", "-noautorotate", "-i"]).arg(&src_jpg);
            cmd.args(&args).arg(&dst);
            let out = cmd.output().unwrap();
            assert!(
                out.status.success(),
                "{out_name} dönüştürülemedi: {}",
                String::from_utf8_lossy(&out.stderr)
            );

            let report = transfer_and_verify_photo_metadata(&src_jpg, &dst, &src_ts).unwrap();
            assert!(
                report.exif_preserved,
                "{out_name} EXIF korunamadı: {:?}",
                report
            );
            assert!(
                report.timestamps_preserved,
                "{out_name} zaman damgası korunamadı: {:?}",
                report
            );
            assert!(
                report.output_exif_tags >= 5,
                "{out_name} beklenen 5 EXIF etiketi yok: {}",
                report.output_exif_tags
            );
        }

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_video_metadata_and_timestamps_preserved() {
        let Some(ffmpeg) = find_system_tool("ffmpeg") else {
            return;
        };
        let Some(ffprobe) = find_system_tool("ffprobe") else {
            return;
        };

        let dir = std::env::temp_dir().join("byte_diet_video_meta_test");
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let src_mp4 = dir.join("src.mp4");
        let dst_mp4 = dir.join("dst.mp4");

        let mk = command_no_window(&ffmpeg)
            .args([
                "-y",
                "-f",
                "lavfi",
                "-i",
                "testsrc=size=320x240:rate=24:duration=1",
                "-c:v",
                "libx264",
                "-metadata",
                "creation_time=2023-05-10T10:20:30Z",
                "-metadata",
                "title=Anilar2023",
            ])
            .arg(&src_mp4)
            .output()
            .unwrap();
        assert!(mk.status.success());

        let past = UNIX_EPOCH + Duration::from_secs(1_683_714_030);
        apply_timestamps(
            &src_mp4,
            &FileTimestamps {
                created: Some(past),
                modified: Some(past),
                accessed: Some(past),
            },
        )
        .unwrap();
        let src_ts = capture_timestamps(&src_mp4).unwrap();

        let conv = command_no_window(&ffmpeg)
            .args(["-y", "-i"])
            .arg(&src_mp4)
            .args([
                "-map_metadata",
                "0",
                "-movflags",
                "use_metadata_tags",
                "-c:v",
                "libx264",
                "-crf",
                "28",
            ])
            .arg(&dst_mp4)
            .output()
            .unwrap();
        assert!(conv.status.success());

        let report =
            verify_and_apply_video_metadata(&ffprobe, &src_mp4, &dst_mp4, &src_ts).unwrap();
        assert!(report.exif_preserved, "Video metadata korunamadı: {:?}", report);
        assert!(
            report.timestamps_preserved,
            "Video zaman damgası korunamadı: {:?}",
            report
        );

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_photo_orientation_baked_into_webp_pixels() {
        let Some(ffmpeg) = find_system_tool("ffmpeg") else {
            return;
        };
        let Some(ffprobe) = find_system_tool("ffprobe") else {
            return;
        };

        let dir = std::env::temp_dir().join("byte_diet_orient_webp_test");
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        // Yatay 320x200 JPEG oluştur ve telefon dikey çekimi gibi Orientation = 6 ata
        let src_jpg = dir.join("portrait_raw.jpg");
        let out_webp = dir.join("portrait_fixed.webp");

        let mk = command_no_window(&ffmpeg)
            .args([
                "-y",
                "-f",
                "lavfi",
                "-i",
                "testsrc=size=320x200:rate=1",
                "-frames:v",
                "1",
                "-q:v",
                "2",
            ])
            .arg(&src_jpg)
            .output()
            .unwrap();
        assert!(mk.status.success());

        let mut meta = Metadata::new();
        meta.set_tag(ExifTag::Make("PhoneCam".to_string()));
        meta.set_tag(ExifTag::Orientation(vec![6]));
        meta.write_to_file(&src_jpg).unwrap();

        assert_eq!(read_exif_orientation(&src_jpg), 6);
        let vf = orientation_to_ffmpeg_vf(6).expect("Orientation 6 için transpose filtresi olmalı");

        let conv = command_no_window(&ffmpeg)
            .args(["-y", "-noautorotate", "-i"])
            .arg(&src_jpg)
            .args(["-map", "0:v:0", "-frames:v", "1", "-vf", vf, "-c:v", "libwebp", "-quality", "80"])
            .arg(&out_webp)
            .output()
            .unwrap();
        assert!(conv.status.success());

        let ts = capture_timestamps(&src_jpg).unwrap();
        let report = transfer_and_verify_photo_metadata(&src_jpg, &out_webp, &ts).unwrap();
        assert!(report.exif_preserved);
        assert_eq!(read_exif_orientation(&out_webp), 1);

        // Çıktı WebP pikselleri dikey (200x320) olmuş olmalı
        let probe = command_no_window(&ffprobe)
            .args([
                "-v",
                "quiet",
                "-show_entries",
                "stream=width,height",
                "-of",
                "csv=p=0",
            ])
            .arg(&out_webp)
            .output()
            .unwrap();
        let dims = String::from_utf8_lossy(&probe.stdout).trim().to_string();
        assert_eq!(dims, "200,320", "WebP dikey piksel boyutuna dönmeliydi");

        let _ = fs::remove_dir_all(&dir);
    }
}
