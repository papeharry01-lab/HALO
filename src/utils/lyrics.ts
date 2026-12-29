import type { LyricLine } from '../types/music';

const LRC_LINE_REGEX = /^\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\](.*)$/;

export function parseLrc(lrc: string): LyricLine[] {
  const result: LyricLine[] = [];
  const rawLines = lrc.split(/\r?\n/);
  for (const raw of rawLines) {
    const match = LRC_LINE_REGEX.exec(raw.trim());
    if (!match) continue;
    const mins = Number(match[1]);
    const secs = Number(match[2]);
    const fracRaw = match[3] || '0';
    const fracMs = fracRaw.length === 1 ? Number(fracRaw) * 100 : fracRaw.length === 2 ? Number(fracRaw) * 10 : Number(fracRaw);
    const text = match[4].trim();
    const timeMs = mins * 60_000 + secs * 1000 + fracMs;
    if (text.length > 0) {
      result.push({ timeMs, text });
    }
  }
  return result.sort((a, b) => a.timeMs - b.timeMs);
}

export function findActiveLyricIndex(lines: LyricLine[], currentMs: number): number {
  if (lines.length === 0) return -1;
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].timeMs <= currentMs) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}

export function formatTime(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
