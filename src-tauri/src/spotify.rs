use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use rand::rngs::OsRng;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_shell::ShellExt;
use url::Url;

const SPOTIFY_AUTH_URL: &str = "https://accounts.spotify.com/authorize";
const SPOTIFY_TOKEN_URL: &str = "https://accounts.spotify.com/api/token";
const SPOTIFY_API_BASE: &str = "https://api.spotify.com/v1";
const LRCLIB_API_URL: &str = "https://lrclib.net/api/get";
const OAUTH_LOOPBACK_ADDR: &str = "127.0.0.1:4381";
pub const DESKTOP_REDIRECT_URI: &str = "http://127.0.0.1:4381/callback";

const SPOTIFY_SCOPES: &str = "user-read-private user-read-email user-library-read user-library-modify user-read-recently-played playlist-read-private playlist-read-collaborative user-read-playback-state user-modify-playback-state user-read-currently-playing user-top-read user-follow-read";

#[derive(Debug, Clone)]
struct SpotifySession {
    access_token: String,
    refresh_token: Option<String>,
    expires_at_secs: u64,
    user: Option<Value>,
}

#[derive(Default)]
pub struct SpotifyState {
    client_id: Mutex<Option<String>>,
    session: Mutex<Option<SpotifySession>>,
    login_in_progress: Mutex<bool>,
}

#[derive(Debug, Serialize, Deserialize)]
struct PersistedConfig {
    spotify_client_id: String,
}

#[derive(Debug, Serialize)]
pub struct DesktopAuthStatus {
    pub configured: bool,
    pub connected: bool,
    pub client_id: String,
    pub redirect_uri: &'static str,
    pub user: Option<Value>,
}

