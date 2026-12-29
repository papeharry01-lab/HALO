import {
  ChevronLeft,
  ChevronRight,
  Home,
  Minus,
  PanelLeft,
  Search,
  Square,
  User,
  X,
} from 'lucide-react';
import type { NavView, SpotifyUser } from '../types/music';
import { invokeTauri, isTauriRuntime } from '../utils/spotifyClient';

interface TopBarProps {
  activeView: NavView;
  searchQuery: string;
  canGoBack: boolean;
  canGoForward: boolean;
  sidebarCollapsed: boolean;
  user: SpotifyUser | null;
  connected: boolean;
  onToggleSidebar: () => void;
  onBack: () => void;
  onForward: () => void;
  onHome: () => void;
  onSearchChange: (q: string) => void;
  onSearchFocus: () => void;
  onOpenAccount: () => void;
  onOpenAfterglow: () => void;
}

export function TopBar({
  activeView,
  searchQuery,
  canGoBack,
  canGoForward,
  sidebarCollapsed,
  user,
  connected,
  onToggleSidebar,
  onBack,
  onForward,
  onHome,
  onSearchChange,
  onSearchFocus,
  onOpenAccount,
  onOpenAfterglow,
}: TopBarProps) {
  const isDesktop = isTauriRuntime();

  const handleMinimize = () => {
    void invokeTauri('window_minimize');
  };
  const handleMaximize = () => {
    if (isDesktop) {
      void invokeTauri('window_toggle_maximize');
    } else if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };
  const handleClose = () => {
    if (isDesktop) {
      void invokeTauri('window_close');
    } else {
      onOpenAfterglow();
    }
  };

  return (
    <header
      className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-2.5 shrink-0 select-none relative"
      data-tauri-drag-region
    >
      {/* Left controls: sidebar toggle + history capsule */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
          className="w-10 h-10 rounded-full glass-surface flex items-center justify-center text-white/80 hover:text-white hover:bg-white/12 transition-colors cursor-pointer"
        >
          <PanelLeft className="w-[18px] h-[18px]" />
        </button>

        <div className="flex items-center h-10 px-1 rounded-full glass-surface">
          <button
            type="button"
            onClick={onBack}
            disabled={!canGoBack}
            aria-label="Go back"
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/85 disabled:opacity-35 hover:bg-white/10 transition-colors cursor-pointer disabled:cursor-default"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="w-px h-4 bg-white/15" />
          <button
            type="button"
            onClick={onForward}
            disabled={!canGoForward}
            aria-label="Go forward"
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/85 disabled:opacity-35 hover:bg-white/10 transition-colors cursor-pointer disabled:cursor-default"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center: Home circle + wide search pill */}
      <div className="flex-1 flex items-center justify-center gap-2.5 max-w-[660px] mx-auto min-w-0">
        <button
          type="button"
          onClick={onHome}
          aria-label="Home"
          className={`w-10 h-10 rounded-full glass-surface shrink-0 flex items-center justify-center transition-colors cursor-pointer ${
            activeView === 'home'
              ? 'text-white bg-white/16'
              : 'text-white/75 hover:text-white hover:bg-white/12'
          }`}
        >
          <Home className="w-[18px] h-[18px]" />
        </button>

        <label className="relative flex items-center flex-1 min-w-0">
          <Search className="w-[17px] h-[17px] text-white/50 absolute left-4 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={onSearchFocus}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search songs, artists, podcasts or paste a link"
            className="w-full h-10 pl-11 pr-9 rounded-full glass-surface text-[13.5px] text-white placeholder:text-white/50 focus:outline-none focus:ring-1 focus:ring-white/30 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-3 p-1 rounded-full text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </label>
      </div>

      {/* Right: circular avatar + subtle corner window controls */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenAccount}
          title={connected ? user?.display_name || 'Spotify account' : 'Connect Spotify account'}
          aria-label="Account and Spotify settings"
          className="w-10 h-10 rounded-full glass-surface overflow-hidden flex items-center justify-center hover:ring-2 hover:ring-white/25 transition-all cursor-pointer shrink-0"
        >
          {user?.images?.[0]?.url ? (
            <img
              src={user.images[0].url}
              alt={user.display_name || 'Account'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <User className="w-4 h-4 text-white/85" />
          )}
        </button>

        {/* Minimalist OS corner window controls */}
        <div className="hidden sm:flex items-center gap-0.5 self-start -mt-1.5 -mr-1">
          <button
            type="button"
            onClick={handleMinimize}
            title={isDesktop ? 'Minimize' : 'Desktop minimize (Tauri)'}
            aria-label="Minimize window"
            className="w-7 h-7 rounded-full flex items-center justify-center text-white/45 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleMaximize}
            title={isDesktop ? 'Maximize' : 'Toggle fullscreen'}
            aria-label="Toggle fullscreen"
            className="w-7 h-7 rounded-full flex items-center justify-center text-white/45 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Square className="w-2.5 h-2.5" />
          </button>
          <button
            type="button"
            onClick={handleClose}
            title={isDesktop ? 'Close' : 'Enter Afterglow Cinema'}
            aria-label={isDesktop ? 'Close window' : 'Enter Afterglow'}
            className="w-7 h-7 rounded-full flex items-center justify-center text-white/45 hover:text-white hover:bg-rose-500/35 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
