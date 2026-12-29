import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ListMusic,
  Mic2,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { HERO_ECLIPSE_IMG, type AppSettings, type LyricsState, type UnifiedTrack } from '../types/music';
import { findActiveLyricIndex, formatTime } from '../utils/lyrics';

interface NowPlayingViewProps {
  currentTrack: UnifiedTrack | null;
  queue: UnifiedTrack[];
  isPlaying: boolean;
  progressMs: number;
  durationMs: number;
  shuffle: boolean;
  repeat: 'off' | 'context' | 'track';
  lyrics: LyricsState;
  settings: AppSettings;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (ms: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onPlayFromQueue: (track: UnifiedTrack) => void;
  onOpenAfterglow: () => void;
  onClose: () => void;
}

type SideTab = 'queue' | 'lyrics' | 'details';

export function NowPlayingView({
  currentTrack,
  queue,
  isPlaying,
  progressMs,
  durationMs,
  shuffle,
  repeat,
  lyrics,
  settings,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onPlayFromQueue,
  onOpenAfterglow,
  onClose,
}: NowPlayingViewProps) {
  const [showSidePanel, setShowSidePanel] = useState(true);
  const [sideTab, setSideTab] = useState<SideTab>('queue');

  const coverUrl = currentTrack?.coverUrl || HERO_ECLIPSE_IMG;
  const effectiveDuration = durationMs || currentTrack?.durationMs || 0;
  const pct = effectiveDuration > 0 ? Math.min(100, (progressMs / effectiveDuration) * 100) : 0;

  const activeIdx = useMemo(
    () => findActiveLyricIndex(lyrics.synced, progressMs + settings.lyricsTimingOffsetMs),
    [lyrics.synced, progressMs, settings.lyricsTimingOffsetMs],
  );

  const lyricSizeClass =
    settings.lyricsSize === 'small'
      ? 'text-[18px] md:text-[21px]'
      : settings.lyricsSize === 'large'
        ? 'text-[26px] md:text-[32px]'
        : 'text-[22px] md:text-[26px]';

  return (
    <div className="h-full flex flex-col gap-4 pb-2 animate-fade-slide-in">
      {/* Compact top control bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onClose}
          className="h-8 px-3 rounded-full glass-surface text-[12.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center gap-1.5 cursor-pointer"
        >
          <ChevronDown className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSidePanel((v) => !v)}
            className={`h-8 px-3.5 rounded-full glass-surface text-[12.5px] font-medium flex items-center gap-1.5 cursor-pointer ${
              showSidePanel ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span>Panel</span>
          </button>
          <button
            type="button"
            onClick={onOpenAfterglow}
            className="h-8 px-3.5 rounded-full text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Afterglow</span>
          </button>
        </div>
      </div>

      {/* Main split */}
      <div className="flex-1 min-h-0 flex gap-5">
        {/* Left: Luminous circular artwork + lyrics/controls */}
        <div className="flex-1 min-w-0 glass-panel relative overflow-hidden p-6 md:p-10 flex flex-col lg:flex-row items-center justify-center gap-10">
          {/* Gravitational halo backdrop */}
          <div
            className="absolute inset-0 pointer-events-none opacity-45"
            style={{
              background:
                'radial-gradient(48% 58% at 32% 50%, var(--glow-a) 0%, transparent 72%), radial-gradient(42% 52% at 68% 50%, var(--glow-b) 0%, transparent 75%)',
            }}
          />

          {/* Orbital artwork */}
          <div className="relative z-10 w-60 h-60 md:w-72 md:h-72 lg:w-80 lg:h-80 shrink-0 flex items-center justify-center">
            <div
              className="absolute inset-[-18%] rounded-full blur-3xl animate-pulse-halo pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle, rgba(232,180,153,0.45) 0%, rgba(155,70,120,0.28) 50%, transparent 75%)',
              }}
            />
            <div
              className={`absolute inset-[-10%] rounded-full border border-white/15 border-t-[var(--accent)]/70 pointer-events-none ${
                isPlaying ? 'animate-slow-orbit' : ''
              }`}
            />
            <div
              className={`absolute inset-[-20%] rounded-full border border-white/[0.08] border-b-[var(--accent)]/30 pointer-events-none ${
                isPlaying ? 'animate-slow-orbit' : ''
              }`}
              style={{ animationDuration: '46s', animationDirection: 'reverse' }}
            />
            <div className="w-full h-full rounded-full overflow-hidden ring-1 ring-white/25 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
              <img
                src={coverUrl}
                alt={currentTrack?.title || 'Now playing'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Right column: Track meta + synced lyrics stream */}
          <div className="relative z-10 flex-1 min-w-0 max-w-lg w-full flex flex-col gap-5 max-h-full">
            <div className="space-y-1.5 text-center lg:text-left">
              <h1 className="font-display text-[28px] md:text-[34px] font-bold text-[var(--text-main)] leading-tight truncate">
                {currentTrack?.title || 'No track selected'}
              </h1>
              <p className="text-[15px] text-[var(--text-muted)] truncate">
                {currentTrack?.artist || 'Connect Spotify or open a local audio file'}
              </p>
            </div>

