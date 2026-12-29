# Halo Desktop Build Guide (Windows `.exe` & macOS `.dmg`)

Halo includes a full **Rust + Tauri v2** desktop shell in `src-tauri/`. Instead of bundling a full Chromium browser like Electron (~350–600 MB RAM), it uses each OS's built-in system WebView (**WebView2** on Windows, **WKWebView** on macOS) and an aggressive release profile (`opt-level = "z"`, `lto = true`, `strip = true`), keeping typical memory footprint around **40–90 MB** and installer size around **8–15 MB**.

## Option 1: Automatic Cloud Builds (No Mac or Windows needed)

1. Push this repository to GitHub.
2. Open the **Actions** tab and run **Build Desktop Installers (Windows .exe & macOS .dmg)** (or push a tag like `v1.0.0`).
3. GitHub Actions will compile and attach both:
   - Windows installer (`.exe` NSIS & `.msi`)
   - macOS Universal installer (`.dmg` for Apple Silicon + Intel)

## Option 2: Build Locally

Prerequisites:
- [Node.js 22+](https://nodejs.org/)
- [Rust toolchain (`rustup`)](https://rustup.rs/)
- Windows: MSVC C++ Build Tools + WebView2 (pre-installed on Windows 11)
- macOS: Xcode Command Line Tools (`xcode-select --install`)

```bash
npm install
npm install -D @tauri-apps/cli
npx tauri build
```

Generated installers appear under:
- Windows: `src-tauri/target/release/bundle/nsis/` (`.exe`) and `msi/` (`.msi`)
- macOS: `src-tauri/target/release/bundle/dmg/` (`.dmg`)

## Spotify Sign-In Inside the Desktop App (PKCE)

The `.exe` and `.dmg` builds include native **Rust OAuth 2.0 PKCE** sign-in (`src-tauri/src/spotify.rs`) — no Client Secret is needed or bundled inside the desktop app.

1. In the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard), add this Redirect URI to your app:
   `http://127.0.0.1:4381/callback`
2. Open **Halo → Settings → General**, paste your public **Spotify Client ID**, and click **Save ID** (or add `SPOTIFY_CLIENT_ID` as a GitHub Actions secret before building to pre-fill it).
3. Click **Connect Spotify** — Halo opens your browser, completes the PKCE loopback check on `127.0.0.1:4381`, keeps tokens strictly in Rust memory with automatic refresh, and fetches lyrics natively from LRCLIB.

## Lowest-RAM Optional Next Step: Native `librespot` Audio

To play Spotify audio natively inside the Rust process without loading Spotify's Web Playback SDK in the WebView, add the [`librespot`](https://github.com/librespot-org/librespot) crate to `src-tauri/Cargo.toml` and route play/pause/seek commands from the frontend over Tauri IPC.
