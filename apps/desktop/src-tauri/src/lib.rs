use std::io::{Read, Write};
use std::net::TcpListener;
use std::time::{Duration, Instant};
use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};
use tauri::{Emitter, Manager};
use tauri_plugin_shell::ShellExt;
use tauri_plugin_updater::UpdaterExt;

fn extract_query_param(request_line: &str, key: &str) -> Option<String> {
    let path = request_line.split_whitespace().nth(1)?;
    let query = path.split_once('?')?.1;
    for pair in query.split('&') {
        let (k, v) = pair.split_once('=').unwrap_or((pair, ""));
        if k == key && !v.is_empty() {
            return Some(v.to_string());
        }
    }
    None
}

fn success_html(ok: bool, message: &str) -> String {
    let accent = if ok { "#34D399" } else { "#F87171" };
    format!(
        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nConnection: close\r\n\r\n\
        <!doctype html><html><head><meta charset='utf-8'><title>Flipdue Sign-In</title></head>\
        <body style='margin:0;height:100vh;display:flex;align-items:center;justify-content:center;\
        background:#09090B;color:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,sans-serif;'>\
        <div style='text-align:center;padding:36px 44px;border-radius:22px;background:#16161B;\
        border:1px solid #25252F;max-width:380px;'>\
        <div style='width:12px;height:12px;border-radius:6px;background:{accent};margin:0 auto 16px;'></div>\
        <h1 style='margin:0 0 8px;font-size:22px;letter-spacing:-0.4px;'>Flipdue</h1>\
        <p style='margin:0;font-size:14.5px;line-height:1.5;color:#A1A1AA;'>{message}</p>\
        </div><script>setTimeout(()=>window.close(),1800)</script></body></html>"
    )
}

#[tauri::command]
async fn start_desktop_oauth(app: tauri::AppHandle, base_url: String) -> Result<String, String> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|e| format!("Could not start local sign-in listener: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("Could not read local port: {e}"))?
        .port();

    listener
        .set_nonblocking(true)
        .map_err(|e| format!("Could not configure listener: {e}"))?;

    let base = base_url.trim_end_matches('/');
    let encoded_redirect = format!("http%3A%2F%2F127.0.0.1%3A{port}%2Fauth");
    let auth_url = format!("{base}/api/auth/google?mode=native&redirect_uri={encoded_redirect}");

    app.shell()
        .open(&auth_url, None)
        .map_err(|e| format!("Could not open system browser: {e}"))?;

    let app_for_focus = app.clone();
    let code = tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        let deadline = Instant::now() + Duration::from_secs(180);
        loop {
            match listener.accept() {
                Ok((mut stream, _)) => {
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
                    let mut buf = [0u8; 4096];
                    let n = stream.read(&mut buf).unwrap_or(0);
                    let req = String::from_utf8_lossy(&buf[..n]);
                    let first_line = req.lines().next().unwrap_or("");

                    // Ignore browser favicon/preflight requests
                    if !first_line.contains(" /auth") {
                        let _ = stream.write_all(b"HTTP/1.1 204 No Content\r\nConnection: close\r\n\r\n");
                        continue;
                    }

                    if let Some(code) = extract_query_param(first_line, "code") {
                        let body = success_html(true, "You're signed in. Returning to Flipdue — you can close this tab.");
                        let _ = stream.write_all(body.as_bytes());
                        let _ = stream.flush();
                        if let Some(win) = app_for_focus.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                        return Ok(code);
                    }

                    let body = success_html(false, "Sign-in was cancelled or failed. Return to Flipdue and try again.");
                    let _ = stream.write_all(body.as_bytes());
                    let _ = stream.flush();
                    return Err("Google sign-in was cancelled or did not return a code.".into());
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    if Instant::now() >= deadline {
                        return Err("Sign-in timed out after 3 minutes. Please try again.".into());
                    }
                    std::thread::sleep(Duration::from_millis(120));
                }
                Err(e) => return Err(format!("Sign-in listener error: {e}")),
            }
        }
    })
    .await
    .map_err(|e| format!("Sign-in task failed: {e}"))??;

    Ok(code)
}

/// macOS: the notification plugin still posts through an API the system has
/// retired, reports permission as granted without asking and drops every error,
/// so talk to Notification Center directly.
#[cfg(target_os = "macos")]
mod notify {
    use mac_usernotifications::{
        check_bundle, get_notification_settings, request_auth, send, AuthorizationStatus,
        Notification, NotificationSettingStatus,
    };

