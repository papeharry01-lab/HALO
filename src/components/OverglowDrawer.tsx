import { useState } from 'react';
import { AFTERGLOW_LOOKS, CINEMA_STYLES } from '../data/themes';
import type { AfterglowLook, AppSettings, CinemaStyle } from '../types/music';

interface OverglowDrawerProps {
  coverUrl: string;
  settings: AppSettings;
  defaultTab?: 'looks' | 'adjust' | 'words' | 'cinema';
  onUpdate: (patch: Partial<AppSettings>) => void;
  onSelectCinema?: (style: CinemaStyle) => void;
}

type DrawerTab = 'looks' | 'adjust' | 'words' | 'cinema';

function CinemaMiniThumb({ id, coverUrl }: { id: CinemaStyle; coverUrl: string }) {
  if (id === 'lyricfocus') {
    return (
      <div className="w-full h-full bg-[#1a1316] flex items-center justify-start px-2">
        <span className="font-display font-extrabold text-[11px] tracking-tight text-white">BLAZIN</span>
      </div>
    );
  }
  if (id === 'bigclock') {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#3a222b] to-[#170f13] flex items-center justify-center relative overflow-hidden">
        <span
          className="font-display font-extrabold text-[18px] leading-none"
          style={{ WebkitTextStroke: '1px rgba(243,181,196,0.9)', color: 'transparent' }}
        >
          4:32
        </span>
      </div>
    );
  }
  if (id === 'spotlight') {
    return (
      <div className="w-full h-full bg-[radial-gradient(ellipse_at_50%_0%,#8c4f61_0%,#1c1216_72%)] flex flex-col items-center justify-center gap-0.5">
        <span className="font-display text-[9px] font-bold text-white/95">4:32</span>
        <span className="text-[7px] font-semibold text-[#f3b5c4]">Lyric</span>
      </div>
    );
  }
  if (id === 'covers') {
    return (
      <div className="w-full h-full bg-[#24181d] flex items-center justify-center gap-0.5 px-1">
        <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-4 h-5 rounded-[3px] object-cover opacity-50" />
        <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-6 h-6 rounded-[4px] object-cover ring-1 ring-white/30" />
        <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-4 h-5 rounded-[3px] object-cover opacity-50" />
      </div>
    );
  }
  if (id === 'disc') {
    return (
      <div className="w-full h-full bg-[#181215] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center bg-[#0f0c0e]">
          <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-4 h-4 rounded-full object-cover" />
        </div>
      </div>
    );
  }
  if (id === 'messages') {
    return (
      <div className="w-full h-full bg-[#23181d] flex flex-col justify-center gap-1 px-2">
        <div className="w-6 h-2 rounded-full bg-white/25 self-start" />
        <div className="w-10 h-3 rounded-full bg-[#f3b5c4]/90 self-end" />
        <div className="w-4 h-1.5 rounded-full bg-white/20 self-start" />
      </div>
    );
  }
  if (id === 'ambient') {
    return (
      <div className="w-full h-full bg-[#22161b] flex items-center justify-center gap-1.5 px-1.5">
        <div className="flex flex-col gap-0.5 items-start">
          <div className="w-4 h-3 flex items-end gap-[1px]">
            <span className="w-[2px] h-3 bg-[#f3b5c4] rounded-full" />
            <span className="w-[2px] h-2 bg-white/30 rounded-full" />
            <span className="w-[2px] h-2.5 bg-white/30 rounded-full" />
          </div>
          <span className="text-[6px] text-white/60 font-mono">-4:19</span>
        </div>
        <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-6 h-6 rounded-[4px] object-cover" />
      </div>
    );
  }
  if (id === 'flight' || id === 'orbit') {
    return (
      <div className="w-full h-full bg-[#1e151a] flex items-center justify-center relative overflow-hidden">
        <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-3.5 h-3.5 rounded-[3px] object-cover absolute top-1 left-2 opacity-60" />
        <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-3 h-3 rounded-full object-cover absolute bottom-1 right-2 opacity-60" />
        <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-5 h-5 rounded-[4px] object-cover relative z-10 ring-1 ring-white/25" />
      </div>
    );
  }
  if (id === 'tunnel') {
    return (
      <div className="w-full h-full bg-[#140e11] flex items-center justify-center">
        <div className="w-12 h-8 rounded-md border border-[#f3b5c4]/30 flex items-center justify-center">
          <div className="w-8 h-5 rounded-[4px] border border-[#f3b5c4]/55 flex items-center justify-center">
            <span className="text-[5px] text-white/80 font-bold">NOW</span>
          </div>
        </div>
      </div>
    );
  }
  if (id === 'magazine') {
    return (
      <div className="w-full h-full bg-gradient-to-r from-[#2c1d24] to-[#1a1216] flex items-center gap-1.5 px-1.5">
        <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-6 h-7 rounded-[3px] object-cover" />
        <span className="font-editorial italic text-[8px] text-white/90">Title</span>
      </div>
    );
  }
  return (
    <div className="w-full h-full bg-gradient-to-br from-[#35232b] to-[#1a1216] flex items-center justify-center relative">
      <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover opacity-35 blur-[2px]" />
      <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-6 h-6 rounded-[4px] object-cover relative z-10 shadow" />
    </div>
  );
}

