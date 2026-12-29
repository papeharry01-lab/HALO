import { useState } from 'react';
import {
  Cpu,
  FolderOpen,
  Heart,
  Music2,
  Palette,
  Pause,
  Play,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import {
  HERO_ECLIPSE_IMG,
  type NavView,
  type SpotifyUser,
  type UnifiedAlbum,
  type UnifiedPlaylist,
  type UnifiedTrack,
} from '../types/music';

interface HomeViewProps {
  user: SpotifyUser | null;
  connected: boolean;
  configured: boolean;
  connecting: boolean;
  currentTrack: UnifiedTrack | null;
  isPlaying: boolean;
  playlists: UnifiedPlaylist[];
  albums: UnifiedAlbum[];
  recentTracks: UnifiedTrack[];
  localTracks: UnifiedTrack[];
  onConnectSpotify: () => void;
  onTogglePlay: () => void;
  onSurpriseMe: () => void;
  onOpenAfterglow: () => void;
  onPlayTrack: (track: UnifiedTrack, queue?: UnifiedTrack[]) => void;
  onOpenPlaylist: (playlist: UnifiedPlaylist) => void;
  onNavigate: (view: NavView) => void;
  onImportLocal: () => void;
}

type HomeFilter = 'All' | 'Music' | 'Playlists' | 'Albums' | 'Local';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function HomeView({
  user,
  connected,
  configured,
  connecting,
  currentTrack,
  isPlaying,
  playlists,
  albums,
  recentTracks,
  localTracks,
  onConnectSpotify,
  onTogglePlay,
  onSurpriseMe,
  onOpenAfterglow,
  onPlayTrack,
  onOpenPlaylist,
  onNavigate,
  onImportLocal,
}: HomeViewProps) {
  const [filter, setFilter] = useState<HomeFilter>('All');

  const greetingName = connected && user?.display_name ? `, ${user.display_name.split(' ')[0].toLowerCase()}` : '';
  const heroArt = currentTrack?.coverUrl || HERO_ECLIPSE_IMG;

  const quickItems: Array<{
    id: string;
    title: string;
    subtitle: string;
    coverUrl?: string;
    icon?: typeof Heart;
    accentBg?: string;
    onClick: () => void;
  }> = [];

  if (connected) {
    quickItems.push({
      id: 'liked-songs',
      title: 'Liked Songs',
      subtitle: 'Saved library',
      icon: Heart,
      accentBg: 'linear-gradient(135deg, #6b38b5 0%, #c084fc 100%)',
      onClick: () => onNavigate('liked'),
    });

    if (filter === 'All' || filter === 'Playlists') {
      playlists.slice(0, 6).forEach((pl) => {
        quickItems.push({
          id: `pl-${pl.id}`,
          title: pl.name,
          subtitle: pl.owner,
          coverUrl: pl.coverUrl,
          onClick: () => onOpenPlaylist(pl),
        });
      });
    }

    if (filter === 'All' || filter === 'Music') {
      recentTracks.slice(0, 6).forEach((tr) => {
        quickItems.push({
          id: `tr-${tr.id}-${tr.playedAt || ''}`,
          title: tr.title,
          subtitle: tr.artist,
          coverUrl: tr.coverUrl,
          onClick: () => onPlayTrack(tr, recentTracks),
        });
      });
    }

    if (filter === 'Albums') {
      albums.slice(0, 9).forEach((al) => {
        quickItems.push({
          id: `al-${al.id}`,
          title: al.name,
          subtitle: al.artist,
          coverUrl: al.coverUrl,
          onClick: () => onNavigate('library'),
        });
      });
    }
  }

  if (!connected || filter === 'Local') {
    localTracks.slice(0, 6).forEach((tr) => {
      quickItems.push({
        id: `local-${tr.id}`,
        title: tr.title,
        subtitle: tr.fileFormat ? `Local · ${tr.fileFormat.toUpperCase()}` : 'Local audio',
        coverUrl: tr.coverUrl,
        icon: Music2,
        accentBg: 'linear-gradient(135deg, #6e3b2e 0%, #a8644c 100%)',
        onClick: () => onPlayTrack(tr, localTracks),
      });
    });

    if (!connected && quickItems.length < 6) {
      quickItems.push(
        {
          id: 'open-local',
          title: 'Local Audio Library',
          subtitle: 'FLAC, MP3, WAV with 10-band EQ',
          icon: FolderOpen,
          accentBg: 'linear-gradient(135deg, #6f3b26 0%, #c97a4f 100%)',
          onClick: onImportLocal,
        },
        {
          id: 'open-themes',
          title: 'Liquid Glass Themes',
          subtitle: '21 palettes & glass refraction',
          icon: Palette,
          accentBg: 'linear-gradient(135deg, #5e2c59 0%, #b5548b 100%)',
          onClick: () => onNavigate('themes'),
        },
        {
          id: 'open-afterglow',
          title: 'Afterglow Cinema',
          subtitle: '12 looks & synced LRCLIB lyrics',
          icon: Sparkles,
          accentBg: 'linear-gradient(135deg, #2b3863 0%, #6d55a6 100%)',
          onClick: onOpenAfterglow,
        },
        {
          id: 'open-desktop',
          title: 'Rust Desktop Build',
          subtitle: 'Tauri v2 (.exe & .dmg) low-RAM config',
          icon: Cpu,
          accentBg: 'linear-gradient(135deg, #333a42 0%, #5c6672 100%)',
          onClick: () => onNavigate('settings'),
        },
      );
    }
  }

  return (
    <div className="space-y-6 pb-8 animate-fade-slide-in">
      {/* Hero stage matching the video's iconic layout */}
      <section className="glass-panel relative overflow-hidden p-7 md:p-9 min-h-[280px] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
        {/* Soft background tint from current artwork / theme */}
        <div
          className="absolute inset-0 pointer-events-none opacity-35"
          style={{
            background:
              'radial-gradient(65% 90% at 82% 50%, var(--glow-b) 0%, transparent 70%), radial-gradient(50% 80% at 15% 20%, var(--glow-a) 0%, transparent 65%)',
          }}
        />

        {/* Left headline + actions */}
        <div className="relative z-10 flex-1 max-w-xl space-y-4">
          <h1 className="font-display font-bold text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] tracking-tight text-[var(--text-main)] text-balance">
            {getGreeting()}
            {greetingName}.
          </h1>

          {currentTrack ? (
            <div className="space-y-1">
              <div className="text-[20px] font-display font-semibold text-[var(--text-main)] truncate">
                {currentTrack.title}
              </div>
              <div className="text-[14px] text-[var(--text-muted)]">
                {currentTrack.artist}
                {currentTrack.album ? ` · ${currentTrack.album}` : ''}
              </div>
            </div>
          ) : connected ? (
            <p className="text-[14.5px] text-[var(--text-muted)] leading-relaxed max-w-md">
              Your Spotify account is connected. Pick any playlist or song below, or press Surprise me to start playback.
            </p>
          ) : (
            <p className="text-[14.5px] text-[var(--text-muted)] leading-relaxed max-w-md">
              An ultra-lightweight Liquid Glass Spotify client powered by Rust (Tauri v2). Connect your Spotify account for live control, or open local audio files to experience the 10-band equalizer and Afterglow visuals right now.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {currentTrack ? (
              <button
                type="button"
                onClick={onTogglePlay}
                className="h-10 px-6 rounded-full font-semibold text-[13.5px] flex items-center gap-2 transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
            ) : !connected ? (
              <button
                type="button"
                onClick={onConnectSpotify}
                disabled={connecting}
                className="h-10 px-6 rounded-full font-semibold text-[13.5px] flex items-center gap-2 transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer whitespace-nowrap disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{connecting ? 'Connecting...' : configured ? 'Connect Spotify' : 'Set up Spotify'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSurpriseMe}
                className="h-10 px-6 rounded-full font-semibold text-[13.5px] flex items-center gap-2 transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                <Shuffle className="w-4 h-4" />
                <span>Start listening</span>
              </button>
            )}

            <button
              type="button"
              onClick={connected || localTracks.length > 0 ? onSurpriseMe : onImportLocal}
              className="h-10 px-5 rounded-full glass-btn text-[13.5px] font-medium text-[var(--text-main)] flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {connected || localTracks.length > 0 ? (
                <>
                  <Shuffle className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Surprise me</span>
                </>
              ) : (
                <>
                  <FolderOpen className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Open local audio</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenAfterglow}
              className="h-10 px-5 rounded-full glass-btn text-[13.5px] font-medium text-[var(--text-main)] flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Afterglow</span>
            </button>
          </div>
        </div>

        {/* Right luminous cosmic artwork orb */}
        <button
          type="button"
          onClick={onOpenAfterglow}
          aria-label="Open Afterglow Cinema Mode"
          className="relative z-10 shrink-0 w-48 h-48 md:w-56 md:h-56 lg:w-60 lg:h-60 flex items-center justify-center group cursor-pointer"
        >
          {/* Ambient glow halo */}
          <div
            className="absolute inset-[-14%] rounded-full blur-2xl animate-pulse-halo pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(232,180,153,0.42) 0%, rgba(168,75,130,0.28) 48%, transparent 74%)',
            }}
          />
          {/* Subtle rotating glass orbit ring */}
          <div className="absolute inset-[-8%] rounded-full border border-white/15 border-t-[var(--accent)]/60 animate-slow-orbit pointer-events-none" />
          {/* Circular artwork */}
          <div className="relative w-full h-full rounded-full overflow-hidden ring-1 ring-white/25 shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
            <img
              src={heroArt}
              alt={currentTrack?.title || 'Cosmic eclipse halo'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          </div>
        </button>
      </section>

      {/* Filter pills matching the video */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(['All', 'Music', 'Playlists', 'Albums', 'Local'] as HomeFilter[]).map((item) => {
          const active = filter === item;
          return (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[var(--text-main)] text-[var(--accent-text)]'
                  : 'glass-surface text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/10'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>

      {/* Quick-access 3-column grid matching video */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {quickItems.slice(0, 9).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className="glass-surface h-[68px] flex items-center gap-3.5 pr-4 overflow-hidden text-left hover:bg-white/10 transition-all cursor-pointer group"
            >
              <div
                className="w-[68px] h-[68px] shrink-0 flex items-center justify-center overflow-hidden bg-white/8"
                style={item.accentBg ? { background: item.accentBg } : undefined}
              >
                {item.coverUrl ? (
                  <img
                    src={item.coverUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : Icon ? (
                  <Icon className="w-6 h-6 text-white" />
                ) : (
                  <Music2 className="w-6 h-6 text-white/80" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold text-[var(--text-main)] truncate group-hover:text-[var(--accent)] transition-colors">
                  {item.title}
                </div>
                <div className="text-[12px] text-[var(--text-muted)] truncate">{item.subtitle}</div>
              </div>
              <div className="w-8 h-8 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}>
                <Play className="w-3.5 h-3.5 fill-current translate-x-[0.5px]" />
              </div>
            </button>
          );
        })}
      </section>
    </div>
  );
}
