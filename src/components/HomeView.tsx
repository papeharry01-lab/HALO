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
  Star,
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
  liked: boolean;
  playlists: UnifiedPlaylist[];
  albums: UnifiedAlbum[];
  recentTracks: UnifiedTrack[];
  localTracks: UnifiedTrack[];
  onConnectSpotify: () => void;
  onTogglePlay: () => void;
  onToggleLike: () => void;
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
  liked,
  playlists,
  albums,
  recentTracks,
  localTracks,
  onConnectSpotify,
  onTogglePlay,
  onToggleLike,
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
    isActive?: boolean;
    onClick: () => void;
  }> = [];

  if (connected) {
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
          isActive: tr.id === currentTrack?.id,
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

    if (filter === 'All' || filter === 'Playlists') {
      quickItems.push({
        id: 'liked-songs',
        title: 'Liked Songs',
        subtitle: 'Saved library',
        icon: Heart,
        accentBg: 'linear-gradient(135deg, #6b38b5 0%, #c084fc 100%)',
        onClick: () => onNavigate('liked'),
      });
    }
  }

  if (!connected || filter === 'Local') {
    localTracks.slice(0, 6).forEach((tr) => {
      quickItems.push({
        id: `local-${tr.id}`,
        title: tr.title,
        subtitle: tr.artist || (tr.fileFormat ? `Local · ${tr.fileFormat.toUpperCase()}` : 'Local audio'),
        coverUrl: tr.coverUrl,
        icon: Music2,
        accentBg: 'linear-gradient(135deg, #6e3b4a 0%, #b57482 100%)',
        isActive: tr.id === currentTrack?.id,
        onClick: () => onPlayTrack(tr, localTracks),
      });
    });

    if (!connected && quickItems.length < 6) {
      quickItems.push(
        {
          id: 'open-local',
          title: 'Local Audio Library',
          subtitle: 'Embedded covers · 10-band EQ',
          icon: FolderOpen,
          accentBg: 'linear-gradient(135deg, #733f4a 0%, #c98996 100%)',
          onClick: onImportLocal,
        },
        {
          id: 'open-themes',
          title: 'Liquid Glass Themes',
          subtitle: '21 palettes & live optics',
          icon: Palette,
          accentBg: 'linear-gradient(135deg, #5e2c59 0%, #b5548b 100%)',
          onClick: () => onNavigate('themes'),
        },
        {
          id: 'open-afterglow',
          title: 'Afterglow Cinema',
          subtitle: '28 looks & 14 cinema styles',
          icon: Sparkles,
          accentBg: 'linear-gradient(135deg, #2b3863 0%, #6d55a6 100%)',
          onClick: onOpenAfterglow,
        },
        {
          id: 'open-desktop',
          title: 'Rust Desktop Build',
          subtitle: 'Tauri v2 (.exe & .dmg) low-RAM',
          icon: Cpu,
          accentBg: 'linear-gradient(135deg, #333a42 0%, #5c6672 100%)',
          onClick: () => onNavigate('settings'),
        },
      );
    }
  }

  return (
    <div className="space-y-5 pb-28 animate-fade-slide-in">
      {/* Overglow Hero Banner with aurora light curtains & liquid morphing halo orb */}
      <section className="glass-panel relative overflow-hidden px-8 py-8 md:px-10 md:py-10 min-h-[268px] rounded-[30px] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
        {/* Soft aurora curtain light streaks matching Screenshot 1 */}
        <div
          className="absolute inset-0 pointer-events-none animate-aurora-beam"
          style={{
            background:
              'radial-gradient(60% 110% at 72% 40%, var(--glow-a) 0%, transparent 65%), linear-gradient(118deg, rgba(255,200,215,0.06) 0%, rgba(255,200,215,0.16) 28%, transparent 45%, rgba(210,160,255,0.1) 66%, transparent 86%)',
          }}
        />
        <div
          className="absolute inset-y-0 left-1/3 right-0 pointer-events-none opacity-45"
          style={{
            background:
              'repeating-linear-gradient(90deg, transparent 0px, transparent 34px, rgba(255,220,232,0.09) 36px, transparent 42px)',
            maskImage: 'radial-gradient(ellipse at 50% 50%, black 20%, transparent 78%)',
            WebkitMaskImage: 'radial-gradient(ellipse at 50% 50%, black 20%, transparent 78%)',
          }}
        />

        {/* Left greeting & transport */}
        <div className="relative z-10 flex-1 max-w-xl space-y-3.5">
          <h1 className="font-display font-bold text-[clamp(2.2rem,3.8vw,3.35rem)] leading-[1.06] tracking-[-0.025em] text-white text-balance">
            {getGreeting()}
            {greetingName}.
          </h1>

          {currentTrack ? (
            <div className="space-y-0.5 pt-0.5">
              <div className="font-display text-[22px] font-bold text-white tracking-tight truncate">
                {currentTrack.title}
              </div>
              <div className="text-[14.5px] text-white/75 truncate">
                {currentTrack.artist}
              </div>
            </div>
          ) : connected ? (
            <p className="text-[14.5px] text-white/75 max-w-md leading-relaxed">
              Spotify is connected. Pick any track below or hit Surprise me to begin.
            </p>
          ) : (
            <p className="text-[14.5px] text-white/75 max-w-md leading-relaxed">
              Connect your Spotify account for live control, or open local MP3 / FLAC / M4A files with embedded album art right away.
            </p>
          )}

          {/* Action pill row matching Screenshot 1 */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2.5">
            {currentTrack ? (
              <button
                type="button"
                onClick={onTogglePlay}
                className="h-11 px-7 rounded-full font-bold text-[14px] flex items-center gap-2 transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer whitespace-nowrap shadow-[0_8px_24px_-6px_rgba(0,0,0,0.4)]"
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
                className="h-11 px-7 rounded-full font-bold text-[14px] flex items-center gap-2 transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer whitespace-nowrap disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{connecting ? 'Connecting...' : configured ? 'Connect Spotify' : 'Set up Spotify'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSurpriseMe}
                className="h-11 px-7 rounded-full font-bold text-[14px] flex items-center gap-2 transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play</span>
              </button>
            )}

            <button
              type="button"
              onClick={connected || localTracks.length > 0 ? onSurpriseMe : onImportLocal}
              className="h-11 px-5 rounded-full glass-btn text-[14px] font-semibold text-white flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {connected || localTracks.length > 0 ? (
                <>
                  <Shuffle className="w-3.5 h-3.5 text-white/85" />
                  <span>Surprise me</span>
                </>
              ) : (
                <>
                  <FolderOpen className="w-3.5 h-3.5 text-white/85" />
                  <span>Open local audio</span>
                </>
              )}
            </button>

            {currentTrack && (
              <button
                type="button"
                onClick={onToggleLike}
                aria-label={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  liked ? 'text-[var(--accent)]' : 'text-white/75 hover:text-white'
                }`}
              >
                <Heart className="w-5 h-5" fill={liked ? 'currentColor' : 'none'} />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenAfterglow}
              className="h-11 px-5 rounded-full glass-btn text-[14px] font-semibold text-white flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Star className="w-3.5 h-3.5 fill-white text-white" />
              <span>Afterglow</span>
            </button>
          </div>
        </div>

        {/* Right Overglow morphing iridescent liquid halo ring + circular album cover */}
        <button
          type="button"
          onClick={onOpenAfterglow}
          aria-label="Open Afterglow Cinema Mode"
          className="relative z-10 shrink-0 w-44 h-44 md:w-48 md:h-48 flex items-center justify-center group cursor-pointer mr-2"
        >
          {/* Outer morphing iridescent blob matching Screenshot 1 */}
          <div
            className="absolute inset-[-12px] animate-blob-morph opacity-95 shadow-[0_14px_40px_rgba(200,130,220,0.35)]"
            style={{
              background:
                'conic-gradient(from 40deg, #ff9ec4, #c59bff, #79dbff, #ff9ec4)',
            }}
          />
          <div
            className="absolute inset-[-22px] rounded-full blur-2xl animate-pulse-halo opacity-55 pointer-events-none"
            style={{
              background: 'radial-gradient(circle, rgba(255,160,210,0.6), rgba(145,160,255,0.35) 55%, transparent 78%)',
            }}
          />
          {/* Inner circular album cover */}
          <div className="relative w-[84%] h-[84%] rounded-full overflow-hidden ring-2 ring-white/30 shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
            <img
              src={heroArt}
              alt={currentTrack?.title || 'Now playing artwork'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          </div>
        </button>
      </section>

      {/* Filter pills matching Screenshot 1 (solid white active pill) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
        {(['All', 'Music', 'Playlists', 'Albums', 'Local'] as HomeFilter[]).map((item) => {
          const active = filter === item;
          return (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`px-4 py-1.5 rounded-full text-[13.5px] font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-[#1e1518] shadow-sm'
                  : 'glass-surface rounded-full text-white/80 hover:text-white hover:bg-white/12'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>

      {/* 3-column quick-access tiles matching Screenshot 1 */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {quickItems.slice(0, 9).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`h-[64px] rounded-2xl flex items-center gap-3.5 pr-4 overflow-hidden text-left transition-all cursor-pointer group border ${
                item.isActive
                  ? 'bg-[var(--accent)]/18 border-white/15'
                  : 'glass-surface hover:bg-[var(--accent)]/20 hover:border-white/20'
              }`}
            >
              <div
                className="w-[64px] h-[64px] shrink-0 flex items-center justify-center overflow-hidden bg-white/8"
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
                <div
                  className={`text-[14px] font-bold truncate transition-colors ${
                    item.isActive ? 'text-[var(--accent)]' : 'text-white'
                  }`}
                >
                  {item.title}
                </div>
                <div className="text-[12px] text-white/60 truncate">{item.subtitle}</div>
              </div>
              {item.isActive && isPlaying ? (
                <div className="flex items-center gap-[2px] h-4 shrink-0">
                  <span className="w-[2.5px] h-4 rounded-full bg-white animate-eq-bar" />
                  <span className="w-[2.5px] h-2.5 rounded-full bg-white animate-eq-bar" style={{ animationDelay: '0.2s' }} />
                  <span className="w-[2.5px] h-3.5 rounded-full bg-white animate-eq-bar" style={{ animationDelay: '0.35s' }} />
                </div>
              ) : (
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all scale-90 group-hover:scale-100 shrink-0 shadow-md"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                >
                  <Play className="w-3.5 h-3.5 fill-current translate-x-[0.5px]" />
                </div>
              )}
            </button>
          );
        })}
      </section>
    </div>
  );
}