#[derive(Debug, Serialize)]
pub struct DesktopConnectResult {
    pub ok: bool,
    pub user: Option<Value>,
    pub error: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct SpotifyProxyResponse {
    pub status: u16,
    pub body: Value,
}

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn is_valid_client_id(id: &str) -> bool {
    let len = id.len();
    (16..=64).contains(&len) && id.bytes().all(|b| b.is_ascii_alphanumeric())
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff: u8 = 0;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn escape_html(input: &str) -> String {
    input
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn config_file_path(app: &AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_config_dir().ok()?;
    let _ = std::fs::create_dir_all(&dir);
    Some(dir.join("halo_config.json"))
}

pub fn load_initial_client_id(app: &AppHandle, state: &SpotifyState) {
    if let Some(path) = config_file_path(app) {
        if let Ok(raw) = std::fs::read_to_string(path) {
            if let Ok(cfg) = serde_json::from_str::<PersistedConfig>(&raw) {
                let trimmed = cfg.spotify_client_id.trim();
                if is_valid_client_id(trimmed) {
                    if let Ok(mut guard) = state.client_id.lock() {
                        *guard = Some(trimmed.to_string());
                    }
                    return;
                }
            }
        }
    }

    if let Some(env_id) = option_env!("SPOTIFY_CLIENT_ID") {
        let trimmed = env_id.trim();
        if is_valid_client_id(trimmed) {
            if let Ok(mut guard) = state.client_id.lock() {
                *guard = Some(trimmed.to_string());
            }
        }
    }
}

fn current_client_id(state: &SpotifyState) -> Option<String> {
    state.client_id.lock().ok()?.clone()
}

fn generate_pkce_pair() -> (String, String, String) {
    let mut verifier_bytes = [0u8; 64];
    OsRng.fill_bytes(&mut verifier_bytes);
    let verifier = URL_SAFE_NO_PAD.encode(verifier_bytes);

    let mut hasher = Sha256::new();
    hasher.update(verifier.as_bytes());
    let challenge = URL_SAFE_NO_PAD.encode(hasher.finalize());

    let mut state_bytes = [0u8; 32];
    OsRng.fill_bytes(&mut state_bytes);
    let oauth_state = URL_SAFE_NO_PAD.encode(state_bytes);

    (verifier, challenge, oauth_state)
}

fn render_callback_html(ok: bool, message: &str) -> String {
    let title = if ok { "Spotify Connected" } else { "Sign-in Failed" };
    let safe_msg = escape_html(message);
    let accent = if ok { "#f5b7c2" } else { "#f27988" };
    format!(
        r#"<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Halo — {title}</title>
<style>
  body {{ margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
         background:radial-gradient(60% 60% at 30% 20%, #4b2d3c 0%, #161114 70%);
         color:#f8f3f5; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; }}
  .card {{ max-width:380px; padding:32px; border-radius:28px; text-align:center;
           background:rgba(36,28,33,0.72); border:1px solid rgba(255,255,255,0.14);
           box-shadow:0 24px 60px rgba(0,0,0,0.45); }}
  h1 {{ margin:0 0 10px; font-size:22px; color:{accent}; }}
  p {{ margin:0; font-size:14px; line-height:1.5; color:rgba(248,243,245,0.75); }}
</style>
</head>
<body>
  <div class="card">
    <h1>{title}</h1>
    <p>{safe_msg}</p>
  </div>
  <script>setTimeout(function(){{ window.close(); }}, 1800);</script>
</body>
</html>"#
    )
}

fn write_http_html(mut stream: TcpStream, status: &str, html: &str) {
    let response = format!(
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nCache-Control: no-store\r\n\r\n{html}",
        html.len()
    );
    let _ = stream.write_all(response.as_bytes());
    let _ = stream.flush();
}

fn exchange_token_request(form: &[(&str, &str)]) -> Result<Value, String> {
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(15))
        .build();
    let resp = agent
        .post(SPOTIFY_TOKEN_URL)
        .set("Accept", "application/json")
        .send_form(form);

    match resp {
        Ok(r) => r.into_json::<Value>().map_err(|e| e.to_string()),
        Err(ureq::Error::Status(code, r)) => {
            let text = r.into_string().unwrap_or_default();
            Err(format!("Spotify token request failed ({code}): {text}"))
        }
        Err(e) => Err(format!("Network error contacting Spotify: {e}")),
    }
}

fn fetch_spotify_user(access_token: &str) -> Result<Value, String> {
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(15))
        .build();
    let resp = agent
        .get(&format!("{SPOTIFY_API_BASE}/me"))
        .set("Authorization", &format!("Bearer {access_token}"))
        .set("Accept", "application/json")
        .call();

    match resp {
        Ok(r) => r.into_json::<Value>().map_err(|e| e.to_string()),
        Err(ureq::Error::Status(code, _)) => Err(format!("Could not fetch Spotify profile ({code}).")),
        Err(e) => Err(format!("Network error fetching Spotify profile: {e}")),
    }
}

fn get_valid_access_token(state: &SpotifyState) -> Result<String, String> {
    let snapshot = {
        let guard = state.session.lock().map_err(|_| "Session lock poisoned".to_string())?;
        guard.clone().ok_or_else(|| "Not connected to Spotify.".to_string())?
    };

    if now_secs() + 60 < snapshot.expires_at_secs {
        return Ok(snapshot.access_token);
    }

    let refresh_token = snapshot
        .refresh_token
        .clone()
        .ok_or_else(|| "Spotify session expired. Please sign in again.".to_string())?;
    let client_id = current_client_id(state)
        .ok_or_else(|| "Spotify Client ID is not configured.".to_string())?;

    let token_data = exchange_token_request(&[
        ("grant_type", "refresh_token"),
        ("refresh_token", &refresh_token),
        ("client_id", &client_id),
    ])?;

    let new_access = token_data
        .get("access_token")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Spotify did not return a refreshed access token.".to_string())?
        .to_string();
    let new_refresh = token_data
        .get("refresh_token")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .or(snapshot.refresh_token);
    let expires_in = token_data
        .get("expires_in")
        .and_then(|v| v.as_u64())
        .unwrap_or(3600);

    if let Ok(mut guard) = state.session.lock() {
        *guard = Some(SpotifySession {
            access_token: new_access.clone(),
            refresh_token: new_refresh,
            expires_at_secs: now_secs() + expires_in,
            user: snapshot.user,
        });
    }

    Ok(new_access)
}

fn build_safe_spotify_url(raw_path: &str) -> Result<Url, String> {
    let trimmed = raw_path.trim();
    if !trimmed.starts_with('/')
        || trimmed.contains("..")
        || trimmed.contains('@')
        || trimmed.contains("://")
        || trimmed.contains('\\')
    {
        return Err("Invalid Spotify API path.".to_string());
    }
    let full = format!("{SPOTIFY_API_BASE}{trimmed}");
    let parsed = Url::parse(&full).map_err(|_| "Malformed Spotify API URL.".to_string())?;
    if parsed.scheme() != "https" || parsed.host_str() != Some("api.spotify.com") {
        return Err("Disallowed Spotify API host.".to_string());
    }
    if !parsed.path().starts_with("/v1/") {
        return Err("Disallowed Spotify API path prefix.".to_string());
    }
    Ok(parsed)
}

struct LoginGuard<'a> {
    flag: &'a Mutex<bool>,
}

impl<'a> Drop for LoginGuard<'a> {
    fn drop(&mut self) {
        if let Ok(mut g) = self.flag.lock() {
            *g = false;
        }
    }
}

#[tauri::command]
pub fn spotify_auth_status(state: State<'_, SpotifyState>) -> DesktopAuthStatus {
    let client_id = current_client_id(&state).unwrap_or_default();
    let configured = !client_id.is_empty();
    let user = state
        .session
        .lock()
        .ok()
        .and_then(|g| g.as_ref().and_then(|s| s.user.clone()));
    let connected = state
        .session
        .lock()
        .ok()
        .map(|g| g.is_some())
        .unwrap_or(false);

    DesktopAuthStatus {
        configured,
        connected,
        client_id,
        redirect_uri: DESKTOP_REDIRECT_URI,
        user,
    }
}

#[tauri::command]
pub fn spotify_set_client_id(
    app: AppHandle,
    state: State<'_, SpotifyState>,
    client_id: String,
) -> Result<(), String> {
    let trimmed = client_id.trim();
    if !is_valid_client_id(trimmed) {
        return Err(
            "Enter a valid Spotify Client ID (16–64 letters/numbers from your Spotify Developer Dashboard)."
                .to_string(),
        );
    }

    if let Some(path) = config_file_path(&app) {
        let payload = serde_json::to_string_pretty(&PersistedConfig {
            spotify_client_id: trimmed.to_string(),
        })
        .map_err(|e| e.to_string())?;
        std::fs::write(path, payload).map_err(|e| format!("Could not save Client ID: {e}"))?;
    }

    if let Ok(mut guard) = state.client_id.lock() {
        *guard = Some(trimmed.to_string());
    }
    Ok(())
}

#[tauri::command]
pub fn spotify_logout(state: State<'_, SpotifyState>) -> Result<(), String> {
    if let Ok(mut guard) = state.session.lock() {
        *guard = None;
    }
    Ok(())
}

#[tauri::command]
pub async fn spotify_connect(app: AppHandle) -> Result<DesktopConnectResult, String> {
    let app_clone = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let state = app_clone.state::<SpotifyState>();

        {
            let mut in_progress = state
                .login_in_progress
                .lock()
                .map_err(|_| "Auth lock error.".to_string())?;
            if *in_progress {
                return Ok(DesktopConnectResult {
                    ok: false,
                    user: None,
                    error: Some("A Spotify sign-in window is already open.".to_string()),
                });
            }
            *in_progress = true;
        }
        let _guard = LoginGuard {
            flag: &state.login_in_progress,
        };

        let Some(client_id) = current_client_id(&state) else {
            return Ok(DesktopConnectResult {
                ok: false,
                user: None,
                error: Some(
                    "Enter your public Spotify Client ID in Settings > General first.".to_string(),
                ),
            });
        };

        let listener = TcpListener::bind(OAUTH_LOOPBACK_ADDR).map_err(|e| {
            format!("Could not start local sign-in listener on {OAUTH_LOOPBACK_ADDR}: {e}")
        })?;
        listener
            .set_nonblocking(true)
            .map_err(|e| format!("Could not configure loopback listener: {e}"))?;

        let (verifier, challenge, expected_state) = generate_pkce_pair();
        let mut auth_url =
            Url::parse(SPOTIFY_AUTH_URL).map_err(|_| "Invalid authorize URL.".to_string())?;
        auth_url
            .query_pairs_mut()
            .append_pair("client_id", &client_id)
            .append_pair("response_type", "code")
            .append_pair("redirect_uri", DESKTOP_REDIRECT_URI)
            .append_pair("scope", SPOTIFY_SCOPES)
            .append_pair("state", &expected_state)
            .append_pair("code_challenge_method", "S256")
            .append_pair("code_challenge", &challenge);

        if auth_url.scheme() != "https" || auth_url.host_str() != Some("accounts.spotify.com") {
            return Err("Blocked unexpected OAuth authorize URL.".to_string());
        }

        app_clone
            .shell()
            .open(auth_url.as_str(), None)
            .map_err(|e| format!("Could not open browser for Spotify sign-in: {e}"))?;

        let deadline = Instant::now() + Duration::from_secs(180);
        let auth_code = loop {
            if Instant::now() >= deadline {
                return Ok(DesktopConnectResult {
                    ok: false,
                    user: None,
                    error: Some("Spotify sign-in timed out. Please try again.".to_string()),
                });
            }

            match listener.accept() {
                Ok((mut stream, _)) => {
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
                    let mut buf = [0u8; 4096];
                    let n = match stream.read(&mut buf) {
                        Ok(n) if n > 0 => n,
                        _ => continue,
                    };
                    let req_text = String::from_utf8_lossy(&buf[..n]);
                    let first_line = req_text.lines().next().unwrap_or("");
                    let mut parts = first_line.split_whitespace();
                    let method = parts.next().unwrap_or("");
                    let target = parts.next().unwrap_or("");

                    if method != "GET" {
                        write_http_html(
                            stream,
                            "405 Method Not Allowed",
                            &render_callback_html(false, "Unsupported request method."),
                        );
                        continue;
                    }

                    if !target.starts_with("/callback") {
                        write_http_html(
                            stream,
                            "404 Not Found",
                            &render_callback_html(false, "Not found."),
                        );
                        continue;
                    }

                    let parsed_target = match Url::parse(&format!("http://127.0.0.1:4381{target}")) {
                        Ok(u) => u,
                        Err(_) => continue,
                    };

                    if parsed_target.path() != "/callback" {
                        write_http_html(
                            stream,
                            "404 Not Found",
                            &render_callback_html(false, "Not found."),
                        );
                        continue;
                    }

                    let mut code: Option<String> = None;
                    let mut returned_state: Option<String> = None;
                    let mut oauth_error: Option<String> = None;
                    for (k, v) in parsed_target.query_pairs() {
                        match k.as_ref() {
                            "code" => code = Some(v.into_owned()),
                            "state" => returned_state = Some(v.into_owned()),
                            "error" => oauth_error = Some(v.into_owned()),
                            _ => {}
                        }
                    }

                    if let Some(err) = oauth_error {
                        let msg = format!("Spotify returned: {err}");
                        write_http_html(
                            stream,
                            "400 Bad Request",
                            &render_callback_html(false, &msg),
                        );
                        return Ok(DesktopConnectResult {
                            ok: false,
                            user: None,
                            error: Some(msg),
                        });
                    }

                    let state_valid = returned_state
                        .as_deref()
                        .map(|s| constant_time_eq(s.as_bytes(), expected_state.as_bytes()))
                        .unwrap_or(false);

                    if !state_valid {
                        write_http_html(
                            stream,
                            "400 Bad Request",
                            &render_callback_html(
                                false,
                                "Security check failed (state mismatch). Please try signing in again.",
                            ),
                        );
                        return Ok(DesktopConnectResult {
                            ok: false,
                            user: None,
                            error: Some("OAuth state validation failed.".to_string()),
                        });
                    }

                    if let Some(c) = code {
                        write_http_html(
                            stream,
                            "200 OK",
                            &render_callback_html(
                                true,
                                "You can close this tab and return to Halo.",
                            ),
                        );
                        break c;
                    }
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    std::thread::sleep(Duration::from_millis(80));
                }
                Err(e) => {
                    return Err(format!("Loopback listener error: {e}"));
                }
            }
        };

        let token_data = exchange_token_request(&[
            ("grant_type", "authorization_code"),
            ("code", &auth_code),
            ("redirect_uri", DESKTOP_REDIRECT_URI),
            ("client_id", &client_id),
            ("code_verifier", &verifier),
        ])?;

        let access_token = token_data
            .get("access_token")
            .and_then(|v| v.as_str())
            .ok_or_else(|| "Spotify did not return an access token.".to_string())?
            .to_string();
        let refresh_token = token_data
            .get("refresh_token")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());
        let expires_in = token_data
            .get("expires_in")
            .and_then(|v| v.as_u64())
            .unwrap_or(3600);

        let user = fetch_spotify_user(&access_token).ok();

        if let Ok(mut guard) = state.session.lock() {
            *guard = Some(SpotifySession {
                access_token,
                refresh_token,
                expires_at_secs: now_secs() + expires_in,
                user: user.clone(),
            });
        }

        if let Some(win) = app_clone.get_webview_window("main") {
            let _ = win.set_focus();
        }

        Ok(DesktopConnectResult {
            ok: true,
            user,
            error: None,
        })
    })
    .await
    .map_err(|e| format!("Sign-in task failed: {e}"))?
}

