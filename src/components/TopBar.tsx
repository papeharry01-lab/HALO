import {
  ChevronLeft,
  ChevronRight,
  Home,
  Minus,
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
  user: SpotifyUser | null;
  connected: boolean;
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
  user,
  connected,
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
      className="flex items-center justify-between gap-4 px-4 pt-3 pb-2 shrink-0 select-none"
      data-tauri-drag-region
    >
      {/* Left navigation cluster */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center gap-1 p-1 rounded-full glass-surface">
          <button
            type="button"
            onClick={onBack}
            disabled={!canGoBack}
            aria-label="Go back"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-main)] disabled:opacity-35 hover:bg-white/10 transition-colors cursor-pointer disabled:cursor-default"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onForward}
            disabled={!canGoForward}
            aria-label="Go forward"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-main)] disabled:opacity-35 hover:bg-white/10 transition-colors cursor-pointer disabled:cursor-default"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onHome}
          aria-label="Home"
          className={`w-9 h-9 rounded-full glass-surface flex items-center justify-center transition-colors cursor-pointer ${
            activeView === 'home'
              ? 'text-[var(--accent)] bg-white/14'
              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}
        >
          <Home className="w-4 h-4" />
        </button>
      </div>

      {/* Centered frosted search input */}
      <div className="flex-1 max-w-[540px] mx-auto min-w-0">
        <label className="relative flex items-center w-full">
          <Search className="w-4 h-4 text-[var(--text-subtle)] absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={onSearchFocus}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search songs, artists, podcasts or local files"
            className="w-full h-9 pl-10 pr-4 rounded-full glass-surface text-[13px] text-[var(--text-main)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]/60 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 p-1 rounded-full text-[var(--text-subtle)] hover:text-[var(--text-main)] hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </label>
      </div>

      {/* Right account + window controls */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenAccount}
          title={connected ? user?.display_name || 'Spotify account' : 'Connect Spotify account'}
          className="h-9 flex items-center gap-2 pl-1.5 pr-3 rounded-full glass-surface hover:bg-white/12 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {user?.images?.[0]?.url ? (
            <img
              src={user.images[0].url}
              alt={user.display_name || 'Account'}
              referrerPolicy="no-referrer"
              className="w-6 h-6 rounded-full object-cover"
            />
          ) : (
            <div className="w-6 h-6 rounded-full bg-white/12 flex items-center justify-center">
              <User className="w-3.5 h-3.5 text-[var(--text-main)]" />
            </div>
          )}
          <span className="text-[12.5px] font-medium text-[var(--text-main)] max-w-[110px] truncate">
            {connected ? user?.display_name || 'Connected' : 'Sign in'}
          </span>
        </button>

        {/* Native desktop chrome controls (wired to Tauri v2 when packaged) */}
        <div className="hidden sm:flex items-center gap-1 pl-1">
          <button
            type="button"
            onClick={handleMinimize}
            title={isDesktop ? 'Minimize' : 'Desktop minimize (Tauri)'}
            aria-label="Minimize window"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--text-main)] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleMaximize}
            title={isDesktop ? 'Maximize' : 'Toggle fullscreen'}
            aria-label="Toggle fullscreen"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--text-main)] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Square className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={handleClose}
            title={isDesktop ? 'Close' : 'Enter Afterglow Cinema'}
            aria-label={isDesktop ? 'Close window' : 'Enter Afterglow'}
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--text-main)] hover:bg-rose-500/30 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
