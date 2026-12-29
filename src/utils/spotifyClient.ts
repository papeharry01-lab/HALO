import type { SpotifyUser, UnifiedAlbum, UnifiedArtist, UnifiedPlaylist, UnifiedTrack } from '../types/music';

export const DESKTOP_REDIRECT_URI = 'http://127.0.0.1:4381/callback';

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export function isMacPlatform(): boolean {
  return typeof navigator !== 'undefined' && /mac/i.test(navigator.platform || navigator.userAgent);
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function invokeTauri<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
  if (!isTauriRuntime()) return null;
  try {
    const tauri = (window as unknown as {
      __TAURI_INTERNALS__?: { invoke: (c: string, a?: Record<string, unknown>) => Promise<T> };
    }).__TAURI_INTERNALS__;
    if (!tauri?.invoke) return null;
    return await tauri.invoke(cmd, args);
  } catch {
    return null;
  }
}

async function invokeTauriStrict<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const tauri = (window as unknown as {
    __TAURI_INTERNALS__?: { invoke: (c: string, a?: Record<string, unknown>) => Promise<T> };
  }).__TAURI_INTERNALS__;
  if (!tauri?.invoke) {
    throw new Error('Desktop runtime unavailable.');
  }
  return tauri.invoke(cmd, args);
}

interface SpotifyProxyResponse {
  status: number;
  body: unknown;
}

async function spotifyDesktopRequest<T>(
  method: 'GET' | 'PUT' | 'POST' | 'DELETE',
  path: string,
  body?: Record<string, unknown>,
): Promise<{ status: number; data: T | null }> {
  const res = await invokeTauri<SpotifyProxyResponse>('spotify_api_request', {
    method,
    path,
    body: body ?? null,
  });
  if (!res) return { status: 0, data: null };
  return { status: res.status, data: (res.body as T | null) ?? null };
}

export interface AuthStatusResponse {
  configured: boolean;
  connected: boolean;
  user: SpotifyUser | null;
  clientId?: string;
  redirectUri?: string;
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  if (isTauriRuntime()) {
    const res = await invokeTauri<{
      configured: boolean;
      connected: boolean;
      client_id: string;
      redirect_uri: string;
      user: SpotifyUser | null;
    }>('spotify_auth_status');
    if (!res) {
      return { configured: false, connected: false, user: null, redirectUri: DESKTOP_REDIRECT_URI };
    }
    return {
      configured: res.configured,
      connected: res.connected,
      user: res.user,
      clientId: res.client_id,
      redirectUri: res.redirect_uri,
    };
  }
  const res = await fetch('/api/auth/status', { credentials: 'include' });
  if (!res.ok) return { configured: false, connected: false, user: null };
  return (await res.json()) as AuthStatusResponse;
}