#[tauri::command]
pub async fn spotify_api_request(
    app: AppHandle,
    method: String,
    path: String,
    body: Option<Value>,
) -> Result<SpotifyProxyResponse, String> {
    let app_clone = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let state = app_clone.state::<SpotifyState>();
        let verb = method.trim().to_ascii_uppercase();
        if !matches!(verb.as_str(), "GET" | "PUT" | "POST" | "DELETE") {
            return Err("Unsupported HTTP method.".to_string());
        }

        let target_url = build_safe_spotify_url(&path)?;
        let token = get_valid_access_token(&state)?;

        let agent = ureq::AgentBuilder::new()
            .timeout(Duration::from_secs(15))
            .build();

        let req = match verb.as_str() {
            "GET" => agent.get(target_url.as_str()),
            "PUT" => agent.put(target_url.as_str()),
            "POST" => agent.post(target_url.as_str()),
            _ => agent.delete(target_url.as_str()),
        }
        .set("Authorization", &format!("Bearer {token}"))
        .set("Accept", "application/json");

        let resp = if let Some(payload) = body {
            req.set("Content-Type", "application/json").send_json(payload)
        } else {
            req.call()
        };

        match resp {
            Ok(r) => {
                let status = r.status();
                if status == 204 {
                    return Ok(SpotifyProxyResponse {
                        status,
                        body: Value::Null,
                    });
                }
                let text = r.into_string().unwrap_or_default();
                let parsed = if text.trim().is_empty() {
                    Value::Null
                } else {
                    serde_json::from_str::<Value>(&text).unwrap_or(Value::Null)
                };
                Ok(SpotifyProxyResponse {
                    status,
                    body: parsed,
                })
            }
            Err(ureq::Error::Status(code, r)) => {
                let text = r.into_string().unwrap_or_default();
                let parsed = serde_json::from_str::<Value>(&text)
                    .unwrap_or_else(|_| json!({ "error": { "message": text } }));
                Ok(SpotifyProxyResponse {
                    status: code,
                    body: parsed,
                })
            }
            Err(e) => Err(format!("Spotify request failed: {e}")),
        }
    })
    .await
    .map_err(|e| format!("Spotify request task failed: {e}"))?
}

