import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Grid2X2,
  Heart,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AFTERGLOW_LOOKS, CINEMA_STYLES } from '../data/themes';
import {
  HERO_ECLIPSE_IMG,
  type AfterglowLook,
  type AppSettings,
  type CinemaStyle,
  type LyricsState,
  type UnifiedTrack,
} from '../types/music';
import { audioEngine } from '../utils/audioEngine';
import { findActiveLyricIndex, formatTime } from '../utils/lyrics';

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
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<'looks' | 'cinema'>('cinema');
  const [allStylesOpen, setAllStylesOpen] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date());
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const id = setInterval(() => setNowClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Audio-reactive canvas background driven by AfterglowLook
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

    const stars = Array.from({ length: 85 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.5,
      s: 0.2 + Math.random() * 0.6,
    }));

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      const energy = audioEngine.getBassEnergy();
      const speed = settings.energySaver ? 0.004 : settings.reduceMotion ? 0 : 0.009 + energy * 0.02;
      phase += speed;

      ctx.clearRect(0, 0, w, h);

      const look = settings.afterglowLook;

      if (look === 'soundbars') {
        const spec = audioEngine.getSpectrum();
        const bars = 48;
        const bw = w / bars;
        for (let i = 0; i < bars; i++) {
          const val = spec ? spec[i % spec.length] / 255 : isPlaying ? 0.15 + Math.abs(Math.sin(phase * 3 + i * 0.35)) * 0.45 : 0.06;
          const bh = Math.max(8, val * h * 0.42);
          ctx.fillStyle = `rgba(232, 180, 153, ${0.12 + val * 0.32})`;
          ctx.fillRect(i * bw + 3, h - bh, Math.max(4, bw - 6), bh);
        }
      } else if (look === 'waves') {
        for (let layer = 0; layer < 3; layer++) {
          ctx.beginPath();
          const baseY = h * (0.55 + layer * 0.08);
          for (let x = 0; x <= w; x += 24) {
            const amp = (24 + energy * 60 + layer * 14) * (isPlaying ? 1 : 0.4);
            const y = baseY + Math.sin(x * 0.005 + phase * (2 + layer) + layer) * amp;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = layer === 0 ? 'rgba(232,180,153,0.34)' : layer === 1 ? 'rgba(180,90,140,0.28)' : 'rgba(120,140,220,0.22)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      } else if (look === 'galaxy' || look === 'blackhole' || look === 'tunnel') {
        stars.forEach((st) => {
          const px = ((st.x + (look === 'tunnel' ? Math.sin(phase + st.s * 6) * 0.04 : phase * 0.02 * st.s)) % 1) * w;
          const py = ((st.y + phase * 0.006 * st.s) % 1) * h;
          ctx.fillStyle = `rgba(255, 240, 225, ${0.22 + st.s * 0.5})`;
          ctx.beginPath();
          ctx.arc(px, py, st.r * (1 + energy * 0.8), 0, Math.PI * 2);
          ctx.fill();
        });
        if (look === 'tunnel') {
          const cx = w / 2;
          const cy = h / 2;
          for (let i = 0; i < 6; i++) {
            const rad = (((phase * 90 + i * 110) % 680) + 60) * (1 + energy * 0.15);
            ctx.strokeStyle = `rgba(232, 180, 153, ${Math.max(0.03, 0.25 - rad / 2800)})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      } else if (look === 'aurora' || look === 'lightring' || look === 'halo') {
        const cx = w * 0.5;
        const cy = h * 0.48;
        const r = Math.min(w, h) * (0.28 + energy * 0.08);
        const grad = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 1.6);
        grad.addColorStop(0, 'rgba(232,180,153,0.16)');
        grad.addColorStop(0.55, 'rgba(130,60,120,0.12)');
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [settings.afterglowLook, settings.energySaver, settings.reduceMotion, isPlaying]);

  const coverUrl = currentTrack?.coverUrl || HERO_ECLIPSE_IMG;
  const activeIdx = useMemo(
    () => findActiveLyricIndex(lyrics.synced, progressMs + settings.lyricsTimingOffsetMs),
    [lyrics.synced, progressMs, settings.lyricsTimingOffsetMs],
  );
  const currentLine =
    activeIdx >= 0 && lyrics.synced[activeIdx]
      ? lyrics.synced[activeIdx].text
      : currentTrack?.title || 'Afterglow Cinema';
  const prevLine = activeIdx > 0 ? lyrics.synced[activeIdx - 1]?.text : '';
  const nextLine = activeIdx >= 0 && activeIdx < lyrics.synced.length - 1 ? lyrics.synced[activeIdx + 1]?.text : currentTrack?.artist || '';

  const effectiveDuration = durationMs || currentTrack?.durationMs || 0;
  const pct = effectiveDuration > 0 ? Math.min(100, (progressMs / effectiveDuration) * 100) : 0;
  const clockText = nowClock.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?[AP]M/i, '');
  const dateText = nowClock.toLocaleDateString([], { month: 'long', day: 'numeric' });

  const renderStage = () => {
    const style = settings.cinemaStyle;

    if (style === 'bigclock' || style === 'spotlight') {
      return (
        <div className="flex flex-col items-center justify-center text-center gap-6 px-8 max-w-4xl mx-auto">
          <div className="text-[14px] text-white/65 tracking-wide">{dateText}</div>
          <div className="font-display font-bold text-[clamp(4.5rem,11vw,9.5rem)] leading-none tracking-tight text-white tabular-nums drop-shadow-[0_12px_40px_rgba(0,0,0,0.4)]">
            {clockText}
          </div>
          <div className="flex items-center gap-4 glass-surface px-5 py-3">
            <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-12 h-12 rounded-xl object-cover" />
            <div className="text-left">
              <div className="font-display text-[20px] font-bold text-white leading-tight">{currentTrack?.title || 'Ready'}</div>
              <div className="text-[13px] text-white/70">{currentTrack?.artist || 'Halo'}</div>
            </div>
          </div>
          <p className="font-display text-[clamp(1.4rem,3vw,2.4rem)] font-bold text-[var(--accent)] text-balance">
            {currentLine}
          </p>
        </div>
      );
    }

    if (style === 'lyricfocus' || style === 'stage') {
      return (
        <div className="flex flex-col lg:flex-row items-center justify-center gap-12 px-8 max-w-6xl mx-auto w-full">
          <div className="hidden md:flex flex-col gap-3 shrink-0 items-center">
            <img
              src={coverUrl}
              alt={currentTrack?.title || 'Cover'}
              referrerPolicy="no-referrer"
              className="w-60 h-60 rounded-3xl object-cover shadow-[0_28px_70px_rgba(0,0,0,0.6)] ring-1 ring-white/20"
            />
            <div className="text-center">
              <div className="font-display text-[17px] font-bold text-white">{currentTrack?.title || 'Afterglow'}</div>
              <div className="text-[13px] text-white/65">{currentTrack?.artist || 'Halo'}</div>
            </div>
          </div>
          <div className="flex-1 text-center lg:text-left space-y-4">
            {prevLine && <p className="font-display text-[20px] md:text-[26px] font-medium text-white/40">{prevLine}</p>}
            <p className="font-display font-extrabold text-[clamp(2.2rem,5vw,4.6rem)] leading-[1.06] text-white text-balance">
              {currentLine}
            </p>
            {nextLine && <p className="font-display text-[20px] md:text-[26px] font-medium text-white/45">{nextLine}</p>}
          </div>
        </div>
      );
    }

    if (style === 'messages') {
      return (
        <div className="max-w-2xl w-full mx-auto px-6 space-y-4">
          <div className="flex items-center gap-3 mb-6">
            <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-10 h-10 rounded-full object-cover ring-1 ring-white/25" />
            <div>
              <div className="text-[15px] font-semibold text-white">{currentTrack?.title || 'Afterglow'}</div>
              <div className="text-[12.5px] text-white/60">{currentTrack?.artist || 'Halo'}</div>
            </div>
          </div>
          {prevLine && (
            <div className="mr-auto max-w-[80%] px-5 py-3.5 rounded-3xl rounded-tl-md bg-white/12 backdrop-blur-md text-[20px] font-medium text-white/80">
              {prevLine}
            </div>
          )}
          <div
            className="ml-auto max-w-[85%] px-6 py-4 rounded-3xl rounded-tr-md text-[26px] font-display font-bold shadow-2xl"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            {currentLine}
          </div>
          {nextLine && (
            <div className="mr-auto max-w-[75%] px-5 py-3 rounded-3xl rounded-tl-md bg-white/8 backdrop-blur-md text-[17px] text-white/55">
              {nextLine}
            </div>
          )}
        </div>
      );
    }

    if (style === 'disc') {
      return (
        <div className="flex flex-col items-center justify-center gap-8 text-center px-6">
          <div className="relative w-72 h-72 md:w-80 md:h-80 flex items-center justify-center">
            <div className="absolute inset-[-14%] rounded-full border border-white/12 animate-slow-orbit" />
            <div className="absolute inset-[-24%] rounded-full border border-white/[0.06] animate-slow-orbit" style={{ animationDirection: 'reverse', animationDuration: '42s' }} />
            <div
              className={`w-full h-full rounded-full overflow-hidden ring-2 ring-white/25 shadow-[0_24px_70px_rgba(0,0,0,0.65)] ${
                isPlaying ? 'animate-slow-orbit' : ''
              }`}
              style={{ animationDuration: '18s' }}
            >
              <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            </div>
            <div className="absolute w-14 h-14 rounded-full bg-[#120d10]/85 border border-white/20 backdrop-blur-sm" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-[32px] font-bold text-white">{currentTrack?.title || 'Afterglow'}</h2>
            <p className="text-[15px] text-white/70">{currentTrack?.artist || 'Halo'}</p>
          </div>
        </div>
      );
    }

    if (style === 'covers' || style === 'glasscards' || style === 'orbit') {
      const neighbors = queue.slice(0, 4);
      return (
        <div className="flex flex-col items-center justify-center gap-8 px-6 w-full max-w-5xl">
          <div className="flex items-center justify-center gap-5">
            {neighbors.slice(0, 1).map((tr) => (
              <img
                key={`l-${tr.id}`}
                src={tr.coverUrl || HERO_ECLIPSE_IMG}
                alt={tr.title}
                referrerPolicy="no-referrer"
                className="hidden md:block w-44 h-44 rounded-3xl object-cover opacity-55 scale-90 shadow-2xl"
              />
            ))}
            <img
              src={coverUrl}
              alt={currentTrack?.title || 'Current'}
              referrerPolicy="no-referrer"
              className="w-64 h-64 md:w-72 md:h-72 rounded-3xl object-cover ring-1 ring-white/25 shadow-[0_28px_80px_rgba(0,0,0,0.7)]"
            />
            {neighbors.slice(1, 2).map((tr) => (
              <img
                key={`r-${tr.id}`}
                src={tr.coverUrl || HERO_ECLIPSE_IMG}
                alt={tr.title}
                referrerPolicy="no-referrer"
                className="hidden md:block w-44 h-44 rounded-3xl object-cover opacity-55 scale-90 shadow-2xl"
              />
            ))}
          </div>
          <div className="text-center space-y-2">
            <h2 className="font-display text-[clamp(2rem,4vw,3.4rem)] font-bold text-white leading-tight">
              {currentTrack?.title || 'Afterglow'}
            </h2>
            <p className="text-[16px] text-white/70">{currentTrack?.artist || 'Halo'}</p>
          </div>
        </div>
      );
    }

    // Default: magazine / musicvideo / ambient
    return (
      <div className="flex flex-col lg:flex-row items-center justify-center gap-12 px-8 max-w-6xl w-full">
        <div className="relative w-72 h-72 md:w-96 md:h-96 shrink-0">
          <div
            className="absolute inset-[-12%] rounded-full blur-3xl animate-pulse-halo"
            style={{ background: 'radial-gradient(circle, rgba(232,180,153,0.42), transparent 70%)' }}
          />
          <img
            src={coverUrl}
            alt={currentTrack?.title || 'Afterglow'}
            referrerPolicy="no-referrer"
            className="relative w-full h-full rounded-[32px] object-cover ring-1 ring-white/25 shadow-[0_30px_90px_rgba(0,0,0,0.68)]"
          />
        </div>
        <div className="flex-1 min-w-0 text-center lg:text-left space-y-4">
          <div className="w-10 h-1 rounded-full mx-auto lg:mx-0" style={{ backgroundColor: 'var(--accent)' }} />
          <h2 className="font-display italic font-bold text-[clamp(2.4rem,5vw,4.4rem)] leading-[1.06] text-white text-balance">
            {currentLine}
          </h2>
          <p className="text-[16px] text-white/70">
            {currentTrack ? `${currentTrack.title} · ${currentTrack.artist}` : 'Halo · Liquid Glass Cinema'}
          </p>
          {nextLine && currentLine !== currentTrack?.title && (
            <p className="text-[15px] text-white/45 pt-2">{nextLine}</p>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden select-none bg-[#0f0a0d] animate-fade-slide-in">
      {/* Blurred artwork atmospheric canvas */}
      <img
        src={coverUrl}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover scale-125 blur-[90px] opacity-55 pointer-events-none"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 25% 20%, rgba(140,65,40,0.35), transparent 60%), radial-gradient(circle at 80% 75%, rgba(104,40,74,0.38), rgba(10,7,10,0.68))',
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* Top floating bar */}
      <div className="relative z-20 flex items-center justify-between px-6 pt-5">
        <span className="font-display font-bold text-[18px] text-white/90">Halo</span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setAllStylesOpen((v) => !v);
              setPickerOpen(false);
            }}
            title="All styles grid"
            aria-label="Show all styles"
            className={`w-9 h-9 rounded-full glass-surface flex items-center justify-center cursor-pointer ${
              allStylesOpen ? 'text-[var(--accent)] bg-white/18' : 'text-white/85 hover:text-white'
            }`}
          >
            <Grid2X2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setPickerOpen((v) => !v);
              setAllStylesOpen(false);
            }}
            title="Looks & Cinema settings"
            aria-label="Open visual picker"
            className={`w-9 h-9 rounded-full glass-surface flex items-center justify-center cursor-pointer ${
              pickerOpen ? 'text-[var(--accent)] bg-white/18' : 'text-white/85 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            title="Exit Afterglow (Esc)"
            aria-label="Exit Afterglow"
            className="w-9 h-9 rounded-full glass-surface flex items-center justify-center text-white/85 hover:text-white hover:bg-rose-500/35 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Picker popover */}
      {pickerOpen && (
        <div className="absolute right-6 top-16 z-30 w-[340px] glass-dock p-3.5 animate-fade-slide-in space-y-3">
          <div className="flex items-center gap-1 p-1 rounded-full bg-white/8">
            <button
              type="button"
              onClick={() => setPickerTab('looks')}
              className={`flex-1 py-1.5 rounded-full text-[12.5px] font-medium cursor-pointer ${
                pickerTab === 'looks' ? 'bg-white/18 text-white' : 'text-white/60'
              }`}
            >
              Looks
            </button>
            <button
              type="button"
              onClick={() => setPickerTab('cinema')}
              className={`flex-1 py-1.5 rounded-full text-[12.5px] font-medium cursor-pointer ${
                pickerTab === 'cinema' ? 'bg-white/18 text-white' : 'text-white/60'
              }`}
            >
              Cinema
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 max-h-[300px] overflow-y-auto glass-scroll pr-1">
            {pickerTab === 'looks'
              ? AFTERGLOW_LOOKS.map((look) => {
                  const active = settings.afterglowLook === look.id;
                  return (
                    <button
                      key={look.id}
                      type="button"
                      onClick={() => onUpdateSettings({ afterglowLook: look.id as AfterglowLook })}
                      className={`p-2 rounded-xl text-center transition-all cursor-pointer ${
                        active ? 'ring-2 ring-[var(--accent)] bg-white/14' : 'bg-white/6 hover:bg-white/12'
                      }`}
                    >
                      <div className="aspect-square rounded-lg overflow-hidden mb-1.5 relative">
                        <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover opacity-80" />
                        <div className="absolute inset-0 bg-gradient-to-tr from-black/50 to-transparent" />
                      </div>
                      <span className="text-[11px] font-medium text-white truncate block">{look.label}</span>
                    </button>
                  );
                })
              : CINEMA_STYLES.map((cs) => {
                  const active = settings.cinemaStyle === cs.id;
                  return (
                    <button
                      key={cs.id}
                      type="button"
                      onClick={() => onUpdateSettings({ cinemaStyle: cs.id as CinemaStyle })}
                      className={`p-2 rounded-xl text-center transition-all cursor-pointer ${
                        active ? 'ring-2 ring-[var(--accent)] bg-white/14' : 'bg-white/6 hover:bg-white/12'
                      }`}
                    >
                      <div className="aspect-video rounded-lg overflow-hidden mb-1.5 bg-white/8 flex items-center justify-center">
                        <span className="font-display text-[11px] font-bold text-white/90">{cs.label}</span>
                      </div>
                      <span className="text-[11px] font-medium text-white truncate block">{cs.label}</span>
                    </button>
                  );
                })}
          </div>
        </div>
      )}

      {/* All styles overlay grid */}
      {allStylesOpen && (
        <div className="absolute inset-0 z-30 bg-black/75 backdrop-blur-xl flex items-center justify-center p-8 animate-fade-slide-in">
          <div className="max-w-5xl w-full space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[26px] font-bold text-white">All cinema styles</h2>
              <button
                type="button"
                onClick={() => setAllStylesOpen(false)}
                className="w-9 h-9 rounded-full glass-surface flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {CINEMA_STYLES.map((cs) => {
                const active = settings.cinemaStyle === cs.id;
                return (
                  <button
                    key={cs.id}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ cinemaStyle: cs.id as CinemaStyle });
                      setAllStylesOpen(false);
                    }}
                    className={`glass-surface p-3 text-left transition-all cursor-pointer ${
                      active ? 'ring-2 ring-[var(--accent)] bg-white/16' : 'hover:bg-white/12'
                    }`}
                  >
                    <div className="h-24 rounded-xl overflow-hidden mb-2 relative flex items-center justify-center bg-black/35">
                      <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover opacity-35 blur-sm" />
                      <span className="relative z-10 font-display text-[17px] font-bold text-white">{cs.label}</span>
                    </div>
                    <span className="text-[12.5px] font-medium text-white/85">{cs.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Center stage */}
      <main className="relative z-10 flex-1 flex items-center justify-center min-h-0">
        {renderStage()}
      </main>

      {/* Bottom floating minimal playback dock */}
      <div className="relative z-20 flex flex-col items-center gap-2.5 pb-6 px-6">
        <div className="flex items-center gap-3 w-full max-w-[540px]">
          <span className="text-[11.5px] font-mono-tabular text-white/65 w-10 text-right">{formatTime(progressMs)}</span>
          <div className="relative flex-1 h-4 flex items-center">
            <div className="w-full h-1 rounded-full bg-white/20 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }} />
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

        <div className="flex items-center gap-4 px-5 py-2 rounded-full glass-dock">
          <button
            type="button"
            onClick={onToggleLike}
            disabled={!currentTrack}
            aria-label="Like"
            className={`p-2 rounded-full cursor-pointer disabled:opacity-35 ${liked ? 'text-[var(--accent)]' : 'text-white/75 hover:text-white'}`}
          >
            <Heart className="w-4 h-4" fill={liked ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Shuffle"
            className={`p-2 rounded-full cursor-pointer ${shuffle ? 'text-[var(--accent)]' : 'text-white/75 hover:text-white'}`}
          >
            <Shuffle className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous"
            className="p-2 rounded-full text-white hover:bg-white/10 cursor-pointer"
          >
            <SkipBack className="w-5 h-5 fill-current" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-11 h-11 rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current translate-x-[1px]" />}
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next"
            className="p-2 rounded-full text-white hover:bg-white/10 cursor-pointer"
          >
            <SkipForward className="w-5 h-5 fill-current" />
          </button>
          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label="Repeat"
            className={`p-2 rounded-full cursor-pointer ${repeat !== 'off' ? 'text-[var(--accent)]' : 'text-white/75 hover:text-white'}`}
          >
            {repeat === 'track' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
