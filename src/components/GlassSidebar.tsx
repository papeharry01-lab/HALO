import {
  Clock,
  FolderOpen,
  Heart,
  Library,
  Palette,
  Plus,
  Search,
  Settings,
  Music2,
} from 'lucide-react';
import { APP_ICON_IMG, type LibraryTab, type NavView, type UnifiedPlaylist } from '../types/music';

interface GlassSidebarProps {
  activeView: NavView;
  libraryTab: LibraryTab;
  playlists: UnifiedPlaylist[];
  localCount: number;
  likedCount: number;
  connected: boolean;
  onNavigate: (view: NavView) => void;
  onLibraryTabChange: (tab: LibraryTab) => void;
  onOpenPlaylist: (playlist: UnifiedPlaylist) => void;
  onConnectSpotify: () => void;
  onImportLocal: () => void;
}

export function GlassSidebar({
  activeView,
  libraryTab,
  playlists,
  localCount,
  likedCount,
  connected,
  onNavigate,
  onLibraryTabChange,
  onOpenPlaylist,
  onConnectSpotify,
  onImportLocal,
}: GlassSidebarProps) {
  const navItems: Array<{ id: NavView; label: string; icon: typeof Search; badge?: string }> = [
    { id: 'search', label: 'Search', icon: Search },
    { id: 'liked', label: 'Liked Songs', icon: Heart, badge: connected && likedCount > 0 ? String(likedCount) : undefined },
    { id: 'recents', label: 'Recents', icon: Clock },
    { id: 'local', label: 'Local files', icon: FolderOpen, badge: localCount > 0 ? String(localCount) : undefined },
    { id: 'themes', label: 'Themes', icon: Palette },
  ];

  return (
    <aside className="flex flex-col w-[240px] shrink-0 h-full select-none p-2.5 pr-1.5">
      <div className="glass-panel flex flex-col h-full overflow-hidden">
        {/* Brand lockup */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 px-4 pt-4 pb-3 text-left group cursor-pointer"
        >
          <img
            src={APP_ICON_IMG}
            alt="Halo"
            className="w-6 h-6 rounded-full object-cover ring-1 ring-white/20 shrink-0"
          />
          <span className="font-display font-bold text-[19px] tracking-tight text-[var(--text-main)] whitespace-nowrap">
            Halo
          </span>
        </button>

        {/* Primary nav */}
        <nav className="px-2 space-y-0.5" aria-label="Primary navigation">
          {navItems.map(({ id, label, icon: Icon, badge }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white/12 text-[var(--text-main)] shadow-[inset_0_1px_0_rgba(255,248,242,0.18)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/6'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[var(--accent)]' : ''}`} />
                  <span className="truncate">{label}</span>
                </span>
                {badge && (
                  <span className="text-[11px] font-mono-tabular text-[var(--text-subtle)] shrink-0">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mx-4 my-3 h-px bg-white/8" />

        {/* Library section */}
        <div className="flex flex-col flex-1 min-h-0 px-2">
          <div className="flex items-center justify-between px-2 mb-2">
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className={`flex items-center gap-2 text-[13.5px] font-semibold cursor-pointer transition-colors ${
                activeView === 'library'
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-main)] hover:text-[var(--accent)]'
              }`}
            >
              <Library className="w-4 h-4 shrink-0" />
              <span>Library</span>
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onImportLocal}
                title="Add local audio files"
                aria-label="Add local audio files"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/8 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Segmented filter tabs */}
          <div className="flex items-center gap-1 px-1 mb-2.5">
            {(['playlists', 'albums', 'artists'] as LibraryTab[]).map((tab) => {
              const active = libraryTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    onLibraryTabChange(tab);
                    onNavigate('library');
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white/14 text-[var(--text-main)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/6'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          {/* Playlist scroll area */}
          <div className="flex-1 overflow-y-auto glass-scroll px-1 space-y-1 pb-2">
            {connected && playlists.length > 0 ? (
              playlists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onOpenPlaylist(pl)}
                  className="w-full flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-white/8 transition-colors text-left cursor-pointer group"
                >
                  {pl.coverUrl ? (
                    <img
                      src={pl.coverUrl}
                      alt={pl.name}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-lg object-cover shrink-0 bg-white/6"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-white/8 flex items-center justify-center shrink-0">
                      <Music2 className="w-4 h-4 text-[var(--text-muted)]" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-medium text-[var(--text-main)] truncate group-hover:text-[var(--accent)] transition-colors">
                      {pl.name}
                    </div>
                    <div className="text-[11px] text-[var(--text-subtle)] truncate">
                      Playlist · {pl.owner}
                    </div>
                  </div>
                </button>
              ))
            ) : connected ? (
              <div className="px-2 py-4 text-[12px] text-[var(--text-subtle)] leading-relaxed">
                No playlists found yet in this Spotify account.
              </div>
            ) : (
              <div className="mx-1 mt-1 p-3 rounded-xl bg-white/[0.04] border border-white/8 space-y-2.5">
                <p className="text-[12px] text-[var(--text-muted)] leading-snug">
                  Sign in with Spotify to load your playlists, liked songs, and listening history.
                </p>
                <button
                  type="button"
                  onClick={onConnectSpotify}
                  className="w-full py-1.5 px-3 rounded-lg text-[12px] font-semibold transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                >
                  Connect Spotify
                </button>
                <button
                  type="button"
                  onClick={onImportLocal}
                  className="w-full py-1.5 px-3 rounded-lg text-[12px] font-medium glass-btn text-[var(--text-main)] cursor-pointer whitespace-nowrap"
                >
                  Open local audio
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom pinned Settings */}
        <div className="p-2 border-t border-white/8">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeView === 'settings'
                ? 'bg-white/12 text-[var(--accent)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/6'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>Settings</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