#[tauri::command]
pub async fn fetch_lyrics_native(
    track: String,
    artist: String,
    duration_secs: i64,
) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut url =
            Url::parse(LRCLIB_API_URL).map_err(|_| "Invalid lyrics URL.".to_string())?;
        {
            let mut pairs = url.query_pairs_mut();
            pairs.append_pair("track_name", track.trim());
            pairs.append_pair("artist_name", artist.trim());
            if duration_secs > 0 {
                pairs.append_pair("duration", &duration_secs.to_string());
            }
        }

        let agent = ureq::AgentBuilder::new()
            .timeout(Duration::from_secs(10))
            .build();

        match agent
            .get(url.as_str())
            .set("Accept", "application/json")
            .set("User-Agent", "Halo/1.0 (Desktop Music Client)")
            .call()
        {
            Ok(r) => {
                let data = r.into_json::<Value>().unwrap_or(Value::Null);
                let synced = data.get("syncedLyrics").cloned().unwrap_or(Value::Null);
                let plain = data.get("plainLyrics").cloned().unwrap_or(Value::Null);
                let instrumental = data
                    .get("instrumental")
                    .and_then(|v| v.as_bool())
                    .unwrap_or(false);
                Ok(json!({
                    "found": !synced.is_null() || !plain.is_null() || instrumental,
                    "syncedLyrics": synced,
                    "plainLyrics": plain,
                    "instrumental": instrumental,
                    "source": "LRCLIB"
                }))
            }
            Err(_) => Ok(json!({
                "found": false,
                "syncedLyrics": null,
                "plainLyrics": null,
                "instrumental": false,
                "source": "LRCLIB"
            })),
        }
    })
    .await
    .map_err(|e| format!("Lyrics task failed: {e}"))?
}
