import {
  Clock,
  FolderOpen,
  Heart,
  Library,
  ListFilter,
  Music2,
  Palette,
  Plus,
  Search,
  Settings,
} from 'lucide-react';
import type { LibraryTab, NavView, UnifiedPlaylist } from '../types/music';

interface GlassSidebarProps {
  activeView: NavView;
  libraryTab: LibraryTab;
  playlists: UnifiedPlaylist[];
  localCount: number;
  likedCount: number;
  connected: boolean;
  collapsed?: boolean;
  activePlaylistId?: string | null;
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
  collapsed = false,
  activePlaylistId,
  onNavigate,
  onLibraryTabChange,
  onOpenPlaylist,
  onConnectSpotify,
  onImportLocal,
}: GlassSidebarProps) {
  if (collapsed) return null;

  const navItems: Array<{ id: NavView; label: string; icon: typeof Search; badge?: string; heart?: boolean }> = [
    { id: 'search', label: 'Search', icon: Search },
    { id: 'liked', label: 'Liked Songs', icon: Heart, heart: true, badge: connected && likedCount > 0 ? String(likedCount) : undefined },
    { id: 'recents', label: 'Recents', icon: Clock },
    { id: 'local', label: 'Local files', icon: FolderOpen, badge: localCount > 0 ? String(localCount) : undefined },
    { id: 'themes', label: 'Themes', icon: Palette },
  ];

  return (
    <aside className="flex flex-col w-[248px] shrink-0 h-full select-none p-2.5 pr-1">
      <div className="glass-panel flex flex-col h-full overflow-hidden rounded-[28px]">
        {/* Clean bold Overglow-style wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="px-5 pt-5 pb-3.5 text-left cursor-pointer group"
        >
          <span className="font-display font-bold text-[19px] tracking-tight text-white group-hover:text-[var(--accent)] transition-colors">
            Halo
          </span>
        </button>

        {/* Primary nav */}
        <nav className="px-3 space-y-0.5" aria-label="Primary navigation">
          {navItems.map(({ id, label, icon: Icon, badge, heart }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl text-[14px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white/12 text-white shadow-[inset_0_1px_0_rgba(255,248,250,0.16)]'
                    : 'text-white/75 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <span className="flex items-center gap-3.5 min-w-0">
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      heart ? 'text-[var(--accent)] fill-[var(--accent)]' : active ? 'text-white' : 'text-white/70'
                    }`}
                  />
                  <span className="truncate font-semibold">{label}</span>
                </span>
                {badge && (
                  <span className="text-[11px] font-mono-tabular text-white/45 shrink-0">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mx-5 my-3.5 h-px bg-white/[0.07]" />

        {/* Library section */}
        <div className="flex flex-col flex-1 min-h-0 px-3">
          <div className="flex items-center justify-between px-2 mb-3">
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className={`flex items-center gap-2.5 text-[14px] font-semibold cursor-pointer transition-colors ${
                activeView === 'library' ? 'text-[var(--accent)]' : 'text-white/85 hover:text-white'
              }`}
            >
              <Library className="w-[18px] h-[18px] shrink-0 text-white/75" />
              <span>Library</span>
            </button>
            <div className="flex items-center gap-0.5 text-white/60">
              <button
                type="button"
                onClick={() => onNavigate('search')}
                title="Search library"
                aria-label="Search library"
                className="p-1.5 rounded-full hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('library')}
                title="Filter library"
                aria-label="Filter library"
                className="p-1.5 rounded-full hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <ListFilter className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onImportLocal}
                title="Add local audio files"
                aria-label="Add local audio files"
                className="p-1.5 rounded-full hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Overglow dark capsule pills */}
          <div className="flex items-center gap-1.5 px-1 mb-3">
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
                  className={`px-3 py-1 rounded-full text-[12px] font-semibold capitalize transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white/16 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                      : 'bg-white/[0.05] text-white/70 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          {/* Scrollable playlist rows */}
          <div className="flex-1 overflow-y-auto glass-scroll px-0.5 space-y-1 pb-2">
            {connected && playlists.length > 0 ? (
              playlists.map((pl) => {
                const isActive = activePlaylistId === pl.id;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onOpenPlaylist(pl)}
                    className={`w-full flex items-center gap-3 p-1.5 rounded-2xl transition-colors text-left cursor-pointer group ${
                      isActive ? 'bg-white/10' : 'hover:bg-white/[0.07]'
                    }`}
                  >
                    {pl.coverUrl ? (
                      <img
                        src={pl.coverUrl}
                        alt={pl.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-xl object-cover shrink-0 bg-white/8"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-white/8 flex items-center justify-center shrink-0">
                        <Music2 className="w-4 h-4 text-white/50" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-[13.5px] font-semibold truncate transition-colors ${
                          isActive ? 'text-[var(--accent)]' : 'text-white group-hover:text-[var(--accent)]'
                        }`}
                      >
                        {pl.name}
                      </div>
                      <div className="text-[11.5px] text-white/55 truncate">
                        Playlist, {pl.owner}
                      </div>
                    </div>
                    {isActive && (
                      <div className="flex items-center gap-[2px] h-3 pr-1.5 shrink-0">
                        <span className="w-[2.5px] h-3 rounded-full bg-[var(--accent)] animate-eq-bar" />
                        <span className="w-[2.5px] h-2 rounded-full bg-[var(--accent)] animate-eq-bar" style={{ animationDelay: '0.2s' }} />
                        <span className="w-[2.5px] h-3 rounded-full bg-[var(--accent)] animate-eq-bar" style={{ animationDelay: '0.4s' }} />
                      </div>
                    )}
                  </button>
                );
              })
            ) : connected ? (
              <div className="px-2 py-4 text-[12px] text-white/45 leading-relaxed">
                No playlists found yet in this Spotify account.
              </div>
            ) : (
              <div className="mx-1 mt-1 p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] space-y-2.5">
                <p className="text-[12px] text-white/65 leading-snug">
                  Connect Spotify to load your playlists, liked songs, and listening history.
                </p>
                <button
                  type="button"
                  onClick={onConnectSpotify}
                  className="w-full py-2 px-3 rounded-full text-[12.5px] font-semibold transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                >
                  Connect Spotify
                </button>
                <button
                  type="button"
                  onClick={onImportLocal}
                  className="w-full py-2 px-3 rounded-full text-[12.5px] font-medium glass-btn text-white cursor-pointer whitespace-nowrap"
                >
                  Open local audio
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Settings */}
        <div className="p-3 pt-2 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeView === 'settings'
                ? 'bg-white/12 text-[var(--accent)]'
                : 'text-white/75 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Settings className="w-[18px] h-[18px] shrink-0" />
            <span>Settings</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
