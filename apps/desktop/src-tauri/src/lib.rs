use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Запоминает положение и размер окна между запусками.
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            // Thin-режим: если задан TAURI_REMOTE_URL, открываем удалённый интерфейс
            // вместо зашитого фронтенда (по умолчанию — thick, локальный dist).
            if let Ok(remote_url) = std::env::var("TAURI_REMOTE_URL") {
                if let Some(window) = app.get_webview_window("main") {
                    window.navigate(remote_url.parse()?)?;
                }
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