    fn state_str(status: AuthorizationStatus) -> &'static str {
        match status {
            AuthorizationStatus::NotDetermined => "prompt",
            AuthorizationStatus::Denied => "denied",
            _ => "granted",
        }
    }

    #[tauri::command]
    pub async fn notification_permission_state() -> Result<String, String> {
        let settings = get_notification_settings()
            .await
            .map_err(|e| format!("Could not check notification permission: {e}"))?;
        Ok(state_str(settings.authorization_status).to_string())
    }

    #[tauri::command]
    pub async fn request_notification_permission() -> Result<String, String> {
        check_bundle().map_err(|e| format!("Could not request notification permission: {e}"))?;
        // Shows the system prompt the first time only.
        request_auth()
            .await
            .map_err(|e| format!("Could not request notification permission: {e}"))?;
        notification_permission_state().await
    }

    #[tauri::command]
    pub async fn send_desktop_notification(title: String, body: String) -> Result<(), String> {
        let settings = get_notification_settings()
            .await
            .map_err(|e| format!("Could not check notification permission: {e}"))?;
        match settings.authorization_status {
            AuthorizationStatus::Denied => {
                return Err("Notifications are blocked. Allow them for Flipdue in System Settings > Notifications.".into());
            }
            AuthorizationStatus::NotDetermined => {
                return Err("macOS has not allowed notifications for Flipdue yet.".into());
            }
            _ => {}
        }
        if settings.alert_enabled == NotificationSettingStatus::Disabled {
            return Err("Banners are off for Flipdue. Turn them on in System Settings > Notifications.".into());
        }
        send(Notification::new().title(title).message(body))
            .await
            .map(|_| ())
            .map_err(|e| format!("Could not show notification: {e}"))
    }
}

#[cfg(not(target_os = "macos"))]
mod notify {
    use tauri_plugin_notification::{NotificationExt, PermissionState};

    fn permission_state_str(state: PermissionState) -> &'static str {
        match state {
            PermissionState::Granted => "granted",
            PermissionState::Denied => "denied",
            PermissionState::Prompt | PermissionState::PromptWithRationale => "prompt",
        }
    }

    #[tauri::command]
    pub fn notification_permission_state(app: tauri::AppHandle) -> Result<String, String> {
        let state = app
            .notification()
            .permission_state()
            .map_err(|e| format!("Could not check notification permission: {e}"))?;
        Ok(permission_state_str(state).to_string())
    }

    #[tauri::command]
    pub fn request_notification_permission(app: tauri::AppHandle) -> Result<String, String> {
        let state = app
            .notification()
            .request_permission()
            .map_err(|e| format!("Could not request notification permission: {e}"))?;
        Ok(permission_state_str(state).to_string())
    }

    #[tauri::command]
    pub fn send_desktop_notification(app: tauri::AppHandle, title: String, body: String) -> Result<(), String> {
        app.notification()
            .builder()
            .title(title)
            .body(body)
            .show()
            .map_err(|e| format!("Could not show notification: {e}"))
    }
}

/// The newer version on offer, if any.
#[tauri::command]
async fn check_update(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let update = app
        .updater()
        .map_err(|e| format!("Could not start the updater: {e}"))?
        .check()
        .await
        .map_err(|e| format!("Could not check for updates: {e}"))?;
    Ok(update.map(|u| u.version))
}

/// Downloads the newer version, checks its signature, installs it and restarts.
#[tauri::command]
async fn install_update(app: tauri::AppHandle) -> Result<(), String> {
    let update = app
        .updater()
        .map_err(|e| format!("Could not start the updater: {e}"))?
        .check()
        .await
        .map_err(|e| format!("Could not check for updates: {e}"))?;
    let Some(update) = update else { return Ok(()) };
    update
        .download_and_install(|_, _| {}, || {})
        .await
        .map_err(|e| format!("Could not install the update: {e}"))?;
    app.restart()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            start_desktop_oauth,
            notify::notification_permission_state,
            notify::request_notification_permission,
            notify::send_desktop_notification,
            check_update,
            install_update
        ])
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
            let tab_household = MenuItemBuilder::with_id("tab-household", "Household")
                .accelerator("CmdOrCtrl+4")
                .build(app)?;
            let tab_settings = MenuItemBuilder::with_id("tab-settings", "Settings")
                .accelerator("CmdOrCtrl+5")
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
                .item(&tab_household)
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
