import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSessionEntry,
  getRedirectUri,
  getSessionEntry,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionEntry,
} from './server/oauthHelpers.ts';

const SPOTIFY_AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';
const SPOTIFY_SCOPES = [
  'user-read-private',
  'user-read-email',
  'user-library-read',
  'user-library-modify',
  'user-read-recently-played',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'user-top-read',
  'user-follow-read',
].join(' ');

const app = express();
app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function getSpotifyCredentials() {
  const clientId = (process.env['SPOTIFY_CLIENT_ID'] || '').trim();
  const clientSecret = (process.env['SPOTIFY_CLIENT_SECRET'] || '').trim();
  return { clientId, clientSecret, configured: Boolean(clientId && clientSecret) };
}

function getBasicAuthHeader(clientId: string, clientSecret: string): string {
  return `Basic ${Buffer.from(`${clientId}:${clientSecret}`, 'utf8').toString('base64')}`;
}

async function getValidAccessToken(req: Request): Promise<{ token: string; sessionId: string } | null> {
  const sessionId = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const entry = getSessionEntry(sessionId);
  if (!sessionId || !entry) return null;

  if (Date.now() < entry.tokenExpiresAt) {
    return { token: entry.accessToken, sessionId };
  }

  if (!entry.refreshToken) {
    deleteSessionEntry(sessionId);
    return null;
  }

  const { clientId, clientSecret, configured } = getSpotifyCredentials();
  if (!configured) return null;

  try {
    const refreshResp = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: getBasicAuthHeader(clientId, clientSecret),
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: entry.refreshToken,
      }),
    });

    if (!refreshResp.ok) {
      deleteSessionEntry(sessionId);
      return null;
    }

    const tokenData = (await refreshResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };

    if (!tokenData.access_token) {
      deleteSessionEntry(sessionId);
      return null;
    }

    saveSessionEntry(
      sessionId,
      tokenData.access_token,
      tokenData.refresh_token || entry.refreshToken,
      tokenData.expires_in || 3600,
    );
    return { token: tokenData.access_token, sessionId };
  } catch {
    return null;
  }
}

function requireOrigin(req: Request, res: Response): boolean {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return false;
  }
  return true;
}

async function spotifyFetch(
  req: Request,
  res: Response,
  endpointPath: string,
  init: RequestInit = {},
): Promise<unknown | undefined> {
  const auth = await getValidAccessToken(req);
  if (!auth) {
    res.status(401).json({ error: 'Spotify account not connected.' });
    return undefined;
  }

  const url = `${SPOTIFY_API_BASE}${endpointPath}`;
  const resp = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${auth.token}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
  });

  if (resp.status === 204) {
    res.status(204).end();
    return undefined;
  }

  const text = await resp.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { message: text };
    }
  }

  if (!resp.ok) {
    const safeStatus = resp.status >= 400 && resp.status < 500 ? resp.status : 500;
    res.status(safeStatus).json(json || { error: 'Spotify API request failed.' });
    return undefined;
  }

  return json;
}

function isValidSpotifyId(id: string): boolean {
  return /^[A-Za-z0-9]{10,40}$/.test(id);
}

// 1. Auth URL
app.get('/api/auth/url', (_req, res) => {
  const { clientId, configured } = getSpotifyCredentials();
  if (!configured) {
    res.status(400).json({
      error: 'SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET are not configured yet.',
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: getRedirectUri('/auth/callback'),
    scope: SPOTIFY_SCOPES,
    state,
    show_dialog: 'true',
  });

  res.json({ url: `${SPOTIFY_AUTHORIZE_URL}?${params.toString()}` });
});

// 2. OAuth Callback (both with and without trailing slash)
app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, error || 'Invalid or expired OAuth state'));
    return;
  }

  const { clientId, clientSecret, configured } = getSpotifyCredentials();
  if (!configured) {
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Spotify credentials missing on server'));
    return;
  }

  try {
    const tokenResp = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: getBasicAuthHeader(clientId, clientSecret),
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSessionEntry(
      sessionId,
      tokenData.access_token,
      tokenData.refresh_token,
      tokenData.expires_in || 3600,
    );

    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('Spotify OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Failed to complete Spotify sign-in'));
  }
});