            {/* Compact transport */}
            <div className="space-y-2">
              <div className="relative h-4 flex items-center">
                <div className="w-full h-1 rounded-full bg-white/15 overflow-hidden">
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
              <div className="flex items-center justify-between text-[11.5px] font-mono-tabular text-[var(--text-subtle)]">
                <span>{formatTime(progressMs)}</span>
                <span>{formatTime(effectiveDuration)}</span>
              </div>

              <div className="flex items-center justify-center lg:justify-start gap-4 pt-1">
                <button
                  type="button"
                  onClick={onToggleShuffle}
                  aria-label="Shuffle"
                  className={`p-2 rounded-full cursor-pointer ${shuffle ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}
                >
                  <Shuffle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onPrev}
                  aria-label="Previous"
                  className="p-2 rounded-full text-[var(--text-main)] hover:bg-white/10 cursor-pointer"
                >
                  <SkipBack className="w-5 h-5 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={onTogglePlay}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                >
                  {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current translate-x-[1px]" />}
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  aria-label="Next"
                  className="p-2 rounded-full text-[var(--text-main)] hover:bg-white/10 cursor-pointer"
                >
                  <SkipForward className="w-5 h-5 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={onCycleRepeat}
                  aria-label="Repeat"
                  className={`p-2 rounded-full cursor-pointer ${repeat !== 'off' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}
                >
                  {repeat === 'track' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Inline synced lyrics preview */}
            <div className="flex-1 min-h-[140px] max-h-[260px] overflow-y-auto glass-scroll pr-2 space-y-2.5 pt-2">
              {lyrics.loading ? (
                <p className="text-[14px] text-[var(--text-subtle)]">Fetching synced lyrics from LRCLIB...</p>
              ) : lyrics.synced.length > 0 ? (
                lyrics.synced.map((line, idx) => {
                  const isActive = idx === activeIdx;
                  const isPast = idx < activeIdx;
                  return (
                    <button
                      key={`${line.timeMs}-${idx}`}
                      type="button"
                      onClick={() => onSeek(line.timeMs)}
                      className={`block w-full text-left font-display font-bold leading-snug transition-all duration-200 cursor-pointer ${lyricSizeClass} ${
                        isActive
                          ? 'text-[var(--text-main)] opacity-100 scale-[1.01] origin-left'
                          : isPast
                            ? 'text-[var(--text-muted)] opacity-45 hover:opacity-80'
                            : 'text-[var(--text-muted)] opacity-35 hover:opacity-80'
                      }`}
                    >
                      {line.text}
                    </button>
                  );
                })
              ) : lyrics.plain ? (
                <p className="text-[14.5px] text-[var(--text-muted)] whitespace-pre-line leading-relaxed">
                  {lyrics.plain}
                </p>
              ) : (
                <div className="flex items-center gap-2 text-[13px] text-[var(--text-subtle)] pt-2">
                  <Mic2 className="w-4 h-4" />
                  <span>
                    {currentTrack
                      ? lyrics.instrumental
                        ? 'Instrumental track.'
                        : 'No synced lyrics available for this track on LRCLIB.'
                      : 'Play a song to load live synced lyrics from LRCLIB.'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Optional right-hand slide panel matching 00:35-00:41 of the video */}
        {showSidePanel && (
          <aside className="hidden xl:flex flex-col w-[300px] shrink-0 glass-panel overflow-hidden">
            <div className="flex items-center gap-1 p-2 border-b border-white/8">
              {(['queue', 'lyrics', 'details'] as SideTab[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSideTab(tab)}
                  className={`flex-1 py-1.5 rounded-lg text-[12.5px] font-medium capitalize cursor-pointer transition-colors ${
                    sideTab === tab
                      ? 'bg-white/14 text-[var(--text-main)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto glass-scroll p-2.5 space-y-1">
              {sideTab === 'queue' && (
                <>
                  {queue.length === 0 ? (
                    <p className="p-4 text-[12.5px] text-[var(--text-subtle)] text-center">
                      Your playback queue is empty.
                    </p>
                  ) : (
                    queue.map((tr, i) => (
                      <button
                        key={`${tr.id}-${i}`}
                        type="button"
                        onClick={() => onPlayFromQueue(tr)}
                        className={`w-full flex items-center gap-2.5 p-1.5 rounded-xl text-left hover:bg-white/8 cursor-pointer transition-colors ${
                          tr.id === currentTrack?.id ? 'bg-white/10' : ''
                        }`}
                      >
                        <div className="w-9 h-9 rounded-lg overflow-hidden bg-white/8 shrink-0 flex items-center justify-center">
                          {tr.coverUrl ? (
                            <img src={tr.coverUrl} alt={tr.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          ) : (
                            <Music2 className="w-4 h-4 text-[var(--text-subtle)]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className={`text-[12.5px] font-medium truncate ${tr.id === currentTrack?.id ? 'text-[var(--accent)]' : 'text-[var(--text-main)]'}`}>
                            {tr.title}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate">{tr.artist}</div>
                        </div>
                        <span className="font-mono-tabular text-[11px] text-[var(--text-subtle)] shrink-0">
                          {formatTime(tr.durationMs)}
                        </span>
                      </button>
                    ))
                  )}
                </>
              )}

              {sideTab === 'lyrics' && (
                <div className="p-2 space-y-2">
                  {lyrics.synced.length > 0 ? (
                    lyrics.synced.map((l, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => onSeek(l.timeMs)}
                        className={`block w-full text-left text-[13px] cursor-pointer transition-colors ${
                          i === activeIdx ? 'text-[var(--accent)] font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                        }`}
                      >
                        {l.text}
                      </button>
                    ))
                  ) : (
                    <p className="text-[12.5px] text-[var(--text-subtle)]">
                      {lyrics.plain || 'No lyrics loaded yet.'}
                    </p>
                  )}
                </div>
              )}

              {sideTab === 'details' && (
                <div className="p-2.5 space-y-3 text-[12.5px]">
                  <div className="aspect-square rounded-xl overflow-hidden bg-white/8">
                    <img src={coverUrl} alt={currentTrack?.title || 'Track'} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </div>
                  <div className="space-y-1.5">
                    <div>
                      <span className="text-[var(--text-subtle)]">Title: </span>
                      <span className="text-[var(--text-main)]">{currentTrack?.title || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-subtle)]">Artist: </span>
                      <span className="text-[var(--text-main)]">{currentTrack?.artist || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-subtle)]">Album: </span>
                      <span className="text-[var(--text-main)]">{currentTrack?.album || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-subtle)]">Source: </span>
                      <span className="text-[var(--text-main)]">
                        {currentTrack ? (currentTrack.source === 'local' ? 'Local Web Audio' : 'Spotify API') : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-subtle)]">Lyrics: </span>
                      <span className="text-[var(--text-main)]">{lyrics.source}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
