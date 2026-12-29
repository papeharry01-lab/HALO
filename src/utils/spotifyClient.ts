import type { SpotifyUser, UnifiedAlbum, UnifiedArtist, UnifiedPlaylist, UnifiedTrack } from '../types/music';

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

export interface AuthStatusResponse {
  configured: boolean;
  connected: boolean;
  user: SpotifyUser | null;
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  const res = await fetch('/api/auth/status', { credentials: 'include' });
  if (!res.ok) return { configured: false, connected: false, user: null };
  return (await res.json()) as AuthStatusResponse;
}

export async function fetchAuthUrl(): Promise<{ url?: string; error?: string }> {
  const res = await fetch('/api/auth/url', { credentials: 'include' });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok) return { error: data.error || 'Could not start Spotify sign-in.' };
  return data;
}

export async function logoutSpotify(): Promise<void> {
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

export async function fetchSpotifyPlaylists(): Promise<UnifiedPlaylist[]> {
  const res = await fetch('/api/spotify/playlists', { credentials: 'include' });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      name: string;
      description?: string;
      uri?: string;
      owner?: { display_name?: string };
      images?: Array<{ url: string }>;
      tracks?: { total?: number };
    }>;
  };
  return (data.items || []).map((p) => ({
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
  const res = await fetch(`/api/spotify/playlists/${encodeURIComponent(playlistId)}/tracks`, {
    credentials: 'include',
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    items?: Array<{ added_at?: string; track?: RawSpotifyTrack | null }>;
  };
  return (data.items || [])
    .filter((i): i is { added_at?: string; track: RawSpotifyTrack } => Boolean(i.track?.id))
    .map((i) => mapSpotifyTrack(i.track, { addedAt: i.added_at }));
}

export async function fetchLikedTracks(): Promise<UnifiedTrack[]> {
  const res = await fetch('/api/spotify/liked', { credentials: 'include' });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    items?: Array<{ added_at?: string; track?: RawSpotifyTrack }>;
  };
  return (data.items || [])
    .filter((i): i is { added_at?: string; track: RawSpotifyTrack } => Boolean(i.track?.id))
    .map((i) => mapSpotifyTrack(i.track, { addedAt: i.added_at }));
}

export async function fetchRecentTracks(): Promise<UnifiedTrack[]> {
  const res = await fetch('/api/spotify/recent', { credentials: 'include' });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    items?: Array<{ played_at?: string; track?: RawSpotifyTrack }>;
  };
  return (data.items || [])
    .filter((i): i is { played_at?: string; track: RawSpotifyTrack } => Boolean(i.track?.id))
    .map((i) => mapSpotifyTrack(i.track, { playedAt: i.played_at }));
}

export async function fetchSavedAlbums(): Promise<UnifiedAlbum[]> {
  const res = await fetch('/api/spotify/albums', { credentials: 'include' });
  if (!res.ok) return [];
  const data = (await res.json()) as {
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
  };
  return (data.items || [])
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
  const res = await fetch('/api/spotify/artists', { credentials: 'include' });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    artists?: {
      items?: Array<{
        id: string;
        name: string;
        images?: Array<{ url: string }>;
        followers?: { total?: number };
        genres?: string[];
      }>;
    };
  };
  return (data.artists?.items || []).map((a) => ({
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
  const res = await fetch(`/api/spotify/search?q=${encodeURIComponent(query)}`, {
    credentials: 'include',
  });
  if (!res.ok) return { tracks: [], playlists: [], albums: [], artists: [] };
  const data = (await res.json()) as {
    tracks?: { items?: RawSpotifyTrack[] };
    playlists?: { items?: Array<{ id: string; name: string; uri?: string; owner?: { display_name?: string }; images?: Array<{ url: string }>; tracks?: { total?: number } } | null> };
    albums?: { items?: Array<{ id: string; name: string; uri?: string; release_date?: string; artists?: Array<{ name: string }>; images?: Array<{ url: string }> }> };
    artists?: { items?: Array<{ id: string; name: string; images?: Array<{ url: string }>; followers?: { total?: number }; genres?: string[] }> };
  };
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
  const res = await fetch('/api/spotify/player', { credentials: 'include' });
  if (res.status === 204 || !res.ok) return null;
  return (await res.json()) as {
    is_playing?: boolean;
    progress_ms?: number;
    shuffle_state?: boolean;
    repeat_state?: 'off' | 'context' | 'track';
    item?: RawSpotifyTrack;
    device?: { id?: string; name?: string; volume_percent?: number; type?: string };
  };
}

export async function fetchSpotifyDevices() {
  const res = await fetch('/api/spotify/devices', { credentials: 'include' });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    devices?: Array<{ id: string; name: string; type: string; is_active: boolean; volume_percent?: number }>;
  };
  return data.devices || [];
}

export async function spotifyPlaybackAction(
  endpoint: string,
  method: 'PUT' | 'POST' | 'DELETE',
  body?: Record<string, unknown>,
): Promise<{ ok: boolean; error?: string }> {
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