// 3. Auth status
app.get('/api/auth/status', async (req, res) => {
  const { configured } = getSpotifyCredentials();
  const auth = await getValidAccessToken(req);
  if (!auth) {
    res.json({ configured, connected: false, user: null });
    return;
  }

  try {
    const meResp = await fetch(`${SPOTIFY_API_BASE}/me`, {
      headers: { Authorization: `Bearer ${auth.token}` },
    });
    if (!meResp.ok) {
      res.json({ configured, connected: false, user: null });
      return;
    }
    const me = (await meResp.json()) as {
      id: string;
      display_name?: string;
      email?: string;
      country?: string;
      product?: string;
      images?: Array<{ url: string }>;
    };
    res.json({ configured, connected: true, user: me });
  } catch {
    res.json({ configured, connected: true, user: null });
  }
});

// 4. Logout
app.post('/api/auth/logout', (req, res) => {
  if (!requireOrigin(req, res)) return;
  const sessionId = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSessionEntry(sessionId);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// 5. Spotify read proxy routes
app.get('/api/spotify/playlists', async (req, res) => {
  const data = await spotifyFetch(req, res, '/me/playlists?limit=40');
  if (data !== undefined) res.json(data);
});

app.get('/api/spotify/playlists/:id/tracks', async (req, res) => {
  const id = req.params['id'] || '';
  if (!isValidSpotifyId(id)) {
    res.status(400).json({ error: 'Invalid playlist ID' });
    return;
  }
  const data = await spotifyFetch(req, res, `/playlists/${encodeURIComponent(id)}/tracks?limit=100`);
  if (data !== undefined) res.json(data);
});

app.get('/api/spotify/liked', async (req, res) => {
  const data = await spotifyFetch(req, res, '/me/tracks?limit=50');
  if (data !== undefined) res.json(data);
});

app.get('/api/spotify/albums', async (req, res) => {
  const data = await spotifyFetch(req, res, '/me/albums?limit=40');
  if (data !== undefined) res.json(data);
});

app.get('/api/spotify/artists', async (req, res) => {
  const data = await spotifyFetch(req, res, '/me/following?type=artist&limit=40');
  if (data !== undefined) res.json(data);
});

app.get('/api/spotify/recent', async (req, res) => {
  const data = await spotifyFetch(req, res, '/me/player/recently-played?limit=40');
  if (data !== undefined) res.json(data);
});

app.get('/api/spotify/browse', async (req, res) => {
  const data = await spotifyFetch(req, res, '/browse/categories?limit=24');
  if (data !== undefined) res.json(data);
});

app.get('/api/spotify/search', async (req, res) => {
  const q = typeof req.query['q'] === 'string' ? req.query['q'].trim().slice(0, 120) : '';
  if (!q) {
    res.json({ tracks: { items: [] }, playlists: { items: [] }, albums: { items: [] }, artists: { items: [] } });
    return;
  }
  const params = new URLSearchParams({
    q,
    type: 'track,artist,album,playlist',
    limit: '20',
  });
  const data = await spotifyFetch(req, res, `/search?${params.toString()}`);
  if (data !== undefined) res.json(data);
});

app.get('/api/spotify/player', async (req, res) => {
  const data = await spotifyFetch(req, res, '/me/player');
  if (data !== undefined) res.json(data);
});

app.get('/api/spotify/queue', async (req, res) => {
  const data = await spotifyFetch(req, res, '/me/player/queue');
  if (data !== undefined) res.json(data);
});

app.get('/api/spotify/devices', async (req, res) => {
  const data = await spotifyFetch(req, res, '/me/player/devices');
  if (data !== undefined) res.json(data);
});

// 6. Spotify playback mutation routes (Origin CSRF verified)
app.put('/api/spotify/player/play', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const body = req.body as { uris?: string[]; context_uri?: string; position_ms?: number } | undefined;
  const payload: Record<string, unknown> = {};
  if (body?.uris && Array.isArray(body.uris)) {
    payload['uris'] = body.uris.filter((u) => typeof u === 'string' && u.startsWith('spotify:')).slice(0, 100);
  }
  if (typeof body?.context_uri === 'string' && body.context_uri.startsWith('spotify:')) {
    payload['context_uri'] = body.context_uri;
  }
  if (typeof body?.position_ms === 'number' && Number.isFinite(body.position_ms) && body.position_ms >= 0) {
    payload['position_ms'] = Math.floor(body.position_ms);
  }
  const data = await spotifyFetch(req, res, '/me/player/play', {
    method: 'PUT',
    body: Object.keys(payload).length > 0 ? JSON.stringify(payload) : undefined,
  });
  if (data !== undefined) res.json(data);
});

app.put('/api/spotify/player/pause', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const data = await spotifyFetch(req, res, '/me/player/pause', { method: 'PUT' });
  if (data !== undefined) res.json(data);
});

app.post('/api/spotify/player/next', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const data = await spotifyFetch(req, res, '/me/player/next', { method: 'POST' });
  if (data !== undefined) res.json(data);
});

