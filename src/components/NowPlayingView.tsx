import { useMemo, useState } from 'react';
import {
  ChevronDown,
  Heart,
  ListMusic,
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
} from 'lucide-react';
import { HERO_ECLIPSE_IMG, type AppSettings, type CinemaStyle, type LyricsState, type UnifiedTrack } from '../types/music';
import { findActiveLyricIndex, formatTime } from '../utils/lyrics';
import { OverglowDrawer } from './OverglowDrawer';

interface NowPlayingViewProps {
  currentTrack: UnifiedTrack | null;
  sourceLabel?: string;
  queue: UnifiedTrack[];
  isPlaying: boolean;
  progressMs: number;
  durationMs: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: 'off' | 'context' | 'track';
  liked: boolean;
  lyrics: LyricsState;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (ms: number) => void;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  onPlayFromQueue: (track: UnifiedTrack) => void;
  onOpenAfterglow: (style?: CinemaStyle) => void;
  onClose: () => void;
}

export function NowPlayingView({
  currentTrack,
  sourceLabel = 'Your library',
  queue,
  isPlaying,
  progressMs,
  durationMs,
  volume,
  muted,
  shuffle,
  repeat,
  liked,
  lyrics,
  settings,
  onUpdateSettings,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onPlayFromQueue,
  onOpenAfterglow,
  onClose,
}: NowPlayingViewProps) {
  const [lyricsOpen, setLyricsOpen] = useState(true);
  const [queueOpen, setQueueOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const coverUrl = currentTrack?.coverUrl || HERO_ECLIPSE_IMG;
  const effectiveDuration = durationMs || currentTrack?.durationMs || 0;
  const pct = effectiveDuration > 0 ? Math.min(100, (progressMs / effectiveDuration) * 100) : 0;

  const adjustedMs = progressMs + settings.lyricsTimingOffsetMs;
  const activeIdx = useMemo(() => findActiveLyricIndex(lyrics.synced, adjustedMs), [lyrics.synced, adjustedMs]);

  // Smooth left-to-right glowing sweep progress for active lyric line
  const sweepPct = useMemo(() => {
    if (activeIdx < 0 || !lyrics.synced[activeIdx]) return 100;
    const start = lyrics.synced[activeIdx].timeMs;
    const end = lyrics.synced[activeIdx + 1]?.timeMs ?? start + 4000;
    const span = Math.max(800, end - start);
    return Math.max(8, Math.min(100, ((adjustedMs - start) / span) * 108));
  }, [activeIdx, adjustedMs, lyrics.synced]);

  const isWaitingForFirst = lyrics.synced.length > 0 && activeIdx < 0;
  const look = settings.afterglowLook;

  const renderArtwork = (compact: boolean) => {
    if (look === 'vinyl') {
      return (
        <div className={`relative ${compact ? 'w-[280px] h-[280px] lg:w-[320px] lg:h-[320px]' : 'w-[340px] h-[340px] lg:w-[430px] lg:h-[430px]'} flex items-center justify-center shrink-0`}>
          {/* Realistic grooved black vinyl disc */}
          <div
            className={`relative w-full h-full rounded-full shadow-[0_30px_80px_rgba(0,0,0,0.75)] flex items-center justify-center ${
              isPlaying ? 'animate-slow-orbit' : ''
            }`}
            style={{
              animationDuration: '14s',
              background:
                'conic-gradient(from 35deg, #101012 0%, #2a282c 12%, #0c0c0d 25%, #1c1a1d 38%, #0e0e10 52%, #2c292e 65%, #0c0c0d 78%, #1e1c20 90%, #101012 100%)',
            }}
          >
            {/* Concentric vinyl grooves */}
            <div
              className="absolute inset-3 rounded-full pointer-events-none opacity-65"
              style={{
                background:
                  'repeating-radial-gradient(circle, transparent 0px, transparent 3px, rgba(255,255,255,0.06) 4px, transparent 5px)',
              }}
            />
            {/* Center album label */}
            <div className="relative w-[42%] h-[42%] rounded-full overflow-hidden ring-2 ring-black/60 shadow-inner">
              <img src={coverUrl} alt={currentTrack?.title || 'Vinyl'} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            </div>
            <div className="absolute w-3.5 h-3.5 rounded-full bg-[#161416] ring-1 ring-white/20" />
          </div>
          {/* Brushed silver turntable tonearm */}
          <div className="absolute -top-2 -right-3 w-20 h-56 pointer-events-none">
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-neutral-200 via-neutral-500 to-neutral-800 shadow-[0_8px_20px_rgba(0,0,0,0.65)] ml-auto flex items-center justify-center">
              <div className="w-6 h-6 rounded-full bg-neutral-900/90 border border-white/20" />
            </div>
            <div
              className="absolute top-6 right-5 w-[5px] h-[180px] rounded-full bg-gradient-to-r from-neutral-300 via-white to-neutral-400 origin-top shadow-[2px_4px_12px_rgba(0,0,0,0.6)] transition-transform duration-700"
              style={{ transform: isPlaying ? 'rotate(20deg)' : 'rotate(6deg)' }}
            >
              <div className="absolute -bottom-2 -left-1.5 w-4 h-7 rounded-sm bg-gradient-to-b from-white to-neutral-300 shadow" />
            </div>
          </div>
        </div>
      );
    }

    if (look === 'blackhole' || look === 'halo' || look === 'lightring') {
      return (
        <div className={`relative ${compact ? 'w-[280px] h-[280px] lg:w-[320px] lg:h-[320px]' : 'w-[340px] h-[340px] lg:w-[440px] lg:h-[440px]'} flex items-center justify-center shrink-0`}>
          {/* Swirling black hole accretion disk */}
          <div
            className={`absolute inset-[-28%] rounded-full blur-2xl opacity-75 pointer-events-none ${isPlaying ? 'animate-slow-orbit' : ''}`}
            style={{
              animationDuration: '32s',
              background:
                'conic-gradient(from 0deg, transparent, var(--glow-a), rgba(255,215,190,0.5), var(--glow-b), transparent, var(--glow-a), transparent)',
            }}
          />
          <div
            className="absolute inset-[-12%] rounded-full border border-white/15 pointer-events-none"
            style={{ transform: 'rotate(-16deg) scaleY(0.92)' }}
          />
          <div className="relative w-full h-full rounded-full overflow-hidden ring-2 ring-white/20 shadow-[0_28px_90px_rgba(0,0,0,0.75)]">
            <img src={coverUrl} alt={currentTrack?.title || 'Now playing'} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </div>
        </div>
      );
    }

    return (
      <div
        className={`relative ${
          compact ? 'w-[280px] h-[280px] lg:w-[330px] lg:h-[330px]' : 'w-[360px] h-[360px] lg:w-[460px] lg:h-[460px]'
        } rounded-[26px] overflow-hidden ring-1 ring-white/18 shadow-[0_32px_90px_rgba(0,0,0,0.6)] shrink-0 transition-transform duration-500`}
      >
        <img src={coverUrl} alt={currentTrack?.title || 'Now playing'} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
      </div>
    );
  };

  const lyricSizeClass =
    settings.lyricsSize === 'small'
      ? 'text-[22px] lg:text-[26px]'
      : settings.lyricsSize === 'large'
        ? 'text-[34px] lg:text-[42px]'
        : 'text-[28px] lg:text-[34px]';

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col overflow-hidden select-none animate-fade-slide-in"
      style={{
        backgroundColor: 'var(--bg-base)',
        ['--lyric-glow-alpha' as string]: String((settings.lyricGlow / 100) * 0.7),
      }}
    >
      {/* Dynamic blurred cover & aurora backdrop matching Screenshots 3, 4, 5, 7, 14, 15 */}
      <img
        src={coverUrl}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover scale-125 pointer-events-none transition-all duration-700"
        style={{
          filter: `blur(${Math.round(30 + (settings.blurStrength / 100) * 80)}px) brightness(${settings.backdropBrightness / 100})`,
          opacity: look === 'calm' || look === 'blackhole' ? 0.35 : 0.62,
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            look === 'blackhole'
              ? 'radial-gradient(circle at 30% 50%, rgba(160,90,65,0.28) 0%, rgba(12,8,10,0.88) 70%)'
              : 'radial-gradient(ellipse at 25% 20%, var(--glow-a) 0%, transparent 62%), radial-gradient(ellipse at 80% 80%, var(--glow-b) 0%, rgba(18,12,16,0.58) 72%)',
          opacity: Math.max(0.2, settings.glowIntensity / 100),
        }}
      />
      {/* Subtle drifting aurora rays */}
      {(look === 'aurora' || look === 'halo' || look === 'hologram' || look === 'lensflare') && (
        <div
          className="absolute inset-0 pointer-events-none animate-aurora-beam opacity-45"
          style={{
            background:
              'linear-gradient(125deg, transparent 20%, rgba(255,215,228,0.18) 38%, transparent 55%, rgba(200,175,255,0.14) 72%, transparent 88%)',
          }}
        />
      )}

      {/* Minimal top header: Back + From playlist / Right icons */}
      <header className="relative z-20 flex items-center justify-between px-6 pt-5 pb-2 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-2.5 text-[14px] font-medium text-white/80 hover:text-white transition-colors cursor-pointer"
        >
          <ChevronDown className="w-5 h-5" />
          <span className="truncate max-w-[320px]">From {sourceLabel}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            title="Looks, Adjust, Words & Cinema"
            aria-label="Open visual studio drawer"
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              drawerOpen ? 'bg-white text-[#1e1518]' : 'glass-surface text-white/80 hover:text-white hover:bg-white/14'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onOpenAfterglow()}
            title="Fullscreen Afterglow Cinema"
            aria-label="Open Afterglow Cinema"
            className="w-9 h-9 rounded-full glass-surface flex items-center justify-center text-white/80 hover:text-white hover:bg-white/14 transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main full-window split matching Overglow screenshots */}
      <main className="relative z-10 flex-1 min-h-0 flex items-center px-8 lg:px-14 pb-8 gap-10 lg:gap-16">
        {/* Left column: Artwork + Title/Controls */}
        <div
          className={`flex flex-col justify-center ${
            lyricsOpen ? 'w-[38%] min-w-[310px] max-w-[400px] gap-6' : 'flex-1 lg:flex-row lg:items-center lg:justify-center lg:gap-16'
          }`}
        >
          <div className={lyricsOpen ? 'self-center lg:self-start' : ''}>
            {renderArtwork(lyricsOpen)}
          </div>

          <div className={`${lyricsOpen ? 'w-full' : 'w-full max-w-[400px]'} space-y-4`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-display font-bold text-[26px] lg:text-[30px] leading-tight text-white truncate">
                  {currentTrack?.title || 'Ready to listen'}
                </h1>
                <p className="text-[14.5px] text-white/70 truncate mt-0.5">
                  {currentTrack?.artist || 'Connect Spotify or open local audio'}
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleLike}
                disabled={!currentTrack}
                aria-label={liked ? 'Unlike' : 'Like'}
                className={`p-2 rounded-full transition-colors cursor-pointer shrink-0 disabled:opacity-30 ${
                  liked ? 'text-[var(--accent)]' : 'text-white/70 hover:text-white'
                }`}
              >
                <Heart className="w-5 h-5" fill={liked ? 'currentColor' : 'none'} />
              </button>
            </div>

            {/* Thin progress bar with timecodes */}
            <div className="flex items-center gap-2.5">
              <span className="text-[11.5px] font-mono-tabular text-white/60 w-9 text-right">{formatTime(progressMs)}</span>
              <div className="relative flex-1 h-4 flex items-center group">
                <div className="w-full h-[3px] rounded-full bg-white/25 relative">
                  <div className="h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
                  <span
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-white shadow transition-transform group-hover:scale-125"
                    style={{ left: `${pct}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, effectiveDuration)}
                  value={Math.min(progressMs, Math.max(1, effectiveDuration))}
                  onChange={(e) => onSeek(Number(e.target.value))}
                  aria-label="Seek track"
                  className="absolute inset-0 w-full opacity-0 cursor-pointer"
                />
              </div>
              <span className="text-[11.5px] font-mono-tabular text-white/60 w-9">{formatTime(effectiveDuration)}</span>
            </div>

            {/* Overglow circular frosted transport buttons */}
            <div className="flex items-center justify-center gap-4 pt-1">
              <button
                type="button"
                onClick={onToggleShuffle}
                aria-label="Shuffle"
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  shuffle ? 'bg-white/20 text-[var(--accent)]' : 'bg-white/10 text-white/80 hover:bg-white/18'
                }`}
              >
                <Shuffle className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous"
                className="w-10 h-10 rounded-full flex items-center justify-center text-white/90 hover:bg-white/12 transition-colors cursor-pointer"
              >
                <SkipBack className="w-5 h-5 fill-current" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-14 h-14 rounded-full flex items-center justify-center shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current translate-x-[1px]" />}
              </button>
              <button
                type="button"
                onClick={onNext}
                aria-label="Next"
                className="w-10 h-10 rounded-full flex items-center justify-center text-white/90 hover:bg-white/12 transition-colors cursor-pointer"
              >
                <SkipForward className="w-5 h-5 fill-current" />
              </button>
              <button
                type="button"
                onClick={onCycleRepeat}
                aria-label="Repeat"
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  repeat !== 'off' ? 'bg-white/20 text-[var(--accent)]' : 'bg-white/10 text-white/80 hover:bg-white/18'
                }`}
              >
                {repeat === 'track' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
              </button>
            </div>

            {/* Bottom row: Volume slider + Lyrics / Queue / More matching Screenshots 3, 4, 14 */}
            <div className="flex items-center justify-between gap-4 pt-2">
              <div className="flex items-center gap-2 flex-1 max-w-[180px]">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label="Mute"
                  className="text-white/70 hover:text-white cursor-pointer"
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
                  className="glass-range flex-1"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLyricsOpen((v) => !v)}
                  title="Toggle synced lyrics"
                  aria-label="Toggle lyrics"
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    lyricsOpen ? 'bg-white/20 text-[var(--accent)]' : 'text-white/70 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Mic2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setQueueOpen((v) => !v)}
                  title="Toggle queue"
                  aria-label="Toggle queue"
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    queueOpen ? 'bg-white/20 text-[var(--accent)]' : 'text-white/70 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <ListMusic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen((v) => !v)}
                  title="Visual looks & cinema styles"
                  aria-label="More visual options"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Huge progressive glowing lyrics matching Screenshot 4 */}
        {lyricsOpen && (
          <div className="flex-1 min-w-0 h-full overflow-y-auto glass-scroll flex flex-col justify-center pr-6 relative">
            {lyrics.loading ? (
              <div className="flex items-center gap-2 justify-center py-20">
                <span className="w-2.5 h-2.5 rounded-full bg-white/80 animate-breathing-dot" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/80 animate-breathing-dot" style={{ animationDelay: '0.2s' }} />
                <span className="w-2.5 h-2.5 rounded-full bg-white/80 animate-breathing-dot" style={{ animationDelay: '0.4s' }} />
              </div>
            ) : lyrics.synced.length > 0 ? (
              <div className="space-y-6 py-16 text-center lg:text-left">
                {isWaitingForFirst && settings.showBreathingDots && (
                  <div className="flex items-center gap-2.5 justify-center lg:justify-start pb-2">
                    <span className="w-3 h-3 rounded-full bg-white animate-breathing-dot" />
                    <span className="w-3 h-3 rounded-full bg-white animate-breathing-dot" style={{ animationDelay: '0.22s' }} />
                    <span className="w-3 h-3 rounded-full bg-white animate-breathing-dot" style={{ animationDelay: '0.44s' }} />
                  </div>
                )}
                {lyrics.synced.map((line, idx) => {
                  const isActive = idx === activeIdx;
                  const distance = Math.abs(idx - Math.max(0, activeIdx));
                  if (distance > 8 && lyrics.synced.length > 18) return null;
                  return (
                    <button
                      key={`${line.timeMs}-${idx}`}
                      type="button"
                      onClick={() => onSeek(line.timeMs)}
                      className={`block w-full text-center lg:text-left font-bold leading-[1.22] tracking-tight transition-all duration-300 cursor-pointer ${
                        settings.lyricFontStyle === 'editorial' ? 'font-editorial italic' : 'font-display'
                      } ${lyricSizeClass} ${
                        isActive
                          ? 'lyric-glow-sweep scale-[1.015] origin-left'
                          : idx < activeIdx
                            ? 'text-white/30 hover:text-white/65'
                            : 'text-white/38 hover:text-white/75'
                      }`}
                      style={isActive ? ({ ['--sweep' as string]: `${sweepPct}%` }) : undefined}
                    >
                      {line.text}
                    </button>
                  );
                })}
              </div>
            ) : lyrics.plain ? (
              <div className="py-12 space-y-4 max-w-2xl">
                {lyrics.plain.split('\n').slice(0, 32).map((l, i) => (
                  <p key={i} className="font-display font-bold text-[24px] leading-snug text-white/70">
                    {l || '\u00a0'}
                  </p>
                ))}
              </div>
            ) : (
              <div className="text-center lg:text-left py-20 space-y-2">
                <p className="font-display text-[26px] font-bold text-white/45">
                  {currentTrack ? (lyrics.instrumental ? 'Instrumental' : 'No synced lyrics found') : 'Play a song to reveal live lyrics'}
                </p>
              </div>
            )}

            <div className="text-[11px] text-white/40 text-right pr-2 pb-2 shrink-0">
              {lyrics.source}
            </div>
          </div>
        )}
      </main>

      {/* Optional floating Queue drawer */}
      {queueOpen && !drawerOpen && (
        <aside className="fixed right-5 top-16 bottom-6 w-[320px] glass-drawer p-3 z-30 flex flex-col">
          <div className="flex items-center justify-between px-2 pb-2 border-b border-white/10">
            <span className="font-display font-bold text-[15px] text-white">Playing next</span>
            <button
              type="button"
              onClick={() => setQueueOpen(false)}
              className="text-[12px] text-white/60 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="flex-1 overflow-y-auto glass-scroll pt-2 space-y-1">
            {queue.length === 0 ? (
              <p className="p-4 text-[12.5px] text-white/45 text-center">Queue is empty.</p>
            ) : (
              queue.map((tr, i) => (
                <button
                  key={`${tr.id}-${i}`}
                  type="button"
                  onClick={() => onPlayFromQueue(tr)}
                  className={`w-full flex items-center gap-3 p-2 rounded-2xl text-left hover:bg-white/10 cursor-pointer ${
                    tr.id === currentTrack?.id ? 'bg-white/12' : ''
                  }`}
                >
                  <img
                    src={tr.coverUrl || HERO_ECLIPSE_IMG}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className={`text-[13px] font-semibold truncate ${tr.id === currentTrack?.id ? 'text-[var(--accent)]' : 'text-white'}`}>
                      {tr.title}
                    </div>
                    <div className="text-[11.5px] text-white/60 truncate">{tr.artist}</div>
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>
      )}

      {/* Floating 4-tab Overglow Drawer */}
      {drawerOpen && (
        <div className="fixed right-5 top-16 z-30">
          <OverglowDrawer
            coverUrl={coverUrl}
            settings={settings}
            defaultTab="looks"
            onUpdate={onUpdateSettings}
            onSelectCinema={(style) => {
              setDrawerOpen(false);
              onOpenAfterglow(style);
            }}
          />
        </div>
      )}
    </div>
  );
}
