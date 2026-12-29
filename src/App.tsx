import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AfterglowCinema } from './components/AfterglowCinema';
import { GlassSidebar } from './components/GlassSidebar';
import { HomeView } from './components/HomeView';
import {
  LibraryGridView,
  LocalFilesView,
  RecentsView,
  SearchView,
  TrackTable,
} from './components/LibraryViews';
import { NowPlayingView } from './components/NowPlayingView';
import { PlayerBar } from './components/PlayerBar';
import { SettingsView } from './components/SettingsView';
import { ThemesView } from './components/ThemesView';
import { TopBar } from './components/TopBar';
import { COLOR_THEMES, DEFAULT_SETTINGS, WINDOW_STYLES } from './data/themes';
import type {
  AppSettings,
  CinemaStyle,
  LibraryTab,
  LyricsState,
  NavView,
  SettingsTab,
  SpotifyUser,
  UnifiedAlbum,
  UnifiedArtist,
  UnifiedPlaylist,
  UnifiedTrack,
} from './types/music';
import { audioEngine } from './utils/audioEngine';
import { extractAudioMetadata } from './utils/audioMetadata';
import { extractPaletteFromImage, type ExtractedPalette } from './utils/colorExtract';
import { parseLrc } from './utils/lyrics';
import {
  connectSpotifyDesktop,
  fetchAuthStatus,
  fetchAuthUrl,
  fetchFollowedArtists,
  fetchLikedTracks,
  fetchPlaylistTracks,
  fetchRecentTracks,
  fetchSavedAlbums,
  fetchSpotifyPlayerState,
  fetchSpotifyPlaylists,
  fetchSyncedLyrics,
  isTauriRuntime,
  isTrustedOAuthOrigin,
  logoutSpotify,
  mapSpotifyTrack,
  saveDesktopClientId,
  searchSpotify,
  spotifyPlaybackAction,
} from './utils/spotifyClient';