app.post('/api/spotify/player/previous', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const data = await spotifyFetch(req, res, '/me/player/previous', { method: 'POST' });
  if (data !== undefined) res.json(data);
});

app.put('/api/spotify/player/seek', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const positionMs = Number((req.body as { position_ms?: unknown })?.position_ms);
  if (!Number.isFinite(positionMs) || positionMs < 0) {
    res.status(400).json({ error: 'Invalid position_ms' });
    return;
  }
  const data = await spotifyFetch(req, res, `/me/player/seek?position_ms=${Math.floor(positionMs)}`, {
    method: 'PUT',
  });
  if (data !== undefined) res.json(data);
});

app.put('/api/spotify/player/volume', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const volume = Number((req.body as { volume_percent?: unknown })?.volume_percent);
  if (!Number.isFinite(volume) || volume < 0 || volume > 100) {
    res.status(400).json({ error: 'Invalid volume_percent' });
    return;
  }
  const data = await spotifyFetch(req, res, `/me/player/volume?volume_percent=${Math.round(volume)}`, {
    method: 'PUT',
  });
  if (data !== undefined) res.json(data);
});

app.put('/api/spotify/player/shuffle', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const state = Boolean((req.body as { state?: unknown })?.state);
  const data = await spotifyFetch(req, res, `/me/player/shuffle?state=${state}`, { method: 'PUT' });
  if (data !== undefined) res.json(data);
});

app.put('/api/spotify/player/repeat', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const state = (req.body as { state?: unknown })?.state;
  const valid = state === 'track' || state === 'context' || state === 'off' ? state : 'off';
  const data = await spotifyFetch(req, res, `/me/player/repeat?state=${valid}`, { method: 'PUT' });
  if (data !== undefined) res.json(data);
});

app.put('/api/spotify/library/save', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const id = typeof (req.body as { id?: unknown })?.id === 'string' ? (req.body as { id: string }).id : '';
  if (!isValidSpotifyId(id)) {
    res.status(400).json({ error: 'Invalid track ID' });
    return;
  }
  const data = await spotifyFetch(req, res, `/me/tracks?ids=${encodeURIComponent(id)}`, { method: 'PUT' });
  if (data !== undefined) res.json(data);
});

app.delete('/api/spotify/library/remove', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const id = typeof req.query['id'] === 'string' ? req.query['id'] : '';
  if (!isValidSpotifyId(id)) {
    res.status(400).json({ error: 'Invalid track ID' });
    return;
  }
  const data = await spotifyFetch(req, res, `/me/tracks?ids=${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (data !== undefined) res.json(data);
});

// 7. Public LRCLIB synced lyrics proxy (strict allowlist host)
app.get('/api/lyrics', async (req, res) => {
  const track = typeof req.query['track'] === 'string' ? req.query['track'].trim().slice(0, 140) : '';
  const artist = typeof req.query['artist'] === 'string' ? req.query['artist'].trim().slice(0, 140) : '';
  const duration = Number(req.query['duration']);

  if (!track || !artist) {
    res.status(400).json({ error: 'Track and artist are required.' });
    return;
  }

  try {
    const params = new URLSearchParams({
      track_name: track,
      artist_name: artist,
    });
    if (Number.isFinite(duration) && duration > 0) {
      params.set('duration', String(Math.round(duration)));
    }
    const resp = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      headers: { 'User-Agent': 'HaloDesktopClient/1.0 (https://github.com)' },
    });
    if (resp.status === 404) {
      res.json({ found: false, syncedLyrics: null, plainLyrics: null, source: 'LRCLIB' });
      return;
    }
    if (!resp.ok) {
      res.json({ found: false, syncedLyrics: null, plainLyrics: null, source: 'LRCLIB' });
      return;
    }
    const payload = (await resp.json()) as {
      syncedLyrics?: string | null;
      plainLyrics?: string | null;
      instrumental?: boolean;
    };
    res.json({
      found: Boolean(payload.syncedLyrics || payload.plainLyrics),
      syncedLyrics: payload.syncedLyrics || null,
      plainLyrics: payload.plainLyrics || null,
      instrumental: Boolean(payload.instrumental),
      source: 'LRCLIB',
    });
  } catch {
    res.json({ found: false, syncedLyrics: null, plainLyrics: null, source: 'LRCLIB' });
  }
});

// Mount Vite middleware in dev (or serve dist/ + SPA fallback in production) on 0.0.0.0:3000
async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  app.listen(port, '0.0.0.0', () => {
    console.log(`Halo server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
