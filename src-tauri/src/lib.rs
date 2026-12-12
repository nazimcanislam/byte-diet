mod analyzer;
mod converter;
mod ffmpeg;
mod metadata;
mod scanner;

use std::sync::atomic::AtomicBool;
use std::sync::Arc;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(scanner::ScanCancelFlag(Arc::new(AtomicBool::new(false))))
        .manage(converter::QueueControlState::new())
        .invoke_handler(tauri::generate_handler![
            ffmpeg::check_ffmpeg_status,
            ffmpeg::save_ffmpeg_paths,
            analyzer::analyze_single_media,
            scanner::scan_folder,
            scanner::cancel_scan,
            scanner::is_directory,
            converter::start_conversion_queue,
            converter::pause_conversion_queue,
            converter::resume_conversion_queue,
            converter::cancel_conversion_queue
        ])
        .run(tauri::generate_context!())
        .expect("ByteDiet Tauri uygulaması başlatılırken hata oluştu");
}
