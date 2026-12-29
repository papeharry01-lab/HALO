import { useState, useRef, useEffect } from 'react';
import {
  Heart,
  ListMusic,
  Maximize2,
  Mic2,
  MoreHorizontal,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  Laptop,
  Cpu,
} from 'lucide-react';
import { HERO_ECLIPSE_IMG, type UnifiedTrack } from '../types/music';
import { formatTime } from '../utils/lyrics';

interface PlayerBarProps {
  currentTrack: UnifiedTrack | null;
  isPlaying: boolean;
  progressMs: number;
  durationMs: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: 'off' | 'context' | 'track';
  liked: boolean;
  eqActive: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (ms: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  onOpenNowPlaying: () => void;
  onOpenAfterglow: () => void;
  onOpenEqualizer: () => void;
  onOpenDesktopTab: () => void;
  onOpenQueue: () => void;
}

export function PlayerBar({
  currentTrack,
  isPlaying,
  progressMs,
  durationMs,
  volume,
  muted,
  shuffle,
  repeat,
  liked,
  eqActive,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onOpenNowPlaying,
  onOpenAfterglow,
  onOpenEqualizer,
  onOpenDesktopTab,
  onOpenQueue,
}: PlayerBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDocClick);
    return () => window.removeEventListener('mousedown', onDocClick);
  }, [menuOpen]);

  const effectiveDuration = durationMs || currentTrack?.durationMs || 0;
  const pct = effectiveDuration > 0 ? Math.min(100, (progressMs / effectiveDuration) * 100) : 0;

  return (
    <footer className="px-3 pb-3 pt-1 shrink-0 select-none relative z-30">
      <div className="glass-dock h-[76px] px-4 flex items-center justify-between gap-4">
        {/* Left: Track info */}
        <div className="flex items-center gap-3 w-[28%] min-w-[200px]">
          <button
            type="button"
            onClick={onOpenNowPlaying}
            className="w-12 h-12 rounded-xl overflow-hidden shrink-0 ring-1 ring-white/15 cursor-pointer group relative"
            aria-label="Open Now Playing view"
          >
            <img
              src={currentTrack?.coverUrl || HERO_ECLIPSE_IMG}
              alt={currentTrack?.title || 'No track loaded'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onOpenNowPlaying}
                className="text-[13.5px] font-semibold text-[var(--text-main)] truncate hover:text-[var(--accent)] transition-colors cursor-pointer"
              >
                {currentTrack ? currentTrack.title : 'Ready to listen'}
              </button>
              {currentTrack && (
                <span className="text-[11px] font-mono-tabular text-[var(--text-subtle)] shrink-0">
                  {currentTrack.source === 'local' ? currentTrack.fileFormat?.toUpperCase() || 'LOCAL' : 'SPOTIFY'}
                </span>
              )}
            </div>
            <div className="text-[12px] text-[var(--text-muted)] truncate">
              {currentTrack ? currentTrack.artist : 'Connect Spotify or drop local audio'}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleLike}
            disabled={!currentTrack}
            aria-label={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
            className={`p-1.5 rounded-full transition-colors cursor-pointer disabled:opacity-30 ${
              liked
                ? 'text-[var(--accent)]'
                : 'text-[var(--text-subtle)] hover:text-[var(--text-main)]'
            }`}
          >
            <Heart className="w-4 h-4" fill={liked ? 'currentColor' : 'none'} />
          </button>
        </div>

        {/* Center: Transport + seek */}
        <div className="flex flex-col items-center justify-center flex-1 max-w-[520px] gap-1.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Toggle shuffle"
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                shuffle ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="p-1.5 rounded-full text-[var(--text-main)] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-10 h-10 rounded-full flex items-center justify-center shadow-[0_8px_24px_-6px_rgba(0,0,0,0.55)] transition-transform hover:scale-105 active:scale-95 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current translate-x-[1px]" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="p-1.5 rounded-full text-[var(--text-main)] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={`Repeat mode: ${repeat}`}
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                repeat !== 'off' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              {repeat === 'track' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex items-center gap-2.5 w-full">
            <span className="text-[11px] font-mono-tabular text-[var(--text-subtle)] w-9 text-right shrink-0">
              {formatTime(progressMs)}
            </span>
            <div className="relative flex-1 flex items-center h-4">
              <div className="w-full h-1 rounded-full bg-white/14 overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-150"
                  style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(1, effectiveDuration)}
                value={Math.min(progressMs, Math.max(1, effectiveDuration))}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label="Seek position"
                className="absolute inset-0 w-full opacity-0 cursor-pointer"
              />
            </div>
            <span className="text-[11px] font-mono-tabular text-[var(--text-subtle)] w-9 shrink-0">
              {formatTime(effectiveDuration)}
            </span>
          </div>
        </div>

        {/* Right: Utilities & volume */}
        <div className="flex items-center justify-end gap-1.5 w-[28%] min-w-[200px]">
          <button
            type="button"
            onClick={onOpenEqualizer}
            title="10-band Equalizer"
            aria-label="Open Equalizer"
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              eqActive
                ? 'text-[var(--accent)] hover:bg-white/10'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/10'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenNowPlaying}
            title="Synced Lyrics & Now Playing"
            aria-label="Open Synced Lyrics"
            className="p-2 rounded-full text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Mic2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenQueue}
            title="Queue"
            aria-label="Open Queue"
            className="p-2 rounded-full text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenAfterglow}
            title="Afterglow Cinema Mode"
            aria-label="Open Afterglow Cinema Mode"
            className="p-2 rounded-full text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
          </button>

          <div className="hidden lg:flex items-center gap-1.5 pl-1">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
            >
              {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={muted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label="Volume"
              className="glass-range w-20"
            />
          </div>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="More playback options"
              className="p-2 rounded-full text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 bottom-12 w-56 glass-dock p-1.5 animate-fade-slide-in z-50">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenNowPlaying();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] text-[var(--text-main)] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Mic2 className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Now playing & lyrics</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenEqualizer();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] text-[var(--text-main)] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Parametric equalizer</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenDesktopTab();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] text-[var(--text-main)] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Cpu className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Rust desktop (.exe / .dmg)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenAfterglow();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] text-[var(--text-main)] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Maximize2 className="w-4 h-4 text-[var(--text-muted)]" />
                    <span>Afterglow cinema</span>
                  </span>
                  <span className="text-[11px] font-mono-tabular text-[var(--text-subtle)]">F</span>
                </button>
                <div className="my-1 h-px bg-white/10" />
                <div className="flex items-center gap-2 px-3 py-1.5 text-[11.5px] text-[var(--text-subtle)]">
                  <Laptop className="w-3.5 h-3.5" />
                  <span>{currentTrack?.source === 'local' ? 'Local Web Audio engine' : 'Spotify Connect API'}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
