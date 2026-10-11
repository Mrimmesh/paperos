#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod native;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            native::trust_project,
            native::get_project_runtime_state,
            native::install_managed_python,
            native::compile_document,
            native::get_latex_engine,
            native::set_latex_engine
        ])
        .run(tauri::generate_context!())
        .expect("PaperOS failed to start");
}
