use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};
use tauri::Emitter;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let new_sub = MenuItemBuilder::with_id("new-sub", "New Subscription")
                .accelerator("CmdOrCtrl+N")
                .build(app)?;
            let toggle_theme = MenuItemBuilder::with_id("toggle-theme", "Toggle Appearance")
                .accelerator("CmdOrCtrl+Shift+D")
                .build(app)?;
            let tab_cal = MenuItemBuilder::with_id("tab-calendar", "Calendar")
                .accelerator("CmdOrCtrl+1")
                .build(app)?;
            let tab_list = MenuItemBuilder::with_id("tab-list", "Subscriptions")
                .accelerator("CmdOrCtrl+2")
                .build(app)?;
            let tab_stats = MenuItemBuilder::with_id("tab-stats", "Insights")
                .accelerator("CmdOrCtrl+3")
                .build(app)?;
            let tab_settings = MenuItemBuilder::with_id("tab-settings", "Settings")
                .accelerator("CmdOrCtrl+4")
                .build(app)?;

            let app_menu = SubmenuBuilder::new(app, "Flipdue")
                .item(&PredefinedMenuItem::about(app, Some("About Flipdue"), None)?)
                .separator()
                .item(&tab_settings)
                .separator()
                .item(&PredefinedMenuItem::hide(app, None)?)
                .item(&PredefinedMenuItem::hide_others(app, None)?)
                .item(&PredefinedMenuItem::show_all(app, None)?)
                .separator()
                .item(&PredefinedMenuItem::quit(app, None)?)
                .build()?;

            let file_menu = SubmenuBuilder::new(app, "File")
                .item(&new_sub)
                .separator()
                .item(&PredefinedMenuItem::close_window(app, None)?)
                .build()?;

            let edit_menu = SubmenuBuilder::new(app, "Edit")
                .item(&PredefinedMenuItem::undo(app, None)?)
                .item(&PredefinedMenuItem::redo(app, None)?)
                .separator()
                .item(&PredefinedMenuItem::cut(app, None)?)
                .item(&PredefinedMenuItem::copy(app, None)?)
                .item(&PredefinedMenuItem::paste(app, None)?)
                .item(&PredefinedMenuItem::select_all(app, None)?)
                .build()?;

            let view_menu = SubmenuBuilder::new(app, "View")
                .item(&tab_cal)
                .item(&tab_list)
                .item(&tab_stats)
                .separator()
                .item(&toggle_theme)
                .build()?;

            let menu = MenuBuilder::new(app)
                .item(&app_menu)
                .item(&file_menu)
                .item(&edit_menu)
                .item(&view_menu)
                .build()?;

            app.set_menu(menu)?;

            app.on_menu_event(|app_handle, event| {
                let id = event.id().as_ref().to_string();
                let _ = app_handle.emit("flipdue:menu", id);
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Flipdue desktop application");
}
