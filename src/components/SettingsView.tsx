import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Gauge,
  Info,
  Keyboard,
  Mic2,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  User,
  Volume2,
} from 'lucide-react';
import { EQ_LABELS, EQ_PRESETS } from '../data/themes';
import type { AppSettings, SettingsTab, SpotifyUser } from '../types/music';
import { audioEngine } from '../utils/audioEngine';
import { DESKTOP_REDIRECT_URI, isMacPlatform, isTauriRuntime } from '../utils/spotifyClient';

interface SettingsViewProps {
  activeTab: SettingsTab;
  settings: AppSettings;
  user: SpotifyUser | null;
  connected: boolean;
  configured: boolean;
  connecting: boolean;
  authError: string | null;
  volume: number;
  repeat: 'off' | 'context' | 'track';
  onTabChange: (tab: SettingsTab) => void;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onVolumeChange: (vol: number) => void;
  onSetRepeat: (rep: 'off' | 'context' | 'track') => void;
  onConnectSpotify: () => void;
  onLogoutSpotify: () => void;
  desktopClientId?: string;
  onSaveClientId?: (id: string) => Promise<void>;
}

const TABS: Array<{ id: SettingsTab; label: string; icon: typeof Settings; tint: string }> = [
  { id: 'general', label: 'General', icon: User, tint: '#e06b6b' },
  { id: 'playback', label: 'Playback', icon: Volume2, tint: '#e89b62' },
  { id: 'equalizer', label: 'Equalizer', icon: SlidersHorizontal, tint: '#e6c864' },
  { id: 'lyrics', label: 'Lyrics', icon: Mic2, tint: '#6fd195' },
  { id: 'performance', label: 'Performance', icon: Gauge, tint: '#5fc4db' },
  { id: 'downloads', label: 'Storage', icon: Download, tint: '#64a2f0' },
  { id: 'keyboard', label: 'Keyboard', icon: Keyboard, tint: '#9f87f5' },
  { id: 'desktop', label: 'Desktop (.exe/.dmg)', icon: Cpu, tint: '#e8b499' },
  { id: 'about', label: 'About', icon: Info, tint: '#9ea6b5' },
];

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      aria-label={label}
      className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
        checked ? 'bg-[var(--accent)]' : 'bg-white/16'
      }`}
    >
      <span
        className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

function EqualizerCanvas({
  bandsDb,
  enabled,
  onBandChange,
}: {
  bandsDb: number[];
  enabled: boolean;
  onBandChange: (index: number, db: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);
          const spec = audioEngine.getSpectrum();
          if (spec && spec.length > 0) {
            const barCount = 48;
            const step = Math.floor(spec.length / barCount);
            const barW = w / barCount;
            ctx.fillStyle = enabled ? 'rgba(232, 180, 153, 0.22)' : 'rgba(255, 255, 255, 0.1)';
            for (let i = 0; i < barCount; i++) {
              const val = spec[i * step] / 255;
              const bh = Math.max(2, val * h * 0.86);
              ctx.fillRect(i * barW + 2, h - bh, Math.max(2, barW - 4), bh);
            }
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [enabled]);

  const width = 760;
  const height = 220;
  const padX = 36;
  const padY = 26;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const getPoint = (idx: number, db: number) => {
    const x = padX + (idx / (bandsDb.length - 1)) * innerW;
    const norm = (12 - db) / 24;
    const y = padY + norm * innerH;
    return { x, y };
  };

  const updateFromClientY = (idx: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relY = ((clientY - rect.top) / rect.height) * height;
    const norm = Math.max(0, Math.min(1, (relY - padY) / innerH));
    const db = Math.round((12 - norm * 24) * 2) / 2;
    onBandChange(idx, db);
  };

  const points = bandsDb.map((db, idx) => getPoint(idx, db));
  const pathD = points.reduce((acc, pt, i) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`;
    const prev = points[i - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaD = `${pathD} L ${points[points.length - 1].x} ${height - padY} L ${points[0].x} ${height - padY} Z`;

  return (
    <div
      className="relative rounded-2xl bg-black/25 border border-white/10 overflow-hidden select-none"
      onPointerMove={(e) => {
        if (draggingIdx !== null) updateFromClientY(draggingIdx, e.clientY);
      }}
      onPointerUp={() => setDraggingIdx(null)}
      onPointerLeave={() => setDraggingIdx(null)}
    >
      <canvas ref={canvasRef} width={760} height={220} className="absolute inset-0 w-full h-full pointer-events-none" />
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="relative z-10 w-full h-[220px] touch-none"
      >
        <defs>
          <linearGradient id="eq-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity={enabled ? 0.36 : 0.1} />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
          </linearGradient>
        </defs>
        {[-12, -6, 0, 6, 12].map((db) => {
          const y = getPoint(0, db).y;
          return (
            <g key={db}>
              <line
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke={db === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)'}
                strokeDasharray={db === 0 ? 'none' : '4 4'}
              />
              <text x={8} y={y + 4} fill="rgba(255,255,255,0.42)" fontSize="10" fontFamily="JetBrains Mono">
                {db > 0 ? `+${db}` : db}
              </text>
            </g>
          );
        })}

        <path d={areaD} fill="url(#eq-fill)" />
        <path
          d={pathD}
          fill="none"
          stroke={enabled ? 'var(--accent)' : 'rgba(255,255,255,0.35)'}
          strokeWidth={2.5}
          strokeLinecap="round"
        />

        {points.map((pt, idx) => (
          <g key={idx}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r={draggingIdx === idx ? 9 : 6.5}
              fill={enabled ? 'var(--accent)' : '#888'}
              stroke="#140f12"
              strokeWidth={2}
              className="cursor-ns-resize transition-[r] duration-100"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                setDraggingIdx(idx);
                updateFromClientY(idx, e.clientY);
              }}
              onDoubleClick={() => onBandChange(idx, 0)}
            />
            <text
              x={pt.x}
              y={height - 6}
              textAnchor="middle"
              fill="rgba(255,255,255,0.52)"
              fontSize="10"
              fontFamily="JetBrains Mono"
            >
              {EQ_LABELS[idx]}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function SettingsView({
  activeTab,
  settings,
  user,
  connected,
  configured,
  connecting,
  authError,
  volume,
  repeat,
  onTabChange,
  onUpdate,
  onVolumeChange,
  onSetRepeat,
  onConnectSpotify,
  onLogoutSpotify,
  desktopClientId = '',
  onSaveClientId,
}: SettingsViewProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [clientIdDraft, setClientIdDraft] = useState(desktopClientId);
  const [savingId, setSavingId] = useState(false);
  const isMac = isMacPlatform();
  const isDesktop = isTauriRuntime();
  const mod = isMac ? '⌘' : 'Ctrl';
  const callbackUrl = isDesktop
    ? DESKTOP_REDIRECT_URI
    : typeof window !== 'undefined'
      ? `${window.location.origin}/auth/callback`
      : '';

  useEffect(() => {
    setClientIdDraft(desktopClientId);
  }, [desktopClientId]);

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const activeTitle = TABS.find((t) => t.id === activeTab)?.label || 'Settings';

  return (
    <div className="space-y-6 pb-10 animate-fade-slide-in max-w-[980px]">
      {/* Horizontal icon tab bar matching the video */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 glass-scroll">
        {TABS.map(({ id, label, icon: Icon, tint }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              title={label}
              className={`h-10 px-3.5 rounded-full flex items-center gap-2 shrink-0 cursor-pointer transition-all ${
                active
                  ? 'bg-white/15 text-[var(--text-main)] shadow-[inset_0_1px_0_rgba(255,248,242,0.22)]'
                  : 'glass-surface text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/10'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" style={{ color: active ? tint : undefined }} />
              {active && <span className="text-[13px] font-medium whitespace-nowrap">{label}</span>}
            </button>
          );
        })}
      </div>

      <h1 className="font-display text-[32px] font-bold text-[var(--text-main)]">{activeTitle}</h1>

      {activeTab === 'general' && (
        <div className="space-y-4">
          <div className="glass-panel p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {user?.images?.[0]?.url ? (
                  <img
                    src={user.images[0].url}
                    alt={user.display_name || 'Spotify user'}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover ring-1 ring-white/20"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
                    <User className="w-6 h-6 text-[var(--text-muted)]" />
                  </div>
                )}
                <div>
                  <div className="text-[16px] font-semibold text-[var(--text-main)]">
                    {connected ? user?.display_name || 'Spotify Connected' : 'Spotify Account'}
                  </div>
                  <div className="text-[12.5px] text-[var(--text-muted)]">
                    {connected
                      ? `Spotify ${user?.product?.toUpperCase() || 'Account'}${user?.country ? ` · ${user.country}` : ''}`
                      : configured
                        ? isDesktop
                          ? 'Ready to sign in inside the app with Spotify PKCE'
                          : 'Ready to sign in with OAuth 2.0'
                        : isDesktop
                          ? 'Enter your public Spotify Client ID below (no secret needed)'
                          : 'Add SPOTIFY_CLIENT_ID & SPOTIFY_CLIENT_SECRET in Settings > Secrets'}
                  </div>
                </div>
              </div>

              {connected ? (
                <button
                  type="button"
                  onClick={onLogoutSpotify}
                  className="h-9 px-5 rounded-full glass-btn text-[13px] font-medium text-[var(--text-main)] cursor-pointer"
                >
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onConnectSpotify}
                  disabled={connecting}
                  className="h-9 px-5 rounded-full text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                >
                  {connecting ? 'Connecting...' : 'Connect Spotify'}
                </button>
              )}
            </div>

            {authError && (
              <p className="text-[12.5px] text-rose-300 bg-rose-500/10 border border-rose-400/20 rounded-xl px-3.5 py-2.5">
                {authError}
              </p>
            )}

            <div className="h-px bg-white/8" />

            {isDesktop && (
              <div className="space-y-2 pb-2">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="text-[var(--text-muted)]">
                    Spotify Client ID (public — no Client Secret needed on desktop)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={clientIdDraft}
                    onChange={(e) => setClientIdDraft(e.target.value)}
                    placeholder="Paste your 32-character Spotify Client ID"
                    className="flex-1 h-9 px-3 rounded-xl bg-black/30 border border-white/10 font-mono text-[12px] text-[var(--text-main)] placeholder:text-white/30 focus:outline-none focus:border-[var(--accent)]/60"
                  />
                  <button
                    type="button"
                    disabled={savingId || !clientIdDraft.trim()}
                    onClick={async () => {
                      if (!onSaveClientId) return;
                      setSavingId(true);
                      await onSaveClientId(clientIdDraft.trim());
                      setSavingId(false);
                    }}
                    className="h-9 px-4 rounded-xl glass-btn text-[12px] font-medium cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {savingId ? 'Saving...' : 'Save ID'}
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-[12.5px]">
                <span className="text-[var(--text-muted)]">
                  {isDesktop
                    ? 'Desktop Loopback Redirect URI for Spotify Developer Dashboard'
                    : 'OAuth Redirect URI for Spotify Developer Dashboard'}
                </span>
                <a
                  href="https://developer.spotify.com/dashboard"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[var(--accent)] hover:underline flex items-center gap-1"
                >
                  Open Dashboard <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2 rounded-xl bg-black/30 border border-white/10 font-mono text-[12px] text-[var(--text-main)] truncate">
                  {callbackUrl}
                </code>
                <button
                  type="button"
                  onClick={() => copyText('cb', callbackUrl)}
                  className="h-9 px-3 rounded-xl glass-btn text-[12px] flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {copiedKey === 'cb' ? <Check className="w-3.5 h-3.5 text-[var(--accent)]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'cb' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="glass-panel p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[14px] font-medium text-[var(--text-main)]">Launch Halo on system startup</div>
                <div className="text-[12.5px] text-[var(--text-muted)]">Applies to the packaged Windows (.exe) and macOS (.dmg) desktop app.</div>
              </div>
              <Toggle
                checked={settings.launchOnStartup}
                onChange={(v) => onUpdate({ launchOnStartup: v })}
                label="Launch on startup"
              />
            </div>
            <div className="h-px bg-white/8" />
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[14px] font-medium text-[var(--text-main)]">Close button minimizes to tray</div>
                <div className="text-[12.5px] text-[var(--text-muted)]">Keeps playback running with minimal background memory.</div>
              </div>
              <Toggle
                checked={settings.closeToTray}
                onChange={(v) => onUpdate({ closeToTray: v })}
                label="Close minimizes to tray"
              />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'playback' && (
        <div className="glass-panel p-5 space-y-5">
          <div className="grid grid-cols-[160px_1fr_48px] items-center gap-4">
            <span className="text-[14px] text-[var(--text-main)]">Output volume</span>
            <input
              type="range"
              min={0}
              max={100}
              value={volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="glass-range w-full"
            />
            <span className="text-right font-mono-tabular text-[12.5px] text-[var(--text-muted)]">{volume}%</span>
          </div>
          <div className="h-px bg-white/8" />
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[14px] font-medium text-[var(--text-main)]">Normalize volume</div>
              <div className="text-[12.5px] text-[var(--text-muted)]">Keep loudness balanced across songs.</div>
            </div>
            <Toggle
              checked={settings.normalizeVolume}
              onChange={(v) => onUpdate({ normalizeVolume: v })}
              label="Normalize volume"
            />
          </div>
          <div className="h-px bg-white/8" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[14px] font-medium text-[var(--text-main)]">Streaming quality</div>
              <div className="text-[12.5px] text-[var(--text-muted)]">Preferred bitrate when connected to Spotify.</div>
            </div>
            <select
              value={settings.audioQuality}
              onChange={(e) => onUpdate({ audioQuality: e.target.value as AppSettings['audioQuality'] })}
              className="h-9 px-3 rounded-xl bg-black/35 border border-white/14 text-[13px] text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="Automatic">Automatic</option>
              <option value="Lossless">Lossless (FLAC local)</option>
              <option value="Very High">Very High (320 kbps)</option>
              <option value="High">High (160 kbps)</option>
              <option value="Normal">Normal (96 kbps)</option>
            </select>
          </div>
          <div className="h-px bg-white/8" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[14px] font-medium text-[var(--text-main)]">Repeat mode</span>
            <div className="flex items-center gap-1 p-1 rounded-full glass-surface">
              {(['off', 'context', 'track'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onSetRepeat(mode)}
                  className={`px-3.5 py-1 rounded-full text-[12.5px] capitalize cursor-pointer transition-colors ${
                    repeat === mode ? 'bg-white/16 text-[var(--text-main)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {mode === 'context' ? 'All' : mode === 'track' ? 'One' : 'Off'}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'equalizer' && (
        <div className="glass-panel p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <select
                value={settings.eqPreset}
                onChange={(e) => {
                  const name = e.target.value;
                  if (EQ_PRESETS[name]) {
                    onUpdate({ eqPreset: name, eqBandsDb: [...EQ_PRESETS[name]] });
                  }
                }}
                className="h-9 px-3 rounded-xl bg-black/35 border border-white/14 text-[13px] text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]"
              >
                {Object.keys(EQ_PRESETS).map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
                {settings.eqPreset === 'Custom' && <option value="Custom">Custom</option>}
              </select>
              <button
                type="button"
                onClick={() => onUpdate({ eqPreset: 'Flat', eqBandsDb: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], eqPreampDb: 0 })}
                className="h-9 px-3.5 rounded-xl glass-btn text-[12.5px] text-[var(--text-main)] flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[12.5px] text-[var(--text-muted)]">
                {settings.eqEnabled ? 'Active (Web Audio)' : 'Bypassed'}
              </span>
              <Toggle
                checked={settings.eqEnabled}
                onChange={(v) => onUpdate({ eqEnabled: v })}
                label="Enable equalizer"
              />
            </div>
          </div>

          <EqualizerCanvas
            bandsDb={settings.eqBandsDb}
            enabled={settings.eqEnabled}
            onBandChange={(idx, db) => {
              const next = [...settings.eqBandsDb];
              next[idx] = db;
              onUpdate({ eqBandsDb: next, eqPreset: 'Custom' });
            }}
          />

          <div className="grid grid-cols-[140px_1fr_56px] items-center gap-4">
            <span className="text-[13px] text-[var(--text-main)]">Auto preamp</span>
            <input
              type="range"
              min={-12}
              max={6}
              step={0.5}
              value={settings.eqPreampDb}
              onChange={(e) => onUpdate({ eqPreampDb: Number(e.target.value) })}
              className="glass-range w-full"
            />
            <span className="text-right font-mono-tabular text-[12.5px] text-[var(--text-muted)]">
              {settings.eqPreampDb > 0 ? `+${settings.eqPreampDb}` : settings.eqPreampDb} dB
            </span>
          </div>
          <p className="text-[12px] text-[var(--text-subtle)]">
            10 bands (31 Hz – 16 kHz) · Drag nodes vertically to shape frequencies · Double-click any node to reset to 0 dB. Live FFT spectrum bars animate automatically during local audio playback.
          </p>
        </div>
      )}

      {activeTab === 'lyrics' && (
        <div className="glass-panel p-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[14px] text-[var(--text-main)]">Text size</span>
            <div className="flex items-center gap-1 p-1 rounded-full glass-surface">
              {(['small', 'normal', 'large'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onUpdate({ lyricsSize: sz })}
                  className={`px-3.5 py-1 rounded-full text-[12.5px] capitalize cursor-pointer ${
                    settings.lyricsSize === sz ? 'bg-white/16 text-[var(--text-main)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
          <div className="h-px bg-white/8" />
          <div className="flex items-center justify-between gap-3">
            <span className="text-[14px] text-[var(--text-main)]">Highlight style</span>
            <div className="flex items-center gap-1 p-1 rounded-full glass-surface">
              {([
                { id: 'word', label: 'By word' },
                { id: 'line', label: 'By line' },
                { id: 'fill', label: 'Fill' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdate({ lyricsHighlight: m.id })}
                  className={`px-3.5 py-1 rounded-full text-[12.5px] cursor-pointer ${
                    settings.lyricsHighlight === m.id ? 'bg-white/16 text-[var(--text-main)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="h-px bg-white/8" />
          <div className="grid grid-cols-[160px_1fr_72px] items-center gap-4">
            <span className="text-[14px] text-[var(--text-main)]">Timing offset</span>
            <input
              type="range"
              min={-500}
              max={500}
              step={25}
              value={settings.lyricsTimingOffsetMs}
              onChange={(e) => onUpdate({ lyricsTimingOffsetMs: Number(e.target.value) })}
              className="glass-range w-full"
            />
            <span className="text-right font-mono-tabular text-[12.5px] text-[var(--text-muted)]">
              {settings.lyricsTimingOffsetMs > 0 ? `+${settings.lyricsTimingOffsetMs}` : settings.lyricsTimingOffsetMs} ms
            </span>
          </div>
        </div>
      )}

      {activeTab === 'performance' && (
        <div className="glass-panel p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[14px] font-medium text-[var(--text-main)]">Frame rate limit</div>
              <div className="text-[12.5px] text-[var(--text-muted)]">Controls Afterglow visualizer and canvas refresh ceiling.</div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-full glass-surface">
              {(['60', '90', 'adaptive'] as const).map((lim) => (
                <button
                  key={lim}
                  type="button"
                  onClick={() => onUpdate({ frameLimit: lim })}
                  className={`px-3.5 py-1 rounded-full text-[12.5px] cursor-pointer capitalize ${
                    settings.frameLimit === lim ? 'bg-white/16 text-[var(--text-main)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {lim === 'adaptive' ? 'Adaptive' : `${lim} fps`}
                </button>
              ))}
            </div>
          </div>
          <div className="h-px bg-white/8" />
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[14px] font-medium text-[var(--text-main)]">Energy saver (30 fps)</div>
              <div className="text-[12.5px] text-[var(--text-muted)]">Lowers GPU usage for laptops and low-RAM systems.</div>
            </div>
            <Toggle
              checked={settings.energySaver}
              onChange={(v) => onUpdate({ energySaver: v })}
              label="Energy saver"
            />
          </div>
          <div className="h-px bg-white/8" />
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[14px] font-medium text-[var(--text-main)]">Reduce motion</div>
              <div className="text-[12.5px] text-[var(--text-muted)]">Disables ambient drifts and rotating glass orbits.</div>
            </div>
            <Toggle
              checked={settings.reduceMotion}
              onChange={(v) => onUpdate({ reduceMotion: v })}
              label="Reduce motion"
            />
          </div>
        </div>
      )}

      {activeTab === 'downloads' && (
        <div className="glass-panel p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[14px] font-medium text-[var(--text-main)]">Cache limit after restart</div>
              <div className="text-[12.5px] text-[var(--text-muted)]">Caps local album artwork &amp; metadata cache on disk.</div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-full glass-surface">
              {[128, 256, 512, 1024].map((mb) => (
                <button
                  key={mb}
                  type="button"
                  onClick={() => onUpdate({ cacheLimitMb: mb })}
                  className={`px-3 py-1 rounded-full text-[12px] font-mono-tabular cursor-pointer ${
                    settings.cacheLimitMb === mb ? 'bg-white/16 text-[var(--text-main)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {mb === 1024 ? '1 GB' : `${mb} MB`}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'keyboard' && (
        <div className="glass-panel divide-y divide-white/8 overflow-hidden">
          {[
            { action: 'Play / Pause', key: 'Space' },
            { action: 'Next track', key: `${mod} + →` },
            { action: 'Previous track', key: `${mod} + ←` },
            { action: 'Search catalog', key: `${mod} + K` },
            { action: 'Afterglow Cinema mode', key: 'F' },
            { action: 'Mute / Unmute', key: 'M' },
            { action: 'Open Equalizer', key: `${mod} + E` },
            { action: 'Exit overlay / cinema', key: 'Esc' },
          ].map((row) => (
            <div key={row.action} className="flex items-center justify-between px-5 py-3.5 text-[13.5px]">
              <span className="text-[var(--text-main)]">{row.action}</span>
              <kbd className="px-2.5 py-1 rounded-lg bg-white/10 font-mono-tabular text-[12px] text-[var(--accent)]">
                {row.key}
              </kbd>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'desktop' && (
        <div className="space-y-4">
          <div className="glass-panel p-6 space-y-4">
            <div className="space-y-1.5">
              <h2 className="font-display text-[20px] font-bold text-[var(--text-main)]">
                Rust + Tauri v2 Native Desktop Build
              </h2>
              <p className="text-[13.5px] text-[var(--text-muted)] leading-relaxed">
                This repository already includes a complete, ultra-lightweight Rust backend (<code className="font-mono text-[var(--accent)]">src-tauri/</code>) plus an automated GitHub Actions workflow (<code className="font-mono text-[var(--accent)]">.github/workflows/build-desktop.yml</code>) that builds both Windows <strong className="text-[var(--text-main)]">.exe / .msi</strong> and macOS Universal <strong className="text-[var(--text-main)]">.dmg</strong> installers.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="glass-surface p-4 space-y-1">
                <div className="text-[12px] text-[var(--text-subtle)]">Typical RAM (Halo / Tauri)</div>
                <div className="font-display text-[24px] font-bold text-[var(--accent)] tabular-nums">40–90 MB</div>
                <div className="text-[11.5px] text-[var(--text-muted)]">System WebView2 / WKWebView</div>
              </div>
              <div className="glass-surface p-4 space-y-1">
                <div className="text-[12px] text-[var(--text-subtle)]">Electron / Chromium baseline</div>
                <div className="font-display text-[24px] font-bold text-[var(--text-main)] tabular-nums">350–600 MB</div>
                <div className="text-[11.5px] text-[var(--text-muted)]">Bundled full browser engine</div>
              </div>
              <div className="glass-surface p-4 space-y-1">
                <div className="text-[12px] text-[var(--text-subtle)]">Release Binary Profile</div>
                <div className="font-display text-[24px] font-bold text-[var(--text-main)] tabular-nums">8–15 MB</div>
                <div className="text-[11.5px] text-[var(--text-muted)]">opt-level=&quot;z&quot; · LTO · stripped</div>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <div className="text-[13px] font-medium text-[var(--text-main)]">
                Compile locally on Windows or macOS
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/10 font-mono text-[12px] text-[var(--text-main)] overflow-x-auto whitespace-nowrap">
                  npm install &amp;&amp; npm install -D @tauri-apps/cli &amp;&amp; npx tauri build
                </code>
                <button
                  type="button"
                  onClick={() => copyText('tauri', 'npm install && npm install -D @tauri-apps/cli && npx tauri build')}
                  className="h-10 px-3.5 rounded-xl glass-btn text-[12px] flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {copiedKey === 'tauri' ? <Check className="w-3.5 h-3.5 text-[var(--accent)]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'tauri' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5 text-[13px] text-[var(--text-muted)] leading-relaxed pt-1">
              <p>
                <strong className="text-[var(--text-main)]">No Mac or Windows machine?</strong> Push this repo to GitHub and open the <em>Actions</em> tab to run <em>Build Desktop Installers (Windows .exe &amp; macOS .dmg)</em> automatically in the cloud.
              </p>
              <p>
                <strong className="text-[var(--text-main)]">Native audio option:</strong> To eliminate the Web Playback SDK completely for the absolute lowest RAM usage, add the Rust <code className="font-mono text-[var(--accent)]">librespot</code> crate in <code className="font-mono">src-tauri/Cargo.toml</code> (documented in <code className="font-mono">README-DESKTOP.md</code>).
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'about' && (
        <div className="glass-panel p-6 space-y-4">
          <div>
            <div className="font-display text-[22px] font-bold text-[var(--text-main)]">Halo</div>
            <div className="text-[13px] text-[var(--text-muted)]">
              Halo 1.0.0 · Independent Spotify client powered by React, Express OAuth proxy, and Rust (Tauri v2).
            </div>
          </div>
          <div className="h-px bg-white/8" />
          <div className="text-[12.5px] font-mono-tabular text-[var(--text-muted)] space-y-1">
            <div>Platform: {isMac ? 'macOS' : 'Windows / Web'}</div>
            <div>Audio engine: Web Audio API (10-band Biquad EQ + FFT)</div>
            <div>Lyrics provider: LRCLIB synced lyrics</div>
            <div>Desktop target: Tauri v2 (NSIS .exe, MSI, Universal .dmg)</div>
          </div>
        </div>
      )}
    </div>
  );
}