export function OverglowDrawer({
  coverUrl,
  settings,
  defaultTab = 'looks',
  onUpdate,
  onSelectCinema,
}: OverglowDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>(defaultTab);

  return (
    <div className="glass-drawer w-[364px] max-w-[92vw] max-h-[calc(100vh-44px)] flex flex-col p-3.5 select-none animate-fade-slide-in">
      {/* 4 pill tabs matching Overglow screenshots exactly */}
      <div className="grid grid-cols-4 gap-1.5 mb-3.5 shrink-0">
        {(['looks', 'adjust', 'words', 'cinema'] as DrawerTab[]).map((t) => {
          const active = tab === t;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`h-8 rounded-full text-[12.5px] font-bold capitalize transition-all cursor-pointer ${
                active
                  ? 'bg-white text-[#1e1518] shadow-sm'
                  : 'bg-white/[0.08] text-white/80 hover:bg-white/[0.14] hover:text-white'
              }`}
            >
              {t}
            </button>
          );
        })}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto glass-scroll pr-1">
        {tab === 'looks' && (
          <div className="grid grid-cols-4 gap-2 pb-1">
            {AFTERGLOW_LOOKS.map((look) => {
              const active = settings.afterglowLook === look.id;
              return (
                <button
                  key={look.id}
                  type="button"
                  onClick={() => onUpdate({ afterglowLook: look.id as AfterglowLook })}
                  className="flex flex-col items-center gap-1 cursor-pointer group"
                >
                  <div
                    className={`w-full aspect-[16/11] rounded-[11px] flex items-center justify-center relative overflow-hidden transition-all ${
                      active ? 'ring-2 ring-white shadow-lg scale-[1.02]' : 'ring-1 ring-white/10 group-hover:ring-white/30'
                    }`}
                    style={{ background: look.bg }}
                  >
                    {look.id === 'vinyl' ? (
                      <div className="w-7 h-7 rounded-full bg-[#0e0c0d] ring-1 ring-white/20 flex items-center justify-center">
                        <img src={coverUrl} alt="" referrerPolicy="no-referrer" className="w-3.5 h-3.5 rounded-full object-cover" />
                      </div>
                    ) : (
                      <img
                        src={coverUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className={`w-5 h-5 object-cover shadow ${
                          look.id === 'blackhole' || look.id === 'halo' || look.id === 'lightring'
                            ? 'rounded-full ring-1 ring-white/40'
                            : 'rounded-[4px]'
                        }`}
                      />
                    )}
                  </div>
                  <span className={`text-[10.5px] leading-tight text-center truncate w-full ${active ? 'text-white font-semibold' : 'text-white/65'}`}>
                    {look.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'cinema' && (
          <div className="grid grid-cols-4 gap-2 pb-1">
            {CINEMA_STYLES.map((cs) => {
              const active = settings.cinemaStyle === cs.id;
              return (
                <button
                  key={cs.id}
                  type="button"
                  onClick={() => {
                    onUpdate({ cinemaStyle: cs.id });
                    onSelectCinema?.(cs.id);
                  }}
                  className="flex flex-col items-center gap-1 cursor-pointer group"
                >
                  <div
                    className={`w-full aspect-[16/10] rounded-[11px] overflow-hidden transition-all ${
                      active ? 'ring-2 ring-white shadow-lg scale-[1.02]' : 'ring-1 ring-white/10 group-hover:ring-white/30'
                    }`}
                  >
                    <CinemaMiniThumb id={cs.id} coverUrl={coverUrl} />
                  </div>
                  <span className={`text-[10.5px] leading-tight text-center truncate w-full ${active ? 'text-white font-semibold' : 'text-white/65'}`}>
                    {cs.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'adjust' && (
          <div className="space-y-4 px-1 py-2">
            {[
              { key: 'backdropBrightness' as const, label: 'Backdrop brightness', min: 40, max: 140, val: settings.backdropBrightness },
              { key: 'blurStrength' as const, label: 'Blur strength', min: 0, max: 100, val: settings.blurStrength },
              { key: 'glowIntensity' as const, label: 'Ambient glow', min: 0, max: 100, val: settings.glowIntensity },
              { key: 'lyricGlow' as const, label: 'Lyric bloom', min: 0, max: 100, val: settings.lyricGlow },
              { key: 'particleDensity' as const, label: 'Stardust density', min: 0, max: 100, val: settings.particleDensity },
            ].map((s) => (
              <div key={s.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="text-white/85 font-medium">{s.label}</span>
                  <span className="font-mono-tabular text-white/55">{s.val}%</span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  value={s.val}
                  onChange={(e) => onUpdate({ [s.key]: Number(e.target.value) })}
                  className="glass-range w-full"
                />
              </div>
            ))}
          </div>
        )}

        {tab === 'words' && (
          <div className="space-y-4 px-1 py-2">
            <div className="space-y-1.5">
              <div className="text-[12.5px] font-medium text-white/85">Typography</div>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'mixed', label: 'Poster' },
                  { id: 'editorial', label: 'Serif' },
                  { id: 'sans', label: 'Clean' },
                ] as const).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onUpdate({ lyricFontStyle: f.id })}
                    className={`py-1.5 rounded-full text-[12px] font-semibold cursor-pointer ${
                      settings.lyricFontStyle === f.id ? 'bg-white text-[#1e1518]' : 'bg-white/[0.08] text-white/75'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[12.5px] font-medium text-white/85">Lyric size</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['small', 'normal', 'large'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onUpdate({ lyricsSize: sz })}
                    className={`py-1.5 rounded-full text-[12px] font-semibold capitalize cursor-pointer ${
                      settings.lyricsSize === sz ? 'bg-white text-[#1e1518]' : 'bg-white/[0.08] text-white/75'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[12.5px]">
                <span className="text-white/85 font-medium">Timing offset</span>
                <span className="font-mono-tabular text-white/55">
                  {settings.lyricsTimingOffsetMs > 0 ? `+${settings.lyricsTimingOffsetMs}` : settings.lyricsTimingOffsetMs} ms
                </span>
              </div>
              <input
                type="range"
                min={-500}
                max={500}
                step={25}
                value={settings.lyricsTimingOffsetMs}
                onChange={(e) => onUpdate({ lyricsTimingOffsetMs: Number(e.target.value) })}
                className="glass-range w-full"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[12.5px] font-medium text-white/85">Show waiting dots (• • •)</span>
              <button
                type="button"
                onClick={() => onUpdate({ showBreathingDots: !settings.showBreathingDots })}
                className={`w-10 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                  settings.showBreathingDots ? 'bg-[var(--accent)]' : 'bg-white/20'
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                    settings.showBreathingDots ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
