export type NavView =
  | 'home'
  | 'search'
  | 'liked'
  | 'recents'
  | 'local'
  | 'themes'
  | 'library'
  | 'settings'
  | 'nowplaying'
  | 'playlist';

export type LibraryTab = 'playlists' | 'albums' | 'artists';

export type SettingsTab =
  | 'general'
  | 'playback'
  | 'equalizer'
  | 'lyrics'
  | 'performance'
  | 'downloads'
  | 'keyboard'
  | 'desktop'
  | 'about';

export interface SpotifyUser {
  id: string;
  display_name?: string;
  email?: string;
  country?: string;
  product?: string;
  images?: Array<{ url: string }>;
}

export interface UnifiedTrack {
  id: string;
  uri?: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  coverUrl?: string;
  source: 'spotify' | 'local';
  localUrl?: string;
  addedAt?: string;
  playedAt?: string;
  bpm?: number;
  fileSizeBytes?: number;
  fileFormat?: string;
}

export interface UnifiedPlaylist {
  id: string;
  name: string;
  description?: string;
  owner: string;
  coverUrl?: string;
  trackCount: number;
  uri?: string;
}

export interface UnifiedAlbum {
  id: string;
  name: string;
  artist: string;
  coverUrl?: string;
  releaseYear?: string;
  uri?: string;
}

export interface UnifiedArtist {
  id: string;
  name: string;
  imageUrl?: string;
  followers?: number;
  genres?: string[];
}

export interface LyricLine {
  timeMs: number;
  text: string;
}

export interface LyricsState {
  loading: boolean;
  found: boolean;
  synced: LyricLine[];
  plain: string | null;
  instrumental: boolean;
  source: string;
}

export interface ColorTheme {
  id: string;
  name: string;
  author: string;
  bgBase: string;
  glowA: string;
  glowB: string;
  glowC: string;
  accent: string;
  accentText: string;
  previewSwatches: [string, string, string];
}

export interface WindowStyle {
  id: string;
  name: string;
  subtitle: string;
  blur: number;
  edgeOpacity: number;
  radius: number;
  saturate: number;
  glassBg: string;
}

export type AfterglowLook =
  | 'calm'
  | 'aurora'
  | 'vinyl'
  | 'halo'
  | 'blackhole'
  | 'blurred'
  | 'edgelight'
  | 'lightring'
  | 'hologram'
  | 'lensflare'
  | 'waves'
  | 'strings'
  | 'silk'
  | 'soundwave'
  | 'rings'
  | 'nightsea'
  | 'peaks'
  | 'soundbars'
  | 'liquidglass'
  | 'cosmos'
  | 'galaxy'
  | 'tunnel'
  | 'neon'
  | 'lava'
  | 'fire'
  | 'smoke'
  | 'rain'
  | 'fireflies';

export type CinemaStyle =
  | 'covers'
  | 'magazine'
  | 'musicvideo'
  | 'stage'
  | 'lyricfocus'
  | 'spotlight'
  | 'glasscards'
  | 'ambient'
  | 'disc'
  | 'orbit'
  | 'flight'
  | 'bigclock'
  | 'tunnel'
  | 'messages';

export interface AppSettings {
  themeId: string;
  windowStyleId: string;
  bgMode: 'music' | 'theme';
  customAccent: string | null;
  refraction: number; // 0-100
  edgeHighlights: number; // 0-100
  roundedCorners: number; // 0-100
  customCssEnabled: boolean;
  customCss: string;
  language: string;
  launchOnStartup: boolean;
  closeToTray: boolean;
  normalizeVolume: boolean;
  audioQuality: 'Automatic' | 'Lossless' | 'Very High' | 'High' | 'Normal';
  lyricsSize: 'small' | 'normal' | 'large';
  lyricsHighlight: 'word' | 'line' | 'fill';
  lyricsRomanize: boolean;
  lyricsTimingOffsetMs: number;
  lyricFontStyle: 'sans' | 'editorial' | 'mixed';
  showBreathingDots: boolean;
  backdropBrightness: number; // 40-140
  blurStrength: number; // 0-100
  glowIntensity: number; // 0-100
  lyricGlow: number; // 0-100
  particleDensity: number; // 0-100
  frameLimit: '60' | '90' | 'adaptive';
  autoPerformance: boolean;
  energySaver: boolean;
  reduceMotion: boolean;
  cacheLimitMb: number;
  eqEnabled: boolean;
  eqPreampDb: number;
  eqBandsDb: number[];
  eqPreset: string;
  afterglowLook: AfterglowLook;
  cinemaStyle: CinemaStyle;
}

export const HERO_ECLIPSE_IMG = '/src/assets/images/hero_eclipse_art_1798517809437.jpg';
export const THEME_GLASS_IMG = '/src/assets/images/theme_liquid_glass_1798517809742.jpg';
export const BROWSE_BANNER_IMG = '/src/assets/images/browse_ambient_banner_1798517810300.jpg';
export const APP_ICON_IMG = '/src/assets/images/app_icon_halo_1798517810003.jpg';
