import { useMemo, useState } from 'react';
import {
  Clock,
  FolderOpen,
  Heart,
  Music2,
  Play,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { BROWSE_GENRES } from '../data/themes';
import {
  BROWSE_BANNER_IMG,
  type LibraryTab,
  type UnifiedAlbum,
  type UnifiedArtist,
  type UnifiedPlaylist,
  type UnifiedTrack,
} from '../types/music';
import { formatTime } from '../utils/lyrics';

interface TrackTableProps {
  tracks: UnifiedTrack[];
  currentTrackId?: string;
  emptyTitle: string;
  emptyBody: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  onPlayTrack: (track: UnifiedTrack, queue: UnifiedTrack[]) => void;
  onRemoveLocal?: (id: string) => void;
}

export function TrackTable({
  tracks,
  currentTrackId,
  emptyTitle,
  emptyBody,
  emptyActionLabel,
  onEmptyAction,
  onPlayTrack,
  onRemoveLocal,
}: TrackTableProps) {
  if (tracks.length === 0) {
    return (
      <div className="glass-panel p-10 flex flex-col items-center justify-center text-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-white/8 flex items-center justify-center">
          <Music2 className="w-6 h-6 text-[var(--accent)]" />
        </div>
        <h3 className="font-display text-[18px] font-semibold text-[var(--text-main)]">{emptyTitle}</h3>
        <p className="text-[13.5px] text-[var(--text-muted)] max-w-md leading-relaxed">{emptyBody}</p>
        {emptyActionLabel && onEmptyAction && (
          <button
            type="button"
            onClick={onEmptyAction}
            className="mt-2 h-9 px-5 rounded-full font-semibold text-[13px] cursor-pointer transition-transform hover:scale-[1.02]"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            {emptyActionLabel}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="glass-panel overflow-hidden">
      <div className="grid grid-cols-[36px_1.8fr_1.1fr_80px] gap-3 px-4 py-2.5 text-[12px] text-[var(--text-subtle)] border-b border-white/8">
        <span className="text-center">#</span>
        <span>Title</span>
        <span className="hidden sm:block">Album</span>
        <span className="text-right">Time</span>
      </div>
      <div className="divide-y divide-white/[0.04]">
        {tracks.map((tr, idx) => {
          const active = tr.id === currentTrackId;
          return (
            <div
              key={`${tr.id}-${idx}`}
              onClick={() => onPlayTrack(tr, tracks)}
              className={`grid grid-cols-[36px_1.8fr_1.1fr_80px] gap-3 px-4 py-2.5 items-center text-[13px] cursor-pointer transition-colors group ${
                active ? 'bg-white/10' : 'hover:bg-white/[0.06]'
              }`}
            >
              <span className="text-center font-mono-tabular text-[12px] text-[var(--text-subtle)]">
                <span className="group-hover:hidden">{active ? '▶' : idx + 1}</span>
                <Play className="w-3.5 h-3.5 mx-auto hidden group-hover:block text-[var(--accent)] fill-current" />
              </span>
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg overflow-hidden bg-white/8 shrink-0 flex items-center justify-center">
                  {tr.coverUrl ? (
                    <img
                      src={tr.coverUrl}
                      alt={tr.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Music2 className="w-4 h-4 text-[var(--text-subtle)]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className={`font-medium truncate ${active ? 'text-[var(--accent)]' : 'text-[var(--text-main)]'}`}>
                    {tr.title}
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)] truncate">{tr.artist}</div>
                </div>
              </div>
              <span className="hidden sm:block text-[12.5px] text-[var(--text-muted)] truncate">
                {tr.album || (tr.source === 'local' ? tr.fileFormat?.toUpperCase() || 'Local' : 'Single')}
              </span>
              <div className="flex items-center justify-end gap-2">
                {onRemoveLocal && tr.source === 'local' && (
                  <button
                    type="button"
                    aria-label={`Remove ${tr.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveLocal(tr.id);
                    }}
                    className="p-1 rounded-md text-[var(--text-subtle)] hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <span className="font-mono-tabular text-[12px] text-[var(--text-subtle)]">
                  {formatTime(tr.durationMs)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface SearchViewProps {
  query: string;
  connected: boolean;
  loading: boolean;
  results: {
    tracks: UnifiedTrack[];
    playlists: UnifiedPlaylist[];
    albums: UnifiedAlbum[];
    artists: UnifiedArtist[];
  };
  localTracks: UnifiedTrack[];
  currentTrackId?: string;
  onQueryChange: (q: string) => void;
  onPlayTrack: (track: UnifiedTrack, queue: UnifiedTrack[]) => void;
  onOpenPlaylist: (pl: UnifiedPlaylist) => void;
  onConnectSpotify: () => void;
}

export function SearchView({
  query,
  connected,
  loading,
  results,
  localTracks,
  currentTrackId,
  onQueryChange,
  onPlayTrack,
  onOpenPlaylist,
  onConnectSpotify,
}: SearchViewProps) {
  const localMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return localTracks.filter(
      (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q) || t.album.toLowerCase().includes(q),
    );
  }, [query, localTracks]);

  const hasQuery = query.trim().length > 0;

  return (
    <div className="space-y-6 pb-8 animate-fade-slide-in">
      {!hasQuery ? (
        <>
          <div className="glass-panel relative overflow-hidden p-6 md:p-8 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 min-h-[164px]">
            <img
              src={BROWSE_BANNER_IMG}
              alt="Browse soundscapes"
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/15" />
            <div className="relative z-10 space-y-1.5">
              <h1 className="font-display text-[30px] font-bold text-white">Browse</h1>
              <p className="text-[13.5px] text-white/75">
                {connected
                  ? 'Explore genres, artists, and your Spotify catalog.'
                  : 'Connect Spotify to search the full catalog, or search your local files right away.'}
              </p>
            </div>
            {!connected && (
              <button
                type="button"
                onClick={onConnectSpotify}
                className="relative z-10 h-9 px-5 rounded-full text-[13px] font-semibold cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                Connect Spotify
              </button>
            )}
          </div>

          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {BROWSE_GENRES.map((genre) => (
              <button
                key={genre.title}
                type="button"
                onClick={() => onQueryChange(genre.title)}
                className="h-[104px] rounded-2xl p-4 text-left relative overflow-hidden cursor-pointer group transition-transform hover:scale-[1.015] active:scale-[0.985]"
                style={{
                  background: `linear-gradient(135deg, ${genre.colorA} 0%, ${genre.colorB} 100%)`,
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22)',
                }}
              >
                <span className="font-display text-[19px] font-bold text-white drop-shadow-sm">
                  {genre.title}
                </span>
                <div className="absolute -right-4 -bottom-4 w-20 h-20 rounded-full bg-white/15 blur-xl group-hover:scale-125 transition-transform" />
              </button>
            ))}
          </section>
        </>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-[24px] font-bold text-[var(--text-main)]">
              Results for &ldquo;{query}&rdquo;
            </h1>
            {loading && (
              <span className="text-[12.5px] text-[var(--text-muted)] flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                Searching...
              </span>
            )}
          </div>

          {localMatches.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-[15px] font-semibold text-[var(--text-main)]">Local audio matches</h2>
              <TrackTable
                tracks={localMatches}
                currentTrackId={currentTrackId}
                emptyTitle=""
                emptyBody=""
                onPlayTrack={onPlayTrack}
              />
            </div>
          )}

          {connected ? (
            <>
              {results.tracks.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-[15px] font-semibold text-[var(--text-main)]">Songs</h2>
                  <TrackTable
                    tracks={results.tracks}
                    currentTrackId={currentTrackId}
                    emptyTitle=""
                    emptyBody=""
                    onPlayTrack={onPlayTrack}
                  />
                </div>
              )}

              {results.playlists.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-[15px] font-semibold text-[var(--text-main)]">Playlists</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                    {results.playlists.slice(0, 10).map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => onOpenPlaylist(pl)}
                        className="glass-surface p-3 text-left hover:bg-white/10 transition-colors cursor-pointer group"
                      >
                        <div className="aspect-square rounded-xl overflow-hidden bg-white/8 mb-2.5">
                          {pl.coverUrl ? (
                            <img
                              src={pl.coverUrl}
                              alt={pl.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Music2 className="w-7 h-7 text-[var(--text-subtle)]" />
                            </div>
                          )}
                        </div>
                        <div className="text-[13.5px] font-semibold text-[var(--text-main)] truncate">{pl.name}</div>
                        <div className="text-[11.5px] text-[var(--text-muted)] truncate">{pl.owner}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!loading && results.tracks.length === 0 && results.playlists.length === 0 && localMatches.length === 0 && (
                <div className="glass-panel p-10 text-center space-y-2">
                  <Search className="w-6 h-6 mx-auto text-[var(--text-subtle)]" />
                  <p className="text-[14px] text-[var(--text-muted)]">No matches found for &ldquo;{query}&rdquo;.</p>
                </div>
              )}
            </>
          ) : (
            localMatches.length === 0 && (
              <div className="glass-panel p-10 text-center space-y-3">
                <p className="text-[14px] text-[var(--text-muted)]">
                  Connect your Spotify account to search Spotify songs, albums, and playlists.
                </p>
                <button
                  type="button"
                  onClick={onConnectSpotify}
                  className="h-9 px-5 rounded-full text-[13px] font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                >
                  Connect Spotify
                </button>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

interface LocalFilesViewProps {
  localTracks: UnifiedTrack[];
  currentTrackId?: string;
  onImportFiles: () => void;
  onImportFolder: () => void;
  onDropFiles: (files: FileList) => void;
  onPlayTrack: (track: UnifiedTrack, queue: UnifiedTrack[]) => void;
  onRemoveLocal: (id: string) => void;
}

export function LocalFilesView({
  localTracks,
  currentTrackId,
  onImportFiles,
  onImportFolder,
  onDropFiles,
  onPlayTrack,
  onRemoveLocal,
}: LocalFilesViewProps) {
  const [dragging, setDragging] = useState(false);

  return (
    <div
      className="space-y-5 pb-8 animate-fade-slide-in"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files?.length) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] font-bold text-[var(--text-main)]">Local files</h1>
          <p className="text-[13.5px] text-[var(--text-muted)]">
            Lossless playback directly through Halo&rsquo;s 10-band Web Audio equalizer &amp; spectrum analyzer.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onImportFolder}
            className="h-9 px-4 rounded-full glass-btn text-[13px] font-medium text-[var(--text-main)] flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <FolderOpen className="w-4 h-4 text-[var(--accent)]" />
            <span>Add folder</span>
          </button>
          <button
            type="button"
            onClick={onImportFiles}
            className="h-9 px-4 rounded-full text-[13px] font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <Upload className="w-4 h-4" />
            <span>Add audio files</span>
          </button>
        </div>
      </div>

      {dragging && (
        <div className="glass-panel border-2 border-dashed border-[var(--accent)] p-10 text-center">
          <p className="font-display text-[18px] font-semibold text-[var(--accent)]">
            Drop MP3, FLAC, WAV, M4A, or OGG files to play immediately
          </p>
        </div>
      )}

      <TrackTable
        tracks={localTracks}
        currentTrackId={currentTrackId}
        emptyTitle="No local tracks imported yet"
        emptyBody="Drag and drop audio files anywhere here, or select a music folder from your computer. In the Rust Tauri desktop build, native folder scanning indexes thousands of tracks with minimal RAM."
        emptyActionLabel="Select audio files"
        onEmptyAction={onImportFiles}
        onPlayTrack={onPlayTrack}
        onRemoveLocal={onRemoveLocal}
      />
    </div>
  );
}

interface LibraryGridViewProps {
  tab: LibraryTab;
  playlists: UnifiedPlaylist[];
  albums: UnifiedAlbum[];
  artists: UnifiedArtist[];
  likedCount: number;
  connected: boolean;
  onTabChange: (tab: LibraryTab) => void;
  onOpenPlaylist: (pl: UnifiedPlaylist) => void;
  onOpenLiked: () => void;
  onConnectSpotify: () => void;
}

export function LibraryGridView({
  tab,
  playlists,
  albums,
  artists,
  likedCount,
  connected,
  onTabChange,
  onOpenPlaylist,
  onOpenLiked,
  onConnectSpotify,
}: LibraryGridViewProps) {
  return (
    <div className="space-y-5 pb-8 animate-fade-slide-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-[32px] font-bold text-[var(--text-main)]">Library</h1>
        <div className="flex items-center gap-1 p-1 rounded-full glass-surface">
          {(['playlists', 'albums', 'artists'] as LibraryTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onTabChange(t)}
              className={`px-4 py-1.5 rounded-full text-[13px] font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                tab === t
                  ? 'bg-white/16 text-[var(--text-main)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {!connected ? (
        <div className="glass-panel p-12 text-center space-y-3">
          <Heart className="w-8 h-8 mx-auto text-[var(--accent)]" />
          <h3 className="font-display text-[20px] font-semibold text-[var(--text-main)]">
            Connect your Spotify library
          </h3>
          <p className="text-[13.5px] text-[var(--text-muted)] max-w-md mx-auto">
            Sign in with your Spotify account to sync playlists, saved albums, followed artists, and liked songs directly into Halo.
          </p>
          <button
            type="button"
            onClick={onConnectSpotify}
            className="mt-2 h-10 px-6 rounded-full font-semibold text-[13.5px] cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            Connect Spotify
          </button>
        </div>
      ) : tab === 'playlists' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          <button
            type="button"
            onClick={onOpenLiked}
            className="glass-surface p-3.5 text-left hover:bg-white/10 transition-colors cursor-pointer group"
          >
            <div
              className="aspect-square rounded-xl mb-3 flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #6338e8 0%, #c084fc 100%)' }}
            >
              <Heart className="w-12 h-12 text-white fill-white/90 group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-[14px] font-semibold text-[var(--text-main)] truncate">Liked Songs</div>
            <div className="text-[12px] text-[var(--text-muted)] tabular-nums">{likedCount} songs</div>
          </button>

          {playlists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onOpenPlaylist(pl)}
              className="glass-surface p-3.5 text-left hover:bg-white/10 transition-colors cursor-pointer group"
            >
              <div className="aspect-square rounded-xl overflow-hidden bg-white/8 mb-3">
                {pl.coverUrl ? (
                  <img
                    src={pl.coverUrl}
                    alt={pl.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Music2 className="w-8 h-8 text-[var(--text-subtle)]" />
                  </div>
                )}
              </div>
              <div className="text-[14px] font-semibold text-[var(--text-main)] truncate">{pl.name}</div>
              <div className="text-[12px] text-[var(--text-muted)] truncate">
                Playlist · {pl.owner}
              </div>
            </button>
          ))}
        </div>
      ) : tab === 'albums' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {albums.map((al) => (
            <div key={al.id} className="glass-surface p-3.5">
              <div className="aspect-square rounded-xl overflow-hidden bg-white/8 mb-3">
                {al.coverUrl ? (
                  <img src={al.coverUrl} alt={al.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Music2 className="w-8 h-8 text-[var(--text-subtle)]" />
                  </div>
                )}
              </div>
              <div className="text-[14px] font-semibold text-[var(--text-main)] truncate">{al.name}</div>
              <div className="text-[12px] text-[var(--text-muted)] truncate">
                {al.artist}
                {al.releaseYear ? ` · ${al.releaseYear}` : ''}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {artists.map((ar) => (
            <div key={ar.id} className="glass-surface p-4 text-center">
              <div className="aspect-square rounded-full overflow-hidden bg-white/8 mb-3 mx-auto max-w-[160px]">
                {ar.imageUrl ? (
                  <img src={ar.imageUrl} alt={ar.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Music2 className="w-8 h-8 text-[var(--text-subtle)]" />
                  </div>
                )}
              </div>
              <div className="text-[14px] font-semibold text-[var(--text-main)] truncate">{ar.name}</div>
              <div className="text-[12px] text-[var(--text-muted)] truncate">Artist</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface RecentsViewProps {
  tracks: UnifiedTrack[];
  currentTrackId?: string;
  connected: boolean;
  onPlayTrack: (track: UnifiedTrack, queue: UnifiedTrack[]) => void;
  onConnectSpotify: () => void;
}

export function RecentsView({ tracks, currentTrackId, connected, onPlayTrack, onConnectSpotify }: RecentsViewProps) {
  const grouped = useMemo(() => {
    const map = new Map<string, UnifiedTrack[]>();
    tracks.forEach((tr) => {
      const label = tr.playedAt
        ? new Date(tr.playedAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })
        : 'Recently played';
      const list = map.get(label) || [];
      list.push(tr);
      map.set(label, list);
    });
    return Array.from(map.entries());
  }, [tracks]);

  return (
    <div className="space-y-6 pb-8 animate-fade-slide-in">
      <div className="flex items-center gap-3">
        <Clock className="w-6 h-6 text-[var(--accent)]" />
        <h1 className="font-display text-[32px] font-bold text-[var(--text-main)]">Recents</h1>
      </div>

      {!connected ? (
        <div className="glass-panel p-10 text-center space-y-3">
          <p className="text-[14px] text-[var(--text-muted)]">
            Connect Spotify to see your recently played tracks grouped by date.
          </p>
          <button
            type="button"
            onClick={onConnectSpotify}
            className="h-9 px-5 rounded-full text-[13px] font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            Connect Spotify
          </button>
        </div>
      ) : grouped.length === 0 ? (
        <div className="glass-panel p-10 text-center text-[14px] text-[var(--text-muted)]">
          No recent listening history returned by Spotify yet.
        </div>
      ) : (
        grouped.map(([dateLabel, items]) => (
          <section key={dateLabel} className="space-y-2.5">
            <h2 className="font-display text-[17px] font-semibold text-[var(--text-main)]">{dateLabel}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {items.map((tr, i) => (
                <button
                  key={`${tr.id}-${i}`}
                  type="button"
                  onClick={() => onPlayTrack(tr, tracks)}
                  className={`glass-surface h-[64px] flex items-center gap-3 pr-3.5 overflow-hidden text-left hover:bg-white/10 transition-colors cursor-pointer ${
                    tr.id === currentTrackId ? 'ring-1 ring-[var(--accent)]/60' : ''
                  }`}
                >
                  <div className="w-[64px] h-[64px] shrink-0 bg-white/8 overflow-hidden">
                    {tr.coverUrl ? (
                      <img src={tr.coverUrl} alt={tr.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Music2 className="w-5 h-5 text-[var(--text-subtle)]" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-semibold text-[var(--text-main)] truncate">{tr.title}</div>
                    <div className="text-[12px] text-[var(--text-muted)] truncate">{tr.artist}</div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