const SETTINGS_STORAGE_KEY = 'halo.settings.v1';

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [history, setHistory] = useState<NavView[]>(['home']);
  const [historyIdx, setHistoryIdx] = useState(0);
  const [libraryTab, setLibraryTab] = useState<LibraryTab>('playlists');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('general');
  const [afterglowOpen, setAfterglowOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [musicPalette, setMusicPalette] = useState<ExtractedPalette | null>(null);

  // Auth state
  const [authConfigured, setAuthConfigured] = useState(false);
  const [desktopClientId, setDesktopClientId] = useState('');
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [user, setUser] = useState<SpotifyUser | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollRef = useRef<number | null>(null);

  // Library state
  const [playlists, setPlaylists] = useState<UnifiedPlaylist[]>([]);
  const [albums, setAlbums] = useState<UnifiedAlbum[]>([]);
  const [artists, setArtists] = useState<UnifiedArtist[]>([]);
  const [likedTracks, setLikedTracks] = useState<UnifiedTrack[]>([]);
  const [recentTracks, setRecentTracks] = useState<UnifiedTrack[]>([]);
  const [localTracks, setLocalTracks] = useState<UnifiedTrack[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState<UnifiedPlaylist | null>(null);
  const [playlistTracks, setPlaylistTracks] = useState<UnifiedTrack[]>([]);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    tracks: UnifiedTrack[];
    playlists: UnifiedPlaylist[];
    albums: UnifiedAlbum[];
    artists: UnifiedArtist[];
  }>({ tracks: [], playlists: [], albums: [], artists: [] });

  // Playback state
  const [currentTrack, setCurrentTrack] = useState<UnifiedTrack | null>(null);
  const [queue, setQueue] = useState<UnifiedTrack[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progressMs, setProgressMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [volume, setVolume] = useState(82);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<'off' | 'context' | 'track'>('off');
  const [toast, setToast] = useState<string | null>(null);

  // Lyrics state
  const [lyrics, setLyrics] = useState<LyricsState>({
    loading: false,
    found: false,
    synced: [],
    plain: null,
    instrumental: false,
    source: 'LRCLIB',
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const activeView = history[historyIdx] || 'home';

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const navigate = useCallback((view: NavView) => {
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIdx + 1);
      if (sliced[sliced.length - 1] === view) return prev;
      const next = [...sliced, view].slice(-25);
      setHistoryIdx(next.length - 1);
      return next;
    });
  }, [historyIdx]);

  const goBack = useCallback(() => {
    setHistoryIdx((idx) => Math.max(0, idx - 1));
  }, []);

  const goForward = useCallback(() => {
    setHistoryIdx((idx) => Math.min(history.length - 1, idx + 1));
  }, [history.length]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  }, []);

  // Extract dominant palette from current track artwork for dynamic "From the music" mode
  useEffect(() => {
    let cancelled = false;
    if (!currentTrack?.coverUrl) {
      setMusicPalette(null);
      return;
    }
    void extractPaletteFromImage(currentTrack.coverUrl).then((palette) => {
      if (!cancelled) setMusicPalette(palette);
    });
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.coverUrl]);

  // Apply Liquid Glass CSS variables whenever theme / optics / cover palette change
  useEffect(() => {
    const theme = COLOR_THEMES.find((t) => t.id === settings.themeId) || COLOR_THEMES[0];
    const win = WINDOW_STYLES.find((w) => w.id === settings.windowStyleId) || WINDOW_STYLES[0];
    const root = document.documentElement;
    const blurPx = Math.round(win.blur * (0.4 + (settings.refraction / 100) * 0.95));
    const edgeOpacity = Math.max(0.05, Math.min(0.45, (settings.edgeHighlights / 100) * 0.42));
    const radiusPx = Math.round(8 + (settings.roundedCorners / 100) * 20);
    const useMusic = settings.bgMode === 'music' && musicPalette !== null;
    const accent = settings.customAccent || (useMusic ? musicPalette.accent : theme.accent);
    const accentText = settings.customAccent
      ? theme.accentText
      : useMusic
        ? musicPalette.accentText
        : theme.accentText;

    root.style.setProperty('--bg-base', useMusic ? musicPalette.bgBase : theme.bgBase);
    root.style.setProperty('--glow-a', useMusic ? musicPalette.glowA : theme.glowA);
    root.style.setProperty('--glow-b', useMusic ? musicPalette.glowB : theme.glowB);
    root.style.setProperty('--glow-c', useMusic ? musicPalette.glowC : theme.glowC);
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent-text', accentText);
    root.style.setProperty('--glass-bg', win.glassBg);
    root.style.setProperty('--glass-blur', `${blurPx}px`);
    root.style.setProperty('--glass-saturate', String(win.saturate));
    root.style.setProperty('--glass-edge-opacity', String(edgeOpacity));
    root.style.setProperty('--glass-radius', `${radiusPx}px`);
    root.style.setProperty('--glass-radius-sm', `${Math.max(8, radiusPx - 6)}px`);
  }, [
    settings.bgMode,
    settings.themeId,
    settings.windowStyleId,
    settings.customAccent,
    settings.refraction,
    settings.edgeHighlights,
    settings.roundedCorners,
    musicPalette,
  ]);

  // Apply custom CSS hot-reload
  useEffect(() => {
    let styleTag = document.getElementById('halo-custom-css') as HTMLStyleElement | null;
    if (settings.customCssEnabled && settings.customCss.trim()) {
      if (!styleTag) {
        styleTag = document.createElement('style');
        styleTag.id = 'halo-custom-css';
        document.head.appendChild(styleTag);
      }
      styleTag.textContent = settings.customCss;
    } else if (styleTag) {
      styleTag.textContent = '';
    }
  }, [settings.customCssEnabled, settings.customCss]);

  // Sync EQ settings to Web Audio engine
  useEffect(() => {
    audioEngine.setEqualizer(settings.eqEnabled, settings.eqBandsDb, settings.eqPreampDb);
  }, [settings.eqEnabled, settings.eqBandsDb, settings.eqPreampDb]);

  // Sync volume to local audio element
  useEffect(() => {
    audioEngine.setVolume(muted ? 0 : volume / 100);
  }, [volume, muted]);

  // Load Spotify library when connected
  const loadSpotifyLibrary = useCallback(async () => {
    const [pls, liked, recents, albs, arts] = await Promise.all([
      fetchSpotifyPlaylists(),
      fetchLikedTracks(),
      fetchRecentTracks(),
      fetchSavedAlbums(),
      fetchFollowedArtists(),
    ]);
    setPlaylists(pls);
    setLikedTracks(liked);
    setRecentTracks(recents);
    setAlbums(albs);
    setArtists(arts);
  }, []);

  const refreshAuth = useCallback(async () => {
    const status = await fetchAuthStatus();
    setAuthConfigured(status.configured);
    if (typeof status.clientId === 'string') setDesktopClientId(status.clientId);
    setConnected(status.connected);
    setUser(status.user);
    if (status.connected) {
      void loadSpotifyLibrary();
    }
  }, [loadSpotifyLibrary]);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  // Poll Spotify player state when connected and not playing local audio
  useEffect(() => {
    if (!connected) return;
    if (currentTrack?.source === 'local' && isPlaying) return;

    const poll = async () => {
      const state = await fetchSpotifyPlayerState();
      if (!state?.item) return;
      const mapped = mapSpotifyTrack(state.item);
      setCurrentTrack((prev) => (prev?.source === 'local' && isPlaying ? prev : mapped));
      setIsPlaying(Boolean(state.is_playing));
      setProgressMs(state.progress_ms || 0);
      setDurationMs(state.item.duration_ms || 0);
      setShuffle(Boolean(state.shuffle_state));
      if (state.repeat_state) setRepeat(state.repeat_state);
      if (typeof state.device?.volume_percent === 'number') {
        setVolume(state.device.volume_percent);
      }
    };

    void poll();
    const id = window.setInterval(poll, 4500);
    return () => window.clearInterval(id);
  }, [connected, currentTrack?.source, isPlaying]);

  // Listen for OAuth popup messages (strict same-origin + source validation)
  const stopPolling = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setAuthError(null);
        showToast('Spotify connected.');
        void refreshAuth();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setAuthError(event.data.error || 'Spotify sign-in failed.');
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      stopPolling();
    };
  }, [refreshAuth, showToast]);

  const handleSaveDesktopClientId = useCallback(
    async (clientId: string) => {
      setAuthError(null);
      const res = await saveDesktopClientId(clientId);
      if (!res.ok) {
        setAuthError(res.error || 'Could not save Spotify Client ID.');
        return;
      }
      setDesktopClientId(clientId);
      setAuthConfigured(true);
      showToast('Spotify Client ID saved.');
    },
    [showToast],
  );

  const handleConnectSpotify = useCallback(async () => {
    setAuthError(null);
    if (isTauriRuntime()) {
      if (!authConfigured) {
        setSettingsTab('general');
        navigate('settings');
        setAuthError('Enter your public Spotify Client ID below (no secret needed) and click Save ID.');
        return;
      }
      setConnecting(true);
      const res = await connectSpotifyDesktop();
      setConnecting(false);
      if (!res.ok) {
        setAuthError(res.error || 'Spotify sign-in failed.');
        setSettingsTab('general');
        navigate('settings');
        return;
      }
      setConnected(true);
      setUser(res.user);
      showToast('Spotify connected.');
      void loadSpotifyLibrary();
      return;
    }

    if (!authConfigured) {
      setSettingsTab('general');
      navigate('settings');
      setAuthError('Add SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in Settings > Secrets, then reload to sign in.');
      return;
    }

    setConnecting(true);
    const { url, error } = await fetchAuthUrl();
    if (error || !url) {
      setConnecting(false);
      setAuthError(error || 'Could not start Spotify sign-in.');
      setSettingsTab('general');
      navigate('settings');
      return;
    }

    const popup = window.open(url, 'spotify_oauth_popup', 'width=520,height=680');
    if (!popup) {
      setConnecting(false);
      setAuthError('Please allow popups for this site to connect your Spotify account.');
      return;
    }

    popupRef.current = popup;
    stopPolling();
    pollRef.current = window.setInterval(async () => {
      if (!popup.closed) return;
      stopPolling();
      popupRef.current = null;
      setConnecting(false);
      const status = await fetchAuthStatus();
      if (status.connected) {
        setConnected(true);
        setUser(status.user);
        void loadSpotifyLibrary();
      }
    }, 500);
  }, [authConfigured, loadSpotifyLibrary, navigate, showToast]);

  const handleLogoutSpotify = useCallback(async () => {
    await logoutSpotify();
    setConnected(false);
    setUser(null);
    setPlaylists([]);
    setLikedTracks([]);
    setRecentTracks([]);
    setAlbums([]);
    setArtists([]);
    showToast('Signed out of Spotify.');
  }, [showToast]);

  // Real local audio element events
  useEffect(() => {
    const el = audioEngine.element;
    const onTime = () => {
      setProgressMs(el.currentTime * 1000);
    };
    const onMeta = () => {
      if (Number.isFinite(el.duration)) {
        const ms = el.duration * 1000;
        setDurationMs(ms);
        setCurrentTrack((prev) => (prev && prev.source === 'local' ? { ...prev, durationMs: ms } : prev));
      }
    };
    const onEnded = () => {
      if (repeat === 'track') {
        el.currentTime = 0;
        void el.play();
        return;
      }
      if (queue.length > 0 && currentTrack) {
        const idx = queue.findIndex((t) => t.id === currentTrack.id);
        const nextIdx = shuffle
          ? Math.floor(Math.random() * queue.length)
          : idx >= 0 && idx + 1 < queue.length
            ? idx + 1
            : repeat === 'context'
              ? 0
              : -1;
        if (nextIdx >= 0 && queue[nextIdx]?.source === 'local' && queue[nextIdx].localUrl) {
          const next = queue[nextIdx];
          setCurrentTrack(next);
          void audioEngine.loadAndPlay(next.localUrl!);
          setIsPlaying(true);
          return;
        }
      }
      setIsPlaying(false);
    };
    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onMeta);
    el.addEventListener('ended', onEnded);
    return () => {
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onMeta);
      el.removeEventListener('ended', onEnded);
    };
  }, [currentTrack, queue, repeat, shuffle]);

  // Fetch synced lyrics from LRCLIB whenever track changes
  useEffect(() => {
    if (!currentTrack) {
      setLyrics({ loading: false, found: false, synced: [], plain: null, instrumental: false, source: 'LRCLIB' });
      return;
    }
    let cancelled = false;
    setLyrics((prev) => ({ ...prev, loading: true }));
    void fetchSyncedLyrics(currentTrack.title, currentTrack.artist, currentTrack.durationMs || durationMs).then(
      (res) => {
        if (cancelled) return;
        setLyrics({
          loading: false,
          found: res.found,
          synced: res.syncedLyrics ? parseLrc(res.syncedLyrics) : [],
          plain: res.plainLyrics,
          instrumental: res.instrumental,
          source: res.source,
        });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id, currentTrack?.title, currentTrack?.artist]);

  // Debounced search
  useEffect(() => {
    const q = searchQuery.trim();
    if (!connected || !q) {
      setSearchResults({ tracks: [], playlists: [], albums: [], artists: [] });
      return;
    }
    let cancelled = false;
    setSearchLoading(true);
    const timer = window.setTimeout(async () => {
      const res = await searchSpotify(q);
      if (!cancelled) {
        setSearchResults(res);
        setSearchLoading(false);
      }
    }, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, connected]);

  const handlePlayTrack = useCallback(
    async (track: UnifiedTrack, newQueue?: UnifiedTrack[]) => {
      if (newQueue) setQueue(newQueue);
      setCurrentTrack(track);
      setDurationMs(track.durationMs || 0);
      setProgressMs(0);

      if (track.source === 'local' && track.localUrl) {
        try {
          await audioEngine.loadAndPlay(track.localUrl);
          setIsPlaying(true);
        } catch {
          showToast('Could not play this local audio file.');
        }
        return;
      }

      audioEngine.pause();
      if (track.uri) {
        const res = await spotifyPlaybackAction('player/play', 'PUT', { uris: [track.uri] });
        if (res.ok) {
          setIsPlaying(true);
        } else {
          showToast(res.error || 'Open Spotify on a device to start remote playback.');
        }
      }
    },
    [showToast],
  );

  const handleTogglePlay = useCallback(async () => {
    if (!currentTrack) {
      if (localTracks.length > 0) {
        void handlePlayTrack(localTracks[0], localTracks);
      } else if (recentTracks.length > 0) {
        void handlePlayTrack(recentTracks[0], recentTracks);
      } else {
        void handleConnectSpotify();
      }
      return;
    }

    if (currentTrack.source === 'local') {
      if (isPlaying) {
        audioEngine.pause();
        setIsPlaying(false);
      } else {
        await audioEngine.play().catch(() => {});
        setIsPlaying(true);
      }
      return;
    }

    const res = await spotifyPlaybackAction(isPlaying ? 'player/pause' : 'player/play', 'PUT');
    if (res.ok) {
      setIsPlaying(!isPlaying);
    } else {
      showToast(res.error || 'No active Spotify playback device found.');
    }
  }, [currentTrack, handleConnectSpotify, handlePlayTrack, isPlaying, localTracks, recentTracks, showToast]);

  const handleNext = useCallback(async () => {
    if (currentTrack?.source === 'local' && queue.length > 0) {
      const idx = queue.findIndex((t) => t.id === currentTrack.id);
      const nextIdx = shuffle ? Math.floor(Math.random() * queue.length) : (idx + 1) % queue.length;
      void handlePlayTrack(queue[nextIdx], queue);
      return;
    }
    const res = await spotifyPlaybackAction('player/next', 'POST');
    if (!res.ok && res.error) showToast(res.error);
  }, [currentTrack, handlePlayTrack, queue, showToast, shuffle]);

  const handlePrev = useCallback(async () => {
    if (currentTrack?.source === 'local' && queue.length > 0) {
      const idx = queue.findIndex((t) => t.id === currentTrack.id);
      const prevIdx = idx > 0 ? idx - 1 : queue.length - 1;
      void handlePlayTrack(queue[prevIdx], queue);
      return;
    }
    const res = await spotifyPlaybackAction('player/previous', 'POST');
    if (!res.ok && res.error) showToast(res.error);
  }, [currentTrack, handlePlayTrack, queue, showToast]);

  const handleSeek = useCallback(
    async (ms: number) => {
      setProgressMs(ms);
      if (currentTrack?.source === 'local') {
        audioEngine.seek(ms);
      } else if (connected) {
        await spotifyPlaybackAction('player/seek', 'PUT', { position_ms: Math.floor(ms) });
      }
    },
    [connected, currentTrack?.source],
  );

  const handleVolumeChange = useCallback(
    async (vol: number) => {
      setVolume(vol);
      if (vol > 0 && muted) setMuted(false);
      if (connected && currentTrack?.source === 'spotify') {
        await spotifyPlaybackAction('player/volume', 'PUT', { volume_percent: vol });
      }
    },
    [connected, currentTrack?.source, muted],
  );

  const handleToggleShuffle = useCallback(async () => {
    const next = !shuffle;
    setShuffle(next);
    if (connected && currentTrack?.source === 'spotify') {
      await spotifyPlaybackAction('player/shuffle', 'PUT', { state: next });
    }
  }, [connected, currentTrack?.source, shuffle]);

  const handleCycleRepeat = useCallback(async () => {
    const next: 'off' | 'context' | 'track' = repeat === 'off' ? 'context' : repeat === 'context' ? 'track' : 'off';
    setRepeat(next);
    if (connected && currentTrack?.source === 'spotify') {
      await spotifyPlaybackAction('player/repeat', 'PUT', { state: next });
    }
  }, [connected, currentTrack?.source, repeat]);

  const isLiked = useMemo(
    () => Boolean(currentTrack && likedTracks.some((t) => t.id === currentTrack.id)),
    [currentTrack, likedTracks],
  );

  const handleToggleLike = useCallback(async () => {
    if (!currentTrack) return;
    if (currentTrack.source === 'local') {
      setLikedTracks((prev) =>
        prev.some((t) => t.id === currentTrack.id)
          ? prev.filter((t) => t.id !== currentTrack.id)
          : [currentTrack, ...prev],
      );
      return;
    }
    if (!connected) return;
    if (isLiked) {
      const res = await spotifyPlaybackAction(`library/remove?id=${encodeURIComponent(currentTrack.id)}`, 'DELETE');
      if (res.ok) setLikedTracks((prev) => prev.filter((t) => t.id !== currentTrack.id));
    } else {
      const res = await spotifyPlaybackAction('library/save', 'PUT', { id: currentTrack.id });
      if (res.ok) setLikedTracks((prev) => [currentTrack, ...prev]);
    }
  }, [connected, currentTrack, isLiked]);

  const importAudioFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const addedEntries: Array<{ file: File; track: UnifiedTrack }> = [];
      Array.from(files).forEach((file) => {
        if (!file.type.startsWith('audio/') && !/\.(mp3|flac|wav|m4a|ogg|opus|aac)$/i.test(file.name)) return;
        const ext = file.name.split('.').pop()?.toLowerCase() || 'audio';
        const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
        const parts = cleanTitle.split(' - ');
        const url = URL.createObjectURL(file);
        addedEntries.push({
          file,
          track: {
            id: `local-${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: parts.length > 1 ? parts.slice(1).join(' - ') : cleanTitle,
            artist: parts.length > 1 ? parts[0] : 'Local file',
            album: ext.toUpperCase(),
            durationMs: 0,
            source: 'local',
            localUrl: url,
            fileFormat: ext,
            fileSizeBytes: file.size,
          },
        });
      });

      if (addedEntries.length === 0) {
        showToast('No supported audio files found (MP3, FLAC, WAV, M4A, OGG).');
        return;
      }

      const added = addedEntries.map((e) => e.track);
      setLocalTracks((prev) => [...added, ...prev]);
      showToast(`Added ${added.length} local audio track${added.length > 1 ? 's' : ''}.`);
      navigate('local');
      if (!currentTrack) {
        void handlePlayTrack(added[0], [...added, ...localTracks]);
      }

      // Extract embedded cover art & tags sequentially to keep peak RAM minimal
      void (async () => {
        for (const { file, track } of addedEntries) {
          const meta = await extractAudioMetadata(file);
          if (!meta.coverUrl && !meta.title && !meta.artist && !meta.album) continue;
          const patch: Partial<UnifiedTrack> = {};
          if (meta.coverUrl) patch.coverUrl = meta.coverUrl;
          if (meta.title) patch.title = meta.title;
          if (meta.artist) patch.artist = meta.artist;
          if (meta.album) patch.album = meta.album;

          setLocalTracks((prev) => prev.map((t) => (t.id === track.id ? { ...t, ...patch } : t)));
          setQueue((prev) => prev.map((t) => (t.id === track.id ? { ...t, ...patch } : t)));
          setCurrentTrack((prev) => (prev?.id === track.id ? { ...prev, ...patch } : prev));
        }
      })();
    },
    [currentTrack, handlePlayTrack, localTracks, navigate, showToast],
  );

  const handleOpenPlaylist = useCallback(
    async (playlist: UnifiedPlaylist) => {
      setSelectedPlaylist(playlist);
      setPlaylistTracks([]);
      navigate('playlist');
      const items = await fetchPlaylistTracks(playlist.id);
      setPlaylistTracks(items);
    },
    [navigate],
  );

  const handleSurpriseMe = useCallback(() => {
    const pool = [...likedTracks, ...recentTracks, ...localTracks];
    if (pool.length === 0) {
      showToast('Connect Spotify or add local audio files first.');
      return;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    void handlePlayTrack(pick, pool);
  }, [handlePlayTrack, likedTracks, localTracks, recentTracks, showToast]);

  // Global keyboard shortcuts (OS-aware)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.tagName === 'SELECT';

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        navigate('search');
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setSettingsTab('equalizer');
        navigate('settings');
        return;
      }
      if (e.key === 'Escape') {
        if (afterglowOpen) setAfterglowOpen(false);
        return;
      }
      if (isInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        void handleTogglePlay();
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((v) => !v);
      } else if (e.key.toLowerCase() === 'f') {
        setAfterglowOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'ArrowRight') {
        void handleNext();
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'ArrowLeft') {
        void handlePrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [afterglowOpen, handleNext, handlePrev, handleTogglePlay, navigate]);

  return (
    <div
      className={`h-full w-full flex flex-col relative overflow-hidden ${settings.reduceMotion ? 'reduce-motion' : ''}`}
      style={{ backgroundColor: 'var(--bg-base)' }}
    >
      {/* Ambient Liquid Glass multi-orb background */}
      <div
        className="fixed inset-[-20%] pointer-events-none animate-slow-drift"
        style={{
          background:
            'radial-gradient(45% 45% at 18% 22%, var(--glow-a) 0%, transparent 65%), radial-gradient(45% 45% at 84% 25%, var(--glow-b) 0%, transparent 65%), radial-gradient(50% 50% at 52% 88%, var(--glow-c) 0%, transparent 68%)',
          opacity: 0.72,
        }}
      />

      {/* Hidden local file/folder inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.flac,.wav,.m4a,.ogg,.opus,.aac"
        className="hidden"
        onChange={(e) => {
          importAudioFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.flac,.wav,.m4a,.ogg,.opus,.aac"
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          importAudioFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Main app layout */}
      <div className="relative z-10 flex flex-1 min-h-0 overflow-hidden">
        <GlassSidebar
          activeView={activeView}
          libraryTab={libraryTab}
          playlists={playlists}
          localCount={localTracks.length}
          likedCount={likedTracks.length}
          connected={connected}
          collapsed={sidebarCollapsed}
          activePlaylistId={selectedPlaylist?.id ?? null}
          onNavigate={navigate}
          onLibraryTabChange={setLibraryTab}
          onOpenPlaylist={handleOpenPlaylist}
          onConnectSpotify={handleConnectSpotify}
          onImportLocal={() => fileInputRef.current?.click()}
        />

        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          <TopBar
            activeView={activeView}
            searchQuery={searchQuery}
            canGoBack={historyIdx > 0}
            canGoForward={historyIdx < history.length - 1}
            sidebarCollapsed={sidebarCollapsed}
            user={user}
            connected={connected}
            onToggleSidebar={() => setSidebarCollapsed((v) => !v)}
            onBack={goBack}
            onForward={goForward}
            onHome={() => navigate('home')}
            onSearchChange={(q) => {
              setSearchQuery(q);
              if (activeView !== 'search') navigate('search');
            }}
            onSearchFocus={() => navigate('search')}
            onOpenAccount={() => {
              setSettingsTab('general');
              navigate('settings');
            }}
            onOpenAfterglow={() => setAfterglowOpen(true)}
          />

          <main className="flex-1 min-h-0 overflow-y-auto glass-scroll px-4 pt-1 pb-24">
            {activeView === 'home' && (
              <HomeView
                user={user}
                connected={connected}
                configured={authConfigured}
                connecting={connecting}
                currentTrack={currentTrack}
                isPlaying={isPlaying}
                liked={isLiked}
                playlists={playlists}
                albums={albums}
                recentTracks={recentTracks}
                localTracks={localTracks}
                onConnectSpotify={handleConnectSpotify}
                onTogglePlay={handleTogglePlay}
                onToggleLike={handleToggleLike}
                onSurpriseMe={handleSurpriseMe}
                onOpenAfterglow={() => setAfterglowOpen(true)}
                onPlayTrack={handlePlayTrack}
                onOpenPlaylist={handleOpenPlaylist}
                onNavigate={navigate}
                onImportLocal={() => fileInputRef.current?.click()}
              />
            )}

            {activeView === 'search' && (
              <SearchView
                query={searchQuery}
                connected={connected}
                loading={searchLoading}
                results={searchResults}
                localTracks={localTracks}
                currentTrackId={currentTrack?.id}
                onQueryChange={setSearchQuery}
                onPlayTrack={handlePlayTrack}
                onOpenPlaylist={handleOpenPlaylist}
                onConnectSpotify={handleConnectSpotify}
              />
            )}

            {activeView === 'liked' && (
              <div className="space-y-5 pb-8 animate-fade-slide-in">
                <h1 className="font-display text-[32px] font-bold text-[var(--text-main)]">Liked Songs</h1>
                <TrackTable
                  tracks={likedTracks}
                  currentTrackId={currentTrack?.id}
                  emptyTitle={connected ? 'No liked songs yet' : 'Connect Spotify for Liked Songs'}
                  emptyBody={
                    connected
                      ? 'Save songs on Spotify and they will appear here automatically.'
                      : 'Sign in with your Spotify account to view and play your saved tracks.'
                  }
                  emptyActionLabel={!connected ? 'Connect Spotify' : undefined}
                  onEmptyAction={!connected ? handleConnectSpotify : undefined}
                  onPlayTrack={handlePlayTrack}
                />
              </div>
            )}

            {activeView === 'recents' && (
              <RecentsView
                tracks={recentTracks}
                currentTrackId={currentTrack?.id}
                connected={connected}
                onPlayTrack={handlePlayTrack}
                onConnectSpotify={handleConnectSpotify}
              />
            )}

            {activeView === 'local' && (
              <LocalFilesView
                localTracks={localTracks}
                currentTrackId={currentTrack?.id}
                onImportFiles={() => fileInputRef.current?.click()}
                onImportFolder={() => folderInputRef.current?.click()}
                onDropFiles={importAudioFiles}
                onPlayTrack={handlePlayTrack}
                onRemoveLocal={(id) => {
                  setLocalTracks((prev) => {
                    const target = prev.find((t) => t.id === id);
                    if (target?.localUrl?.startsWith('blob:')) URL.revokeObjectURL(target.localUrl);
                    if (target?.coverUrl?.startsWith('blob:')) URL.revokeObjectURL(target.coverUrl);
                    return prev.filter((t) => t.id !== id);
                  });
                }}
              />
            )}

            {activeView === 'library' && (
              <LibraryGridView
                tab={libraryTab}
                playlists={playlists}
                albums={albums}
                artists={artists}
                likedCount={likedTracks.length}
                connected={connected}
                onTabChange={setLibraryTab}
                onOpenPlaylist={handleOpenPlaylist}
                onOpenLiked={() => navigate('liked')}
                onConnectSpotify={handleConnectSpotify}
              />
            )}

            {activeView === 'playlist' && selectedPlaylist && (
              <div className="space-y-5 pb-8 animate-fade-slide-in">
                <div className="glass-panel p-6 flex flex-col sm:flex-row items-start sm:items-end gap-5">
                  {selectedPlaylist.coverUrl && (
                    <img
                      src={selectedPlaylist.coverUrl}
                      alt={selectedPlaylist.name}
                      referrerPolicy="no-referrer"
                      className="w-32 h-32 rounded-2xl object-cover shadow-xl"
                    />
                  )}
                  <div className="space-y-1.5 min-w-0">
                    <div className="text-[12px] text-[var(--text-subtle)]">Playlist · {selectedPlaylist.owner}</div>
                    <h1 className="font-display text-[32px] font-bold text-[var(--text-main)] truncate">
                      {selectedPlaylist.name}
                    </h1>
                    {selectedPlaylist.description && (
                      <p className="text-[13px] text-[var(--text-muted)] line-clamp-2">{selectedPlaylist.description}</p>
                    )}
                  </div>
                </div>
                <TrackTable
                  tracks={playlistTracks}
                  currentTrackId={currentTrack?.id}
                  emptyTitle="Loading playlist tracks..."
                  emptyBody="Tracks from this Spotify playlist will appear here momentarily."
                  onPlayTrack={handlePlayTrack}
                />
              </div>
            )}

            {activeView === 'themes' && (
              <ThemesView settings={settings} onUpdate={updateSettings} />
            )}

            {activeView === 'settings' && (
              <SettingsView
                activeTab={settingsTab}
                settings={settings}
                user={user}
                connected={connected}
                configured={authConfigured}
                connecting={connecting}
                authError={authError}
                volume={volume}
                repeat={repeat}
                onTabChange={setSettingsTab}
                onUpdate={updateSettings}
                onVolumeChange={handleVolumeChange}
                onSetRepeat={async (rep) => {
                  setRepeat(rep);
                  if (connected && currentTrack?.source === 'spotify') {
                    await spotifyPlaybackAction('player/repeat', 'PUT', { state: rep });
                  }
                }}
                onConnectSpotify={handleConnectSpotify}
                onLogoutSpotify={handleLogoutSpotify}
                desktopClientId={desktopClientId}
                onSaveClientId={handleSaveDesktopClientId}
              />
            )}

          </main>
        </div>
      </div>

      {/* Full-window Overglow Now Playing stage */}
      {activeView === 'nowplaying' && !afterglowOpen && (
        <NowPlayingView
          currentTrack={currentTrack}
          sourceLabel={
            selectedPlaylist?.name ||
            (currentTrack?.source === 'local' ? 'Local files' : connected ? 'Spotify' : 'Your library')
          }
          queue={queue.length > 0 ? queue : localTracks.length > 0 ? localTracks : recentTracks}
          isPlaying={isPlaying}
          progressMs={progressMs}
          durationMs={durationMs}
          volume={volume}
          muted={muted}
          shuffle={shuffle}
          repeat={repeat}
          liked={isLiked}
          lyrics={lyrics}
          settings={settings}
          onUpdateSettings={updateSettings}
          onTogglePlay={handleTogglePlay}
          onPrev={handlePrev}
          onNext={handleNext}
          onSeek={handleSeek}
          onVolumeChange={handleVolumeChange}
          onToggleMute={() => setMuted((v) => !v)}
          onToggleShuffle={handleToggleShuffle}
          onCycleRepeat={handleCycleRepeat}
          onToggleLike={handleToggleLike}
          onPlayFromQueue={(t) => void handlePlayTrack(t, queue)}
          onOpenAfterglow={(style?: CinemaStyle) => {
            if (style) updateSettings({ cinemaStyle: style });
            setAfterglowOpen(true);
          }}
          onClose={goBack}
        />
      )}

      {/* Bottom floating player dock (hidden inside Now Playing & Afterglow) */}
      {activeView !== 'nowplaying' && !afterglowOpen && (
        <PlayerBar
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          progressMs={progressMs}
          durationMs={durationMs}
          volume={volume}
          muted={muted}
          shuffle={shuffle}
          repeat={repeat}
          liked={isLiked}
          eqActive={settings.eqEnabled}
          sidebarCollapsed={sidebarCollapsed}
          onTogglePlay={handleTogglePlay}
          onPrev={handlePrev}
          onNext={handleNext}
          onSeek={handleSeek}
          onVolumeChange={handleVolumeChange}
          onToggleMute={() => setMuted((v) => !v)}
          onToggleShuffle={handleToggleShuffle}
          onCycleRepeat={handleCycleRepeat}
          onToggleLike={handleToggleLike}
          onOpenNowPlaying={() => navigate('nowplaying')}
          onOpenAfterglow={() => setAfterglowOpen(true)}
          onOpenEqualizer={() => {
            setSettingsTab('equalizer');
            navigate('settings');
          }}
          onOpenDesktopTab={() => {
            setSettingsTab('desktop');
            navigate('settings');
          }}
          onOpenQueue={() => navigate('nowplaying')}
        />
      )}

      {/* Fullscreen Afterglow Cinema overlay */}
      {afterglowOpen && (
        <AfterglowCinema
          currentTrack={currentTrack}
          queue={queue.length > 0 ? queue : localTracks.length > 0 ? localTracks : recentTracks}
          isPlaying={isPlaying}
          progressMs={progressMs}
          durationMs={durationMs}
          shuffle={shuffle}
          repeat={repeat}
          liked={isLiked}
          lyrics={lyrics}
          settings={settings}
          onUpdateSettings={updateSettings}
          onTogglePlay={handleTogglePlay}
          onPrev={handlePrev}
          onNext={handleNext}
          onSeek={handleSeek}
          onToggleShuffle={handleToggleShuffle}
          onCycleRepeat={handleCycleRepeat}
          onToggleLike={handleToggleLike}
          onClose={() => setAfterglowOpen(false)}
        />
      )}

      {/* Subtle glass toast notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full glass-dock text-[13px] font-medium text-[var(--text-main)] animate-fade-slide-in pointer-events-none"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
