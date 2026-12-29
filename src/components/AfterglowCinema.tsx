import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Heart,
  Maximize2,
  Mic2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
} from 'lucide-react';
import { CINEMA_STYLES } from '../data/themes';
import {
  HERO_ECLIPSE_IMG,
  type AppSettings,
  type LyricsState,
  type UnifiedTrack,
} from '../types/music';
import { audioEngine } from '../utils/audioEngine';
import { findActiveLyricIndex, formatTime } from '../utils/lyrics';
import { OverglowDrawer } from './OverglowDrawer';

interface AfterglowCinemaProps {
  currentTrack: UnifiedTrack | null;
  queue: UnifiedTrack[];
  isPlaying: boolean;
  progressMs: number;
  durationMs: number;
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
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  onClose: () => void;
}

export function AfterglowCinema({
  currentTrack,
  queue,
  isPlaying,
  progressMs,
  durationMs,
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
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onClose,
}: AfterglowCinemaProps) {
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [nowClock, setNowClock] = useState(() => new Date());
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const id = setInterval(() => setNowClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Audio-reactive stardust / visualizer canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let phase = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const density = Math.max(12, Math.round((settings.particleDensity / 100) * 110));
    const stars = Array.from({ length: density }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.6,
      s: 0.25 + Math.random() * 0.75,
    }));

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      const energy = audioEngine.getBassEnergy();
      const speed = settings.energySaver ? 0.004 : settings.reduceMotion ? 0 : 0.008 + energy * 0.025;
      phase += speed;
      ctx.clearRect(0, 0, w, h);

      const look = settings.afterglowLook;
      if (look === 'soundbars' || look === 'peaks') {
        const spec = audioEngine.getSpectrum();
        const bars = 56;
        const bw = w / bars;
        for (let i = 0; i < bars; i++) {
          const val = spec
            ? spec[i % spec.length] / 255
            : isPlaying
              ? 0.12 + Math.abs(Math.sin(phase * 3 + i * 0.35)) * 0.42
              : 0.05;
          const bh = Math.max(6, val * h * 0.38);
          ctx.fillStyle = `rgba(243, 181, 196, ${0.14 + val * 0.28})`;
          ctx.fillRect(i * bw + 3, h - bh, Math.max(3, bw - 6), bh);
        }
      } else if (look === 'waves' || look === 'strings' || look === 'soundwave') {
        for (let layer = 0; layer < 3; layer++) {
          ctx.beginPath();
          const baseY = h * (0.5 + layer * 0.09);
          for (let x = 0; x <= w; x += 24) {
            const amp = (20 + energy * 56 + layer * 12) * (isPlaying ? 1 : 0.35);
            const y = baseY + Math.sin(x * 0.005 + phase * (2 + layer) + layer) * amp;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle =
            layer === 0
              ? 'rgba(243,181,196,0.34)'
              : layer === 1
                ? 'rgba(195,125,175,0.24)'
                : 'rgba(135,175,235,0.18)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      } else if (look === 'rain') {
        ctx.strokeStyle = 'rgba(255, 225, 235, 0.18)';
        ctx.lineWidth = 1;
        stars.forEach((st) => {
          const px = st.x * w;
          const py = ((st.y + phase * 0.65 * st.s) % 1) * h;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - 2, py + 18 + st.s * 14);
          ctx.stroke();
        });
      } else {
        // Gentle floating dust motes / fireflies
        stars.forEach((st) => {
          const px = ((st.x + Math.sin(phase * st.s + st.y * 10) * 0.02) % 1) * w;
          const py = ((st.y - phase * 0.015 * st.s + 1) % 1) * h;
          const alpha = look === 'fireflies' ? 0.3 + st.s * 0.55 : 0.18 + st.s * 0.38;
          ctx.fillStyle = `rgba(255, 235, 240, ${alpha})`;
          ctx.beginPath();
          ctx.arc(px, py, st.r * (look === 'fireflies' ? 1.8 : 1), 0, Math.PI * 2);
          ctx.fill();
        });
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [settings.afterglowLook, settings.energySaver, settings.reduceMotion, settings.particleDensity, isPlaying]);

  const coverUrl = currentTrack?.coverUrl || HERO_ECLIPSE_IMG;
  const adjustedMs = progressMs + settings.lyricsTimingOffsetMs;
  const activeIdx = useMemo(() => findActiveLyricIndex(lyrics.synced, adjustedMs), [lyrics.synced, adjustedMs]);

  const currentLine =
    activeIdx >= 0 && lyrics.synced[activeIdx]
      ? lyrics.synced[activeIdx].text
      : currentTrack?.title || 'Afterglow Cinema';
  const prevLine = activeIdx > 0 ? lyrics.synced[activeIdx - 1]?.text : '';
  const nextLine =
    activeIdx >= 0 && activeIdx < lyrics.synced.length - 1
      ? lyrics.synced[activeIdx + 1]?.text
      : currentTrack?.artist || '';

  const sweepPct = useMemo(() => {
    if (activeIdx < 0 || !lyrics.synced[activeIdx]) return 100;
    const start = lyrics.synced[activeIdx].timeMs;
    const end = lyrics.synced[activeIdx + 1]?.timeMs ?? start + 3800;
    return Math.max(10, Math.min(100, ((adjustedMs - start) / Math.max(800, end - start)) * 108));
  }, [activeIdx, adjustedMs, lyrics.synced]);

  const effectiveDuration = durationMs || currentTrack?.durationMs || 0;
  const pct = effectiveDuration > 0 ? Math.min(100, (progressMs / effectiveDuration) * 100) : 0;
  const remainingMs = Math.max(0, effectiveDuration - progressMs);
  const clockText = nowClock.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?[AP]M/i, '');
  const styleLabel = CINEMA_STYLES.find((c) => c.id === settings.cinemaStyle)?.label || 'Cinema';

  // Split active line into words for Lyric focus coral block highlight
  const renderPosterWords = (line: string) => {
    const words = line.split(/\s+/).filter(Boolean);
    const activeWordIdx = Math.min(
      Math.max(0, words.length - 1),
      Math.floor((sweepPct / 100) * words.length),
    );
    return words.map((w, i) => {
      const isHit = i === activeWordIdx;
      const isPast = i < activeWordIdx;
      if (isHit) {
        return (
          <span
            key={i}
            className="inline-block px-3 py-0.5 mx-1 rounded-[16px] text-white shadow-[0_12px_36px_rgba(242,84,101,0.45)]"
            style={{ backgroundColor: '#ee5264' }}
          >
            {w}
          </span>
        );
      }
      return (
        <span
          key={i}
          className={`inline-block mx-1.5 transition-opacity duration-200 ${
            isPast ? 'text-white' : 'text-white/38'
          }`}
        >
          {w}
        </span>
      );
    });
  };

  const artPool = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const t of [currentTrack, ...queue]) {
      if (t?.coverUrl && !seen.has(t.coverUrl)) {
        seen.add(t.coverUrl);
        list.push(t.coverUrl);
      }
    }
    if (list.length === 0) list.push(HERO_ECLIPSE_IMG);
    return list;
  }, [currentTrack, queue]);

  const renderStage = () => {
    const style = settings.cinemaStyle;

    // Screenshots 2 & 8: HUGE mixed-typography Lyric focus poster with coral word highlight!
    if (style === 'lyricfocus') {
      return (
        <div className="w-full h-full flex flex-col justify-center px-8 lg:px-14 overflow-hidden select-none">
          {prevLine && (
            <div className="font-editorial italic font-bold text-[clamp(2.8rem,6.5vw,5.8rem)] leading-[1.02] text-white/30 truncate">
              {prevLine}
            </div>
          )}
          <div className="font-display font-extrabold uppercase tracking-[-0.03em] text-[clamp(3.2rem,7.8vw,6.8rem)] leading-[1.03] text-white my-2">
            {renderPosterWords(currentLine)}
          </div>
          {nextLine && (
            <div className="font-editorial italic font-bold text-[clamp(2.4rem,5.5vw,5rem)] leading-[1.04] text-white/32 truncate mt-1">
              {nextLine}
            </div>
          )}
        </div>
      );
    }

    // Screenshot 13: Gigantic hollow-outlined clock filled from bottom up with pink progress!
    if (style === 'bigclock') {
      return (
        <div className="flex flex-col items-center justify-center w-full px-6 text-center relative">
          <div className="relative font-display font-extrabold text-[clamp(7rem,24vw,19rem)] leading-none tracking-[-0.04em] tabular-nums select-none">
            {/* Hollow outline base */}
            <span
              className="block"
              style={{
                color: 'transparent',
                WebkitTextStroke: '2px rgba(255,235,242,0.52)',
              }}
            >
              {clockText}
            </span>
            {/* Liquid pink fill rising with playback progress */}
            <span
              className="block absolute inset-0 overflow-hidden transition-[clip-path] duration-300"
              style={{
                color: 'var(--accent)',
                clipPath: `inset(${100 - Math.max(12, pct)}% 0 0 0)`,
                filter: 'drop-shadow(0 0 32px rgba(243,181,196,0.5))',
              }}
            >
              {clockText}
            </span>
          </div>

          <p
            className="mt-6 font-display font-bold text-[clamp(1.6rem,3.4vw,2.8rem)] leading-tight max-w-4xl lyric-glow-sweep"
            style={{ ['--sweep' as string]: `${sweepPct}%` }}
          >
            {currentLine}
          </p>
        </div>
      );
    }

    // Screenshot 9: Spotlight beams + glowing clock top-center + swept lyrics!
    if (style === 'spotlight') {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center px-8 text-center relative">
          <div
            className="absolute top-0 left-1/2 -translate-x-1/2 w-[78vw] h-[88vh] pointer-events-none opacity-55"
            style={{
              background:
                'conic-gradient(from 180deg at 50% -10%, transparent 125deg, rgba(255,215,228,0.34) 168deg, rgba(255,215,228,0.5) 180deg, rgba(255,215,228,0.34) 192deg, transparent 235deg)',
              filter: 'blur(24px)',
            }}
          />
          <div className="relative z-10 font-display font-extrabold text-[clamp(3.8rem,7vw,5.6rem)] leading-none text-white drop-shadow-[0_0_28px_rgba(255,225,235,0.45)] tabular-nums mb-10">
            {clockText}
          </div>
          <div className="relative z-10 space-y-3 max-w-5xl">
            {prevLine && <p className="font-display text-[20px] font-semibold text-white/55">{prevLine}</p>}
            <p
              className="font-display font-extrabold text-[clamp(2.6rem,5.8vw,4.8rem)] leading-[1.08] tracking-tight lyric-glow-sweep text-balance"
              style={{ ['--sweep' as string]: `${sweepPct}%` }}
            >
              {currentLine}
            </p>
            {nextLine && <p className="font-display text-[20px] font-semibold text-white/55">{nextLine}</p>}
          </div>
        </div>
      );
    }

    // Screenshot 6: Covers fan gallery + glowing lyric below!
    if (style === 'covers' || style === 'glasscards') {
      return (
        <div className="flex flex-col items-center justify-center gap-10 px-6 w-full max-w-6xl">
          <div className="flex items-center justify-center relative">
            {artPool[1] && (
              <img
                src={artPool[1]}
                alt=""
                referrerPolicy="no-referrer"
                className="hidden md:block w-52 h-52 rounded-3xl object-cover shadow-2xl -mr-12 opacity-65 scale-90 -rotate-3"
              />
            )}
            <img
              src={coverUrl}
              alt={currentTrack?.title || 'Current'}
              referrerPolicy="no-referrer"
              className="relative z-10 w-64 h-64 md:w-80 md:h-80 rounded-[28px] object-cover ring-1 ring-white/25 shadow-[0_32px_90px_rgba(0,0,0,0.68)]"
            />
            {artPool[2] && (
              <img
                src={artPool[2]}
                alt=""
                referrerPolicy="no-referrer"
                className="hidden md:block w-52 h-52 rounded-3xl object-cover shadow-2xl -ml-12 opacity-65 scale-90 rotate-3"
              />
            )}
          </div>
          <div className="text-center space-y-2.5 max-w-4xl">
            {prevLine && <p className="font-display text-[18px] font-semibold text-white/55">{prevLine}</p>}
            <p
              className="font-display font-extrabold text-[clamp(2rem,4.5vw,3.8rem)] leading-tight lyric-glow-sweep"
              style={{ ['--sweep' as string]: `${sweepPct}%` }}
            >
              {currentLine}
            </p>
            {nextLine && <p className="font-display text-[18px] font-semibold text-white/55">{nextLine}</p>}
          </div>
        </div>
      );
    }

    // Screenshot 10: Ambient (Left pill meters + countdown + queue | Center cover + frosted card | Right lyric)
    if (style === 'ambient') {
      return (
        <div className="w-full max-w-6xl mx-auto px-8 grid grid-cols-1 lg:grid-cols-[260px_1fr_280px] gap-10 items-center">
          {/* Left column */}
          <div className="hidden lg:flex flex-col gap-5">
            <div className="flex items-end gap-1.5 h-16">
              {Array.from({ length: 8 }).map((_, i) => (
                <span
                  key={i}
                  className={`w-2.5 rounded-full border border-white/30 ${i === 0 ? 'bg-[var(--accent)] h-16' : 'h-16 bg-transparent'} ${isPlaying && i < 4 ? 'animate-eq-bar' : ''}`}
                  style={{ animationDelay: `${i * 0.12}s` }}
                />
              ))}
            </div>
            <div className="font-display text-[44px] font-light text-white/85 tabular-nums leading-none">
              -{formatTime(remainingMs)}
            </div>
            <div className="space-y-2.5 pt-2">
              <div className="text-[13px] font-bold text-white/90">Playing next</div>
              {queue.slice(0, 4).map((tr, i) => (
                <div key={`${tr.id}-${i}`} className="flex items-center gap-3">
                  <span className="w-3.5 h-3.5 rounded-full border border-white/50 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-white truncate">{tr.title}</div>
                    <div className="text-[11.5px] text-white/55 truncate">{tr.artist}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Center cover + frosted track info card */}
          <div className="flex flex-col items-center gap-4">
            <img
              src={coverUrl}
              alt={currentTrack?.title || 'Ambient'}
              referrerPolicy="no-referrer"
              className="w-72 h-72 md:w-80 md:h-80 rounded-[28px] object-cover ring-1 ring-white/20 shadow-[0_28px_70px_rgba(0,0,0,0.62)]"
            />
            <div className="glass-surface w-full max-w-[320px] rounded-2xl px-5 py-3.5 text-center space-y-2">
              <div className="font-display text-[17px] font-bold text-white truncate">{currentTrack?.title || 'Ambient'}</div>
              <div className="text-[12.5px] text-white/65 truncate">{currentTrack?.artist || 'Halo'}</div>
              <div className="flex items-center gap-2 pt-1">
                <span className="text-[10.5px] font-mono-tabular text-white/55">{formatTime(progressMs)}</span>
                <div className="flex-1 h-1 rounded-full bg-white/18 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }} />
                </div>
                <span className="text-[10.5px] font-mono-tabular text-white/55">{formatTime(effectiveDuration)}</span>
              </div>
            </div>
          </div>

          {/* Right subtle lyric */}
          <div className="hidden lg:flex flex-col gap-3">
            {prevLine && <p className="font-display text-[20px] font-bold text-white/35">{prevLine}</p>}
            <p className="font-display text-[24px] font-bold text-white leading-snug">{currentLine}</p>
            {nextLine && <p className="font-display text-[19px] font-bold text-white/40">{nextLine}</p>}
          </div>
        </div>
      );
    }

    // Screenshot 12: Messages (iMessage-style speech bubbles!)
    if (style === 'messages') {
      return (
        <div className="max-w-3xl w-full mx-auto px-6 space-y-5">
          {prevLine && (
            <div className="mr-auto max-w-[72%] px-6 py-4 rounded-[30px] rounded-bl-lg bg-black/38 backdrop-blur-xl text-[24px] font-display font-bold text-white/82 shadow-xl">
              {prevLine}
            </div>
          )}
          <div
            className="ml-auto max-w-[82%] px-7 py-5 rounded-[34px] rounded-br-lg text-[clamp(1.8rem,4vw,3.1rem)] font-display font-extrabold leading-tight shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
            style={{ backgroundColor: 'var(--glow-a)', color: '#fff' }}
          >
            {currentLine}
          </div>
          {settings.showBreathingDots && (
            <div className="mr-auto inline-flex items-center gap-2 px-5 py-3.5 rounded-full bg-black/36 backdrop-blur-xl">
              <span className="w-2.5 h-2.5 rounded-full bg-white animate-breathing-dot" />
              <span className="w-2.5 h-2.5 rounded-full bg-white/70 animate-breathing-dot" style={{ animationDelay: '0.2s' }} />
              <span className="w-2.5 h-2.5 rounded-full bg-white/55 animate-breathing-dot" style={{ animationDelay: '0.4s' }} />
            </div>
          )}
        </div>
      );
    }

    // Screenshot 11: Flight (floating scattered album covers behind glowing swept lyrics!)
    if (style === 'flight' || style === 'orbit') {
      const positions = [
        'top-[16%] left-[32%] w-28 h-28 -rotate-6 opacity-80',
        'bottom-[18%] left-[18%] w-36 h-36 rotate-3 opacity-85',
        'top-[24%] right-[22%] w-32 h-32 rotate-6 opacity-75',
        'bottom-[22%] right-[26%] w-28 h-28 -rotate-3 opacity-80',
        'top-[42%] left-[52%] w-24 h-24 opacity-60',
      ];
      return (
        <div className="relative w-full h-full flex items-center justify-center overflow-hidden px-6">
          {positions.map((cls, i) => (
            <img
              key={i}
              src={artPool[i % artPool.length]}
              alt=""
              referrerPolicy="no-referrer"
              className={`absolute rounded-2xl object-cover shadow-2xl pointer-events-none ${cls}`}
            />
          ))}
          <div className="relative z-10 text-center space-y-2.5 max-w-4xl">
            <p
              className="font-display font-extrabold text-[clamp(2.4rem,5.6vw,4.8rem)] leading-[1.06] lyric-glow-sweep text-balance"
              style={{ ['--sweep' as string]: `${sweepPct}%` }}
            >
              {currentLine}
            </p>
            {nextLine && <p className="font-display font-bold text-[clamp(1.4rem,3vw,2.4rem)] text-white/45">{nextLine}</p>}
          </div>
        </div>
      );
    }

    // Disc / Tunnel / Magazine / Music video / Stage
    if (style === 'disc') {
      return (
        <div className="flex flex-col items-center justify-center gap-8 text-center px-6">
          <div className="relative w-72 h-72 md:w-80 md:h-80 flex items-center justify-center">
            <div className="absolute inset-[-14%] rounded-full border border-white/12 animate-slow-orbit" />
            <div
              className={`w-full h-full rounded-full overflow-hidden ring-2 ring-white/25 shadow-[0_24px_70px_rgba(0,0,0,0.65)] ${
                isPlaying ? 'animate-slow-orbit' : ''
              }`}
              style={{ animationDuration: '18s' }}
            >
              <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            </div>
            <div className="absolute w-12 h-12 rounded-full bg-[#120d10]/85 border border-white/25" />
          </div>
          <p
            className="font-display font-bold text-[clamp(1.8rem,3.6vw,3rem)] lyric-glow-sweep max-w-3xl"
            style={{ ['--sweep' as string]: `${sweepPct}%` }}
          >
            {currentLine}
          </p>
        </div>
      );
    }

    if (style === 'tunnel') {
      return (
        <div className="relative w-full h-full flex items-center justify-center px-6">
          {[1, 2, 3, 4].map((ring) => (
            <div
              key={ring}
              className="absolute rounded-[32px] border border-[var(--accent)]/25 pointer-events-none"
              style={{
                width: `${28 + ring * 16}vw`,
                height: `${24 + ring * 16}vh`,
                opacity: 1 - ring * 0.18,
              }}
            />
          ))}
          <div className="relative z-10 text-center space-y-2 max-w-3xl">
            <h2 className="font-display font-extrabold text-[clamp(2.2rem,5vw,4.2rem)] text-white">{currentTrack?.title || 'Afterglow'}</h2>
            <p className="text-[16px] text-white/70">{currentTrack?.artist || 'Halo'}</p>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col lg:flex-row items-center justify-center gap-12 px-8 max-w-6xl w-full">
        <img
          src={coverUrl}
          alt={currentTrack?.title || 'Afterglow'}
          referrerPolicy="no-referrer"
          className="w-72 h-72 md:w-96 md:h-96 rounded-[30px] object-cover ring-1 ring-white/25 shadow-[0_32px_90px_rgba(0,0,0,0.68)] shrink-0"
        />
        <div className="flex-1 min-w-0 text-center lg:text-left space-y-4">
          <div className="w-10 h-1 rounded-full mx-auto lg:mx-0" style={{ backgroundColor: 'var(--accent)' }} />
          <h2
            className="font-editorial italic font-bold text-[clamp(2.4rem,5vw,4.4rem)] leading-[1.06] lyric-glow-sweep text-balance"
            style={{ ['--sweep' as string]: `${sweepPct}%` }}
          >
            {currentLine}
          </h2>
          <p className="text-[16px] text-white/70">
            {currentTrack ? `${currentTrack.title} · ${currentTrack.artist}` : 'Halo Cinema'}
          </p>
          {nextLine && <p className="text-[15px] text-white/45">{nextLine}</p>}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden select-none animate-fade-slide-in"
      style={{
        backgroundColor: 'var(--bg-base)',
        ['--lyric-glow-alpha' as string]: String((settings.lyricGlow / 100) * 0.72),
      }}
    >
      {/* Dynamic album-art wash matching Overglow */}
      <img
        src={coverUrl}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover scale-125 pointer-events-none"
        style={{
          filter: `blur(${Math.round(40 + (settings.blurStrength / 100) * 70)}px) brightness(${settings.backdropBrightness / 100})`,
          opacity: 0.65,
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 20% 25%, var(--glow-a) 0%, transparent 62%), radial-gradient(ellipse at 85% 80%, var(--glow-b) 0%, rgba(16,10,14,0.62) 78%)',
          opacity: Math.max(0.25, settings.glowIntensity / 100),
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* Top row matching Overglow screenshots: Track thumbnail top-left | mode name center | toggle/exit top-right */}
      <div className="relative z-20 flex items-center justify-between px-6 pt-5 shrink-0">
        <div className="flex items-center gap-3 min-w-0 max-w-[300px]">
          <img
            src={coverUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-2xl object-cover ring-1 ring-white/20 shadow-lg shrink-0"
          />
          <div className="min-w-0">
            <div className="font-display font-bold text-[15px] text-white truncate">{currentTrack?.title || 'Afterglow'}</div>
            <div className="text-[12.5px] text-white/70 truncate">{currentTrack?.artist || 'Halo'}</div>
          </div>
        </div>

        <span className="hidden md:block text-[13.5px] font-semibold text-white/60">{styleLabel}</span>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            title="Toggle Looks / Adjust / Words / Cinema"
            aria-label="Toggle studio drawer"
            className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
              drawerOpen ? 'bg-white text-[#1e1518]' : 'glass-surface text-white/85 hover:bg-white/15'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Exit Afterglow (Esc)"
            aria-label="Exit Afterglow"
            className="w-9 h-9 rounded-full glass-surface flex items-center justify-center text-white/85 hover:text-white hover:bg-white/20 cursor-pointer"
          >
            {drawerOpen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Floating 4-tab Overglow Drawer */}
      {drawerOpen && (
        <div className="fixed right-5 top-16 z-30">
          <OverglowDrawer
            coverUrl={coverUrl}
            settings={settings}
            defaultTab="cinema"
            onUpdate={onUpdateSettings}
          />
        </div>
      )}

      {/* Main Cinema stage */}
      <main className="relative z-10 flex-1 flex items-center justify-center min-h-0">
        {renderStage()}
      </main>

      {/* Bottom transport dock matching Overglow screenshots */}
      <div className="relative z-20 px-6 pb-5 pt-2 flex flex-col items-center gap-2.5 shrink-0">
        <div className="flex items-center gap-3 w-full max-w-[560px]">
          <span className="text-[11.5px] font-mono-tabular text-white/65 w-10 text-right">{formatTime(progressMs)}</span>
          <div className="relative flex-1 h-4 flex items-center group">
            <div className="w-full h-[3px] rounded-full bg-white/25 relative">
              <div className="h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
              <span
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-white shadow"
                style={{ left: `${pct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(1, effectiveDuration)}
              value={Math.min(progressMs, Math.max(1, effectiveDuration))}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Seek cinema playback"
              className="absolute inset-0 w-full opacity-0 cursor-pointer"
            />
          </div>
          <span className="text-[11.5px] font-mono-tabular text-white/65 w-10">{formatTime(effectiveDuration)}</span>
        </div>

        <div className="w-full flex items-center justify-between">
          <span className="text-[11px] text-white/40 w-16">{lyrics.source}</span>
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={onToggleLike}
              disabled={!currentTrack}
              aria-label="Like"
              className={`p-2 rounded-full cursor-pointer disabled:opacity-35 ${liked ? 'text-[var(--accent)]' : 'text-white/80 hover:text-white'}`}
            >
              <Heart className="w-4 h-4" fill={liked ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Shuffle"
              className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                shuffle ? 'bg-white/20 text-[var(--accent)]' : 'bg-white/10 text-white/85 hover:bg-white/18'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button type="button" onClick={onPrev} aria-label="Previous" className="p-2 text-white hover:opacity-80 cursor-pointer">
              <SkipBack className="w-4 h-4 fill-current" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-12 h-12 rounded-full flex items-center justify-center shadow-xl transition-transform hover:scale-105 active:scale-95 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current translate-x-[1px]" />}
            </button>
            <button type="button" onClick={onNext} aria-label="Next" className="p-2 text-white hover:opacity-80 cursor-pointer">
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label="Repeat"
              className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                repeat !== 'off' ? 'bg-white/20 text-[var(--accent)]' : 'bg-white/10 text-white/85 hover:bg-white/18'
              }`}
            >
              {repeat === 'track' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Back to lyrics view"
              aria-label="Back to lyrics view"
              className="w-9 h-9 rounded-full bg-white/10 text-white/85 hover:bg-white/18 flex items-center justify-center cursor-pointer"
            >
              <Mic2 className="w-4 h-4" />
            </button>
          </div>
          <span className="w-16" />
        </div>
      </div>
    </div>
  );
}