export async function saveDesktopClientId(clientId: string): Promise<{ ok: boolean; error?: string }> {
  if (!isTauriRuntime()) return { ok: false, error: 'Only available in the desktop app.' };
  try {
    await invokeTauriStrict('spotify_set_client_id', { clientId });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function connectSpotifyDesktop(): Promise<{
  ok: boolean;
  user: SpotifyUser | null;
  error?: string;
}> {
  try {
    const res = await invokeTauriStrict<{
      ok: boolean;
      user: SpotifyUser | null;
      error: string | null;
    }>('spotify_connect');
    return { ok: res.ok, user: res.user, error: res.error ?? undefined };
  } catch (err) {
    return { ok: false, user: null, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function fetchAuthUrl(): Promise<{ url?: string; error?: string }> {
  const res = await fetch('/api/auth/url', { credentials: 'include' });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok) return { error: data.error || 'Could not start Spotify sign-in.' };
  return data;
}

export async function logoutSpotify(): Promise<void> {
  if (isTauriRuntime()) {
    await invokeTauri('spotify_logout');
    return;
  }
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
}

interface RawSpotifyTrack {
  id: string;
  uri?: string;
  name: string;
  duration_ms: number;
  artists?: Array<{ name: string }>;
  album?: { name?: string; images?: Array<{ url: string }> };
}

export function mapSpotifyTrack(raw: RawSpotifyTrack, extras?: { addedAt?: string; playedAt?: string }): UnifiedTrack {
  return {
    id: raw.id,
    uri: raw.uri,
    title: raw.name,
    artist: raw.artists?.map((a) => a.name).join(', ') || 'Unknown Artist',
    album: raw.album?.name || 'Single',
    durationMs: raw.duration_ms || 0,
    coverUrl: raw.album?.images?.[0]?.url || raw.album?.images?.[1]?.url,
    source: 'spotify',
    addedAt: extras?.addedAt,
    playedAt: extras?.playedAt,
  };
}

async function fetchSpotifyJson<T>(webPath: string, desktopPath: string): Promise<T | null> {
  if (isTauriRuntime()) {
    const res = await spotifyDesktopRequest<T>('GET', desktopPath);
    if (res.status < 200 || res.status >= 300 || res.status === 204) return null;
    return res.data;
  }
  const res = await fetch(webPath, { credentials: 'include' });
  if (res.status === 204 || !res.ok) return null;
  return (await res.json()) as T;
}

export async function fetchSpotifyPlaylists(): Promise<UnifiedPlaylist[]> {
  const data = await fetchSpotifyJson<{
    items?: Array<{
      id: string;
      name: string;
      description?: string;
      uri?: string;
      owner?: { display_name?: string };
      images?: Array<{ url: string }>;
      tracks?: { total?: number };
    }>;
  }>('/api/spotify/playlists', '/me/playlists?limit=50');
  return (data?.items || []).map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    owner: p.owner?.display_name || 'You',
    coverUrl: p.images?.[0]?.url,
    trackCount: p.tracks?.total || 0,
    uri: p.uri,
  }));
}

export async function fetchPlaylistTracks(playlistId: string): Promise<UnifiedTrack[]> {
  const enc = encodeURIComponent(playlistId);
  const data = await fetchSpotifyJson<{
    items?: Array<{ added_at?: string; track?: RawSpotifyTrack | null }>;
  }>(`/api/spotify/playlists/${enc}/tracks`, `/playlists/${enc}/tracks?limit=100`);
  return (data?.items || [])
    .filter((i): i is { added_at?: string; track: RawSpotifyTrack } => Boolean(i.track?.id))
    .map((i) => mapSpotifyTrack(i.track, { addedAt: i.added_at }));
}

export async function fetchLikedTracks(): Promise<UnifiedTrack[]> {
  const data = await fetchSpotifyJson<{
    items?: Array<{ added_at?: string; track?: RawSpotifyTrack }>;
  }>('/api/spotify/liked', '/me/tracks?limit=50');
  return (data?.items || [])
    .filter((i): i is { added_at?: string; track: RawSpotifyTrack } => Boolean(i.track?.id))
    .map((i) => mapSpotifyTrack(i.track, { addedAt: i.added_at }));
}

export async function fetchRecentTracks(): Promise<UnifiedTrack[]> {
  const data = await fetchSpotifyJson<{
    items?: Array<{ played_at?: string; track?: RawSpotifyTrack }>;
  }>('/api/spotify/recent', '/me/player/recently-played?limit=40');
  return (data?.items || [])
    .filter((i): i is { played_at?: string; track: RawSpotifyTrack } => Boolean(i.track?.id))
    .map((i) => mapSpotifyTrack(i.track, { playedAt: i.played_at }));
}

export async function fetchSavedAlbums(): Promise<UnifiedAlbum[]> {
  const data = await fetchSpotifyJson<{
    items?: Array<{
      album?: {
        id: string;
        name: string;
        uri?: string;
        release_date?: string;
        artists?: Array<{ name: string }>;
        images?: Array<{ url: string }>;
      };
    }>;
  }>('/api/spotify/albums', '/me/albums?limit=40');
  return (data?.items || [])
    .filter((i) => Boolean(i.album?.id))
    .map(({ album }) => ({
      id: album!.id,
      name: album!.name,
      artist: album!.artists?.map((a) => a.name).join(', ') || 'Unknown',
      coverUrl: album!.images?.[0]?.url,
      releaseYear: album!.release_date?.slice(0, 4),
      uri: album!.uri,
    }));
}

export async function fetchFollowedArtists(): Promise<UnifiedArtist[]> {
  const data = await fetchSpotifyJson<{
    artists?: {
      items?: Array<{
        id: string;
        name: string;
        images?: Array<{ url: string }>;
        followers?: { total?: number };
        genres?: string[];
      }>;
    };
  }>('/api/spotify/artists', '/me/following?type=artist&limit=40');
  return (data?.artists?.items || []).map((a) => ({
    id: a.id,
    name: a.name,
    imageUrl: a.images?.[0]?.url,
    followers: a.followers?.total,
    genres: a.genres,
  }));
}

export async function searchSpotify(query: string): Promise<{
  tracks: UnifiedTrack[];
  playlists: UnifiedPlaylist[];
  albums: UnifiedAlbum[];
  artists: UnifiedArtist[];
}> {
  const params = new URLSearchParams({
    q: query.trim().slice(0, 120),
    type: 'track,artist,album,playlist',
    limit: '20',
  });
  const data = await fetchSpotifyJson<{
    tracks?: { items?: RawSpotifyTrack[] };
    playlists?: {
      items?: Array<{
        id: string;
        name: string;
        uri?: string;
        owner?: { display_name?: string };
        images?: Array<{ url: string }>;
        tracks?: { total?: number };
      } | null>;
    };
    albums?: {
      items?: Array<{
        id: string;
        name: string;
        uri?: string;
        release_date?: string;
        artists?: Array<{ name: string }>;
        images?: Array<{ url: string }>;
      }>;
    };
    artists?: {
      items?: Array<{
        id: string;
        name: string;
        images?: Array<{ url: string }>;
        followers?: { total?: number };
        genres?: string[];
      }>;
    };
  }>(`/api/spotify/search?q=${encodeURIComponent(query)}`, `/search?${params.toString()}`);

  if (!data) return { tracks: [], playlists: [], albums: [], artists: [] };

  return {
    tracks: (data.tracks?.items || []).filter(Boolean).map((t) => mapSpotifyTrack(t)),
    playlists: (data.playlists?.items || [])
      .filter((p): p is NonNullable<typeof p> => Boolean(p?.id))
      .map((p) => ({
        id: p.id,
        name: p.name,
        owner: p.owner?.display_name || 'Spotify',
        coverUrl: p.images?.[0]?.url,
        trackCount: p.tracks?.total || 0,
        uri: p.uri,
      })),
    albums: (data.albums?.items || []).map((a) => ({
      id: a.id,
      name: a.name,
      artist: a.artists?.map((ar) => ar.name).join(', ') || 'Unknown',
      coverUrl: a.images?.[0]?.url,
      releaseYear: a.release_date?.slice(0, 4),
      uri: a.uri,
    })),
    artists: (data.artists?.items || []).map((a) => ({
      id: a.id,
      name: a.name,
      imageUrl: a.images?.[0]?.url,
      followers: a.followers?.total,
      genres: a.genres,
    })),
  };
}

export async function fetchSpotifyPlayerState() {
  return fetchSpotifyJson<{
    is_playing?: boolean;
    progress_ms?: number;
    shuffle_state?: boolean;
    repeat_state?: 'off' | 'context' | 'track';
    item?: RawSpotifyTrack;
    device?: { id?: string; name?: string; volume_percent?: number; type?: string };
  }>('/api/spotify/player', '/me/player');
}

export async function fetchSpotifyDevices() {
  const data = await fetchSpotifyJson<{
    devices?: Array<{ id: string; name: string; type: string; is_active: boolean; volume_percent?: number }>;
  }>('/api/spotify/devices', '/me/player/devices');
  return data?.devices || [];
}

function mapActionToDesktop(
  endpoint: string,
  body?: Record<string, unknown>,
): { path: string; payload?: Record<string, unknown> } {
  if (endpoint === 'player/play') {
    return { path: '/me/player/play', payload: body };
  }
  if (endpoint === 'player/pause') {
    return { path: '/me/player/pause' };
  }
  if (endpoint === 'player/next') {
    return { path: '/me/player/next' };
  }
  if (endpoint === 'player/previous') {
    return { path: '/me/player/previous' };
  }
  if (endpoint === 'player/seek') {
    const pos = Math.max(0, Math.floor(Number(body?.position_ms || 0)));
    return { path: `/me/player/seek?position_ms=${pos}` };
  }
  if (endpoint === 'player/volume') {
    const vol = Math.max(0, Math.min(100, Math.round(Number(body?.volume_percent || 0))));
    return { path: `/me/player/volume?volume_percent=${vol}` };
  }
  if (endpoint === 'player/shuffle') {
    return { path: `/me/player/shuffle?state=${Boolean(body?.state)}` };
  }
  if (endpoint === 'player/repeat') {
    const st = body?.state;
    const valid = st === 'track' || st === 'context' || st === 'off' ? st : 'off';
    return { path: `/me/player/repeat?state=${valid}` };
  }
  if (endpoint === 'library/save') {
    const id = encodeURIComponent(String(body?.id || ''));
    return { path: `/me/tracks?ids=${id}` };
  }
  if (endpoint.startsWith('library/remove?id=')) {
    const id = endpoint.slice('library/remove?id='.length);
    return { path: `/me/tracks?ids=${id}` };
  }
  return { path: `/me/${endpoint}`, payload: body };
}

export async function spotifyPlaybackAction(
  endpoint: string,
  method: 'PUT' | 'POST' | 'DELETE',
  body?: Record<string, unknown>,
): Promise<{ ok: boolean; error?: string }> {
  if (isTauriRuntime()) {
    const mapped = mapActionToDesktop(endpoint, body);
    const res = await spotifyDesktopRequest<{ error?: { message?: string } | string }>(
      method,
      mapped.path,
      mapped.payload,
    );
    if (res.status === 204 || (res.status >= 200 && res.status < 300)) {
      return { ok: true };
    }
    const errVal = res.data?.error;
    const msg =
      typeof errVal === 'string' ? errVal : errVal?.message || 'Playback command failed.';
    return { ok: false, error: msg };
  }

  const res = await fetch(`/api/spotify/${endpoint}`, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204 || res.ok) return { ok: true };
  try {
    const data = (await res.json()) as { error?: { message?: string } | string };
    const msg = typeof data.error === 'string' ? data.error : data.error?.message || 'Playback command failed.';
    return { ok: false, error: msg };
  } catch {
    return { ok: false, error: 'Playback command failed.' };
  }
}

export async function fetchSyncedLyrics(
  track: string,
  artist: string,
  durationMs: number,
): Promise<{ found: boolean; syncedLyrics: string | null; plainLyrics: string | null; instrumental: boolean; source: string }> {
  if (isTauriRuntime()) {
    const res = await invokeTauri<{
      found: boolean;
      syncedLyrics: string | null;
      plainLyrics: string | null;
      instrumental: boolean;
      source: string;
    }>('fetch_lyrics_native', {
      track,
      artist,
      durationSecs: Math.round(durationMs / 1000),
    });
    if (res) return res;
    return { found: false, syncedLyrics: null, plainLyrics: null, instrumental: false, source: 'LRCLIB' };
  }

  const params = new URLSearchParams({
    track,
    artist,
    duration: String(Math.round(durationMs / 1000)),
  });
  const res = await fetch(`/api/lyrics?${params.toString()}`);
  if (!res.ok) return { found: false, syncedLyrics: null, plainLyrics: null, instrumental: false, source: 'LRCLIB' };
  return (await res.json()) as {
    found: boolean;
    syncedLyrics: string | null;
    plainLyrics: string | null;
    instrumental: boolean;
    source: string;
  };
}
