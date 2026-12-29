import { useState } from 'react';
import { Check, Copy, Shuffle } from 'lucide-react';
import { ACCENT_SWATCHES, COLOR_THEMES, WINDOW_STYLES } from '../data/themes';
import { THEME_GLASS_IMG, type AppSettings } from '../types/music';

interface ThemesViewProps {
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
}

export function ThemesView({ settings, onUpdate }: ThemesViewProps) {
  const [copied, setCopied] = useState(false);

  const activeWindowStyle = WINDOW_STYLES.find((w) => w.id === settings.windowStyleId) || WINDOW_STYLES[0];
  const activeColorTheme = COLOR_THEMES.find((t) => t.id === settings.themeId) || COLOR_THEMES[0];

  const handleSurpriseTheme = () => {
    const others = COLOR_THEMES.filter((t) => t.id !== settings.themeId);
    const pick = others[Math.floor(Math.random() * others.length)];
    if (pick) onUpdate({ themeId: pick.id, customAccent: null });
  };

  const handleCopyTheme = async () => {
    const payload = JSON.stringify(
      {
        name: `${activeColorTheme.name} — Custom`,
        windowStyle: activeWindowStyle.id,
        theme: activeColorTheme.id,
        accent: settings.customAccent || activeColorTheme.accent,
        refraction: settings.refraction,
        edgeHighlights: settings.edgeHighlights,
        roundedCorners: settings.roundedCorners,
      },
      null,
      2,
    );
    await navigator.clipboard?.writeText(payload).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6 pb-8 animate-fade-slide-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-[32px] font-bold text-[var(--text-main)]">Themes</h1>
        <button
          type="button"
          onClick={handleSurpriseTheme}
          className="h-9 px-4 rounded-full glass-btn text-[13px] font-medium text-[var(--text-main)] flex items-center gap-2 cursor-pointer"
        >
          <Shuffle className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>Surprise me</span>
        </button>
      </div>

      {/* Featured active theme banner */}
      <section className="glass-panel relative overflow-hidden p-7 min-h-[210px] flex flex-col justify-end">
        <img
          src={THEME_GLASS_IMG}
          alt="Liquid Glass material"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(16,10,13,0.88) 0%, rgba(16,10,13,0.45) 55%, rgba(16,10,13,0.2) 100%)',
          }}
        />
        <div className="relative z-10 space-y-2 max-w-lg">
          <div className="text-[12px] font-medium text-[var(--accent)]">
            In use · {activeColorTheme.name}
          </div>
          <h2 className="font-display text-[32px] font-bold text-white leading-tight">
            {activeWindowStyle.name}
          </h2>
          <p className="text-[13.5px] text-white/75 leading-relaxed">
            Panels of clear glass float over the ambient backdrop, refracting warm highlights along rounded edges and adapting cleanly to your chosen palette.
          </p>
          <div className="flex items-center gap-2 pt-2">
            {activeColorTheme.previewSwatches.map((hex, i) => (
              <span
                key={i}
                className="w-5 h-5 rounded-full ring-1 ring-white/25"
                style={{ backgroundColor: hex }}
              />
            ))}
            <span className="text-[12px] text-white/70 pl-1">
              {settings.bgMode === 'music' ? 'Adapts to current track' : 'Locked to theme colors'}
            </span>
          </div>
        </div>
      </section>

      {/* Window style cards */}
      <section className="space-y-3">
        <h2 className="font-display text-[17px] font-semibold text-[var(--text-main)]">Window style</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {WINDOW_STYLES.map((style) => {
            const active = settings.windowStyleId === style.id;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => onUpdate({ windowStyleId: style.id })}
                className={`glass-surface p-3 text-left transition-all cursor-pointer ${
                  active ? 'ring-2 ring-[var(--accent)] bg-white/10' : 'hover:bg-white/[0.08]'
                }`}
              >
                {/* Mini window preview */}
                <div
                  className="h-24 rounded-xl mb-2.5 p-2 flex gap-1.5 relative overflow-hidden"
                  style={{
                    background: `radial-gradient(circle at 20% 20%, ${activeColorTheme.glowA}, transparent 65%), radial-gradient(circle at 80% 80%, ${activeColorTheme.glowB}, ${activeColorTheme.bgBase})`,
                  }}
                >
                  <div
                    className="w-7 h-full rounded-md"
                    style={{
                      background: style.glassBg,
                      border: `1px solid rgba(255,255,255,${style.edgeOpacity})`,
                    }}
                  />
                  <div className="flex-1 flex flex-col gap-1.5">
                    <div
                      className="flex-1 rounded-md"
                      style={{
                        background: style.glassBg,
                        border: `1px solid rgba(255,255,255,${style.edgeOpacity})`,
                      }}
                    />
                    <div
                      className="h-4 rounded-md"
                      style={{
                        background: style.glassBg,
                        border: `1px solid rgba(255,255,255,${style.edgeOpacity})`,
                      }}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[13.5px] font-semibold text-[var(--text-main)]">{style.name}</div>
                    <div className="text-[11.5px] text-[var(--text-subtle)]">{style.subtitle}</div>
                  </div>
                  {active && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Background mode + Accent color row */}
      <section className="glass-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[14px] font-semibold text-[var(--text-main)]">Background of the window</div>
            <div className="text-[12.5px] text-[var(--text-muted)]">Choose between dynamic album tone or theme backdrop.</div>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-full glass-surface">
            <button
              type="button"
              onClick={() => onUpdate({ bgMode: 'music' })}
              className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                settings.bgMode === 'music' ? 'bg-white/16 text-[var(--text-main)]' : 'text-[var(--text-muted)]'
              }`}
            >
              From the music
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ bgMode: 'theme' })}
              className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                settings.bgMode === 'theme' ? 'bg-white/16 text-[var(--text-main)]' : 'text-[var(--text-muted)]'
              }`}
            >
              From the theme
            </button>
          </div>
        </div>

        <div className="h-px bg-white/8" />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[14px] font-semibold text-[var(--text-main)]">Accent color</span>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_SWATCHES.map((hex) => {
              const selected = (settings.customAccent || activeColorTheme.accent).toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onUpdate({ customAccent: hex })}
                  aria-label={`Set accent color ${hex}`}
                  className={`w-6 h-6 rounded-full cursor-pointer transition-transform hover:scale-110 ${
                    selected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#161013]' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
            <button
              type="button"
              onClick={() => onUpdate({ customAccent: null })}
              className="text-[12px] text-[var(--text-muted)] hover:text-[var(--text-main)] pl-2 cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>
      </section>

      {/* Color themes grid */}
      <section className="space-y-3">
        <h2 className="font-display text-[17px] font-semibold text-[var(--text-main)]">Color themes</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3">
          {COLOR_THEMES.map((theme) => {
            const active = settings.themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onUpdate({ themeId: theme.id, customAccent: null })}
                className={`glass-surface p-2.5 text-left transition-all cursor-pointer ${
                  active ? 'ring-2 ring-[var(--accent)] bg-white/10' : 'hover:bg-white/[0.08]'
                }`}
              >
                <div
                  className="h-14 rounded-lg mb-2 flex items-end justify-end gap-1 p-1.5"
                  style={{
                    background: `radial-gradient(circle at 20% 20%, ${theme.glowA}, ${theme.bgBase})`,
                  }}
                >
                  {theme.previewSwatches.map((sw, i) => (
                    <span
                      key={i}
                      className="w-3 h-3 rounded-full ring-1 ring-black/20"
                      style={{ backgroundColor: sw }}
                    />
                  ))}
                </div>
                <div className="text-[12.5px] font-semibold text-[var(--text-main)] truncate">{theme.name}</div>
                <div className="text-[11px] text-[var(--text-subtle)] truncate">{theme.author}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Glass sliders */}
      <section className="glass-panel p-5 space-y-5">
        <h2 className="font-display text-[17px] font-semibold text-[var(--text-main)]">Glass optics</h2>

        {[
          { key: 'refraction' as const, label: 'Refraction & blur', val: settings.refraction },
          { key: 'edgeHighlights' as const, label: 'Edge highlights', val: settings.edgeHighlights },
          { key: 'roundedCorners' as const, label: 'Rounded corners', val: settings.roundedCorners },
        ].map((item) => (
          <div key={item.key} className="grid grid-cols-[160px_1fr_48px] items-center gap-4">
            <span className="text-[13.5px] text-[var(--text-main)]">{item.label}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={item.val}
              onChange={(e) => onUpdate({ [item.key]: Number(e.target.value) })}
              className="glass-range w-full"
            />
            <span className="text-right font-mono-tabular text-[12.5px] text-[var(--text-muted)]">
              {item.val}%
            </span>
          </div>
        ))}
      </section>

      {/* Export + Custom CSS */}
      <section className="glass-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[16px] font-semibold text-[var(--text-main)]">Custom CSS &amp; theme export</h2>
            <p className="text-[12.5px] text-[var(--text-muted)]">
              For small tweaks like accent tweaks or custom glass tinting. Applies live across this session.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyTheme}
              className="h-9 px-4 rounded-full glass-btn text-[12.5px] font-medium text-[var(--text-main)] flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[var(--accent)]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied JSON' : 'Copy theme JSON'}</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ customCssEnabled: !settings.customCssEnabled })}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                settings.customCssEnabled ? 'bg-[var(--accent)]' : 'bg-white/16'
              }`}
              aria-label="Toggle custom CSS"
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  settings.customCssEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {settings.customCssEnabled && (
          <textarea
            value={settings.customCss}
            onChange={(e) => onUpdate({ customCss: e.target.value })}
            rows={4}
            placeholder=":root { --accent: #f5a16e; }"
            className="w-full rounded-xl bg-black/30 border border-white/12 p-3 font-mono text-[12.5px] text-[var(--text-main)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)]"
          />
        )}
      </section>
    </div>
  );
}
