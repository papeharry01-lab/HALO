mod spotify;

use serde::Serialize;
use std::path::Path;
use tauri::{Manager, Window};
use walkdir::WalkDir;

#[derive(Debug, Serialize)]
pub struct LocalAudioEntry {
    pub path: String,
    pub file_name: String,
    pub title: String,
    pub extension: String,
    pub size_bytes: u64,
}

#[derive(Debug, Serialize)]
pub struct DesktopInfo {
    pub os: &'static str,
    pub arch: &'static str,
    pub engine: &'static str,
    pub runtime: &'static str,
}

const SUPPORTED_EXTS: &[&str] = &["mp3", "flac", "wav", "m4a", "ogg", "opus", "aac"];

/// Ultra-fast native Rust folder scan for local audio libraries.
/// Uses zero-copy path traversal and caps results to keep RAM minimal.
#[tauri::command]
fn scan_audio_folder(folder_path: String) -> Result<Vec<LocalAudioEntry>, String> {
    let root = Path::new(&folder_path);
    if !root.is_dir() {
        return Err("Selected path is not a valid folder.".to_string());
    }

    let mut entries = Vec::new();
    for entry in WalkDir::new(root).max_depth(4).into_iter().filter_map(|e| e.ok()) {
        if entries.len() >= 2000 {
            break;
        }
        if !entry.file_type().is_file() {
            continue;
        }
        let path = entry.path();
        let ext = match path.extension().and_then(|e| e.to_str()) {
            Some(e) => e.to_ascii_lowercase(),
            None => continue,
        };
        if !SUPPORTED_EXTS.contains(&ext.as_str()) {
            continue;
        }
        let file_name = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("Unknown")
            .to_string();
        let title = path
            .file_stem()
            .and_then(|n| n.to_str())
            .unwrap_or(&file_name)
            .to_string();
        let size_bytes = entry.metadata().map(|m| m.len()).unwrap_or(0);

        entries.push(LocalAudioEntry {
            path: path.to_string_lossy().into_owned(),
            file_name,
            title,
            extension: ext,
            size_bytes,
        });
    }

    Ok(entries)
}

#[tauri::command]
fn get_desktop_info() -> DesktopInfo {
    let engine = if cfg!(target_os = "windows") {
        "WebView2 (Edge/System)"
    } else if cfg!(target_os = "macos") {
        "WKWebView (macOS System)"
    } else {
        "WebKitGTK (System)"
    };

    DesktopInfo {
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        engine,
        runtime: "Rust + Tauri v2",
    }
}

#[tauri::command]
fn window_minimize(window: Window) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_toggle_maximize(window: Window) -> Result<(), String> {
    if window.is_maximized().unwrap_or(false) {
        window.unmaximize().map_err(|e| e.to_string())
    } else {
        window.maximize().map_err(|e| e.to_string())
    }
}

#[tauri::command]
fn window_close(window: Window) -> Result<(), String> {
    window.close().map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(spotify::SpotifyState::default())
        .setup(|app| {
            // Load optional saved public Spotify Client ID (no secret is ever stored on desktop)
            let state = app.state::<spotify::SpotifyState>();
            spotify::load_initial_client_id(app.handle(), &state);

            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_title("Halo");
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            scan_audio_folder,
            get_desktop_info,
            window_minimize,
            window_toggle_maximize,
            window_close,
            spotify::spotify_auth_status,
            spotify::spotify_set_client_id,
            spotify::spotify_connect,
            spotify::spotify_logout,
            spotify::spotify_api_request,
            spotify::fetch_lyrics_native
        ])
        .run(tauri::generate_context!())
        .expect("error while running Halo desktop application");
}
