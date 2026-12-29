/**
 * Zero-dependency binary parser for embedded cover art and basic tags
 * from local audio files (MP3 ID3v2, FLAC, M4A/MP4, OGG/Opus).
 * Keeps RAM minimal by slicing only header/tag ranges instead of reading
 * entire multi-megabyte lossless files into memory.
 */

export interface ExtractedAudioMetadata {
  coverUrl?: string;
  title?: string;
  artist?: string;
  album?: string;
}

const SAFE_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']);

function normalizeMime(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (lower === 'image/jpg' || lower === 'jpg' || lower === 'jpeg') return 'image/jpeg';
  if (lower === 'png') return 'image/png';
  if (SAFE_IMAGE_MIMES.has(lower)) return lower;
  return '';
}

function sniffImageMime(bytes: Uint8Array): string {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return 'image/gif';
  }
  return '';
}

function toBlobUrl(rawBytes: Uint8Array, declaredMime?: string): string | undefined {
  if (rawBytes.length < 16) return undefined;
  const mime = sniffImageMime(rawBytes) || (declaredMime ? normalizeMime(declaredMime) : '');
  if (!mime || !SAFE_IMAGE_MIMES.has(mime)) return undefined;
  // Copy into a tight ArrayBuffer so we don't retain the larger tag buffer in RAM
  const tight = new Uint8Array(rawBytes.byteLength);
  tight.set(rawBytes);
  return URL.createObjectURL(new Blob([tight], { type: mime }));
}

function readSynchsafe32(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function decodeText(bytes: Uint8Array, encoding: number): string {
  try {
    if (encoding === 1 || encoding === 2) {
      const dec = new TextDecoder(encoding === 2 ? 'utf-16be' : 'utf-16');
      return dec.decode(bytes).replace(/\0/g, '').trim();
    }
    if (encoding === 3) {
      return new TextDecoder('utf-8').decode(bytes).replace(/\0/g, '').trim();
    }
    return new TextDecoder('iso-8859-1').decode(bytes).replace(/\0/g, '').trim();
  } catch {
    return '';
  }
}

function parseAscii(bytes: Uint8Array, start: number, len: number): string {
  let out = '';
  for (let i = start; i < start + len && i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function findNull(bytes: Uint8Array, start: number, end: number): number {
  for (let i = start; i < end; i++) {
    if (bytes[i] === 0) return i;
  }
  return -1;
}

function findDoubleNull(bytes: Uint8Array, start: number, end: number): number {
  for (let i = start; i + 1 < end; i += 2) {
    if (bytes[i] === 0 && bytes[i + 1] === 0) return i;
  }
  return -1;
}

async function parseId3v2(file: File): Promise<ExtractedAudioMetadata> {
  const result: ExtractedAudioMetadata = {};
  if (file.size < 10) return result;
  const headerBuf = await file.slice(0, 10).arrayBuffer();
  const header = new Uint8Array(headerBuf);
  if (parseAscii(header, 0, 3) !== 'ID3') return result;

  const version = header[3];
  const flags = header[5];
  const tagSize = readSynchsafe32(new DataView(headerBuf), 6);
  // Cap tag read at 12 MB to protect RAM on malformed files
  const readLen = Math.min(tagSize, 12 * 1024 * 1024, Math.max(0, file.size - 10));
  if (readLen <= 0) return result;

  const bodyBuf = await file.slice(10, 10 + readLen).arrayBuffer();
  const bytes = new Uint8Array(bodyBuf);
  const view = new DataView(bodyBuf);

  let pos = 0;
  // Skip extended header if present
  if ((flags & 0x40) !== 0 && pos + 4 <= bytes.length) {
    const extSize = version === 4 ? readSynchsafe32(view, pos) : view.getUint32(pos, false);
    pos += extSize;
  }

  while (pos < bytes.length) {
    if (version === 2) {
      if (pos + 6 > bytes.length) break;
      const frameId = parseAscii(bytes, pos, 3);
      if (!/^[A-Z0-9]{3}$/.test(frameId)) break;
      const frameSize = (bytes[pos + 3] << 16) | (bytes[pos + 4] << 8) | bytes[pos + 5];
      pos += 6;
      if (frameSize <= 0 || pos + frameSize > bytes.length) break;
      const frame = bytes.subarray(pos, pos + frameSize);
      pos += frameSize;

      if (frameId === 'PIC' && !result.coverUrl && frame.length > 6) {
        const encoding = frame[0];
        const imgFormat = parseAscii(frame, 1, 3);
        const descStart = 5;
        const descEnd =
          encoding === 1 || encoding === 2
            ? findDoubleNull(frame, descStart, frame.length)
            : findNull(frame, descStart, frame.length);
        const imgStart = descEnd >= 0 ? descEnd + (encoding === 1 || encoding === 2 ? 2 : 1) : descStart;
        result.coverUrl = toBlobUrl(frame.subarray(imgStart), imgFormat);
      } else if (frameId === 'TT2' && !result.title) {
        result.title = decodeText(frame.subarray(1), frame[0]);
      } else if (frameId === 'TP1' && !result.artist) {
        result.artist = decodeText(frame.subarray(1), frame[0]);
      } else if (frameId === 'TAL' && !result.album) {
        result.album = decodeText(frame.subarray(1), frame[0]);
      }
    } else {
      if (pos + 10 > bytes.length) break;
      const frameId = parseAscii(bytes, pos, 4);
      if (!/^[A-Z0-9]{4}$/.test(frameId)) break;
      const frameSize = version === 4 ? readSynchsafe32(view, pos + 4) : view.getUint32(pos + 4, false);
      pos += 10;
      if (frameSize <= 0 || pos + frameSize > bytes.length) break;
      const frame = bytes.subarray(pos, pos + frameSize);
      pos += frameSize;

      if (frameId === 'APIC' && !result.coverUrl && frame.length > 4) {
        const encoding = frame[0];
        const mimeEnd = findNull(frame, 1, frame.length);
        if (mimeEnd > 0) {
          const mime = parseAscii(frame, 1, mimeEnd - 1);
          // Skip picture type byte (mimeEnd + 1)
          const descStart = mimeEnd + 2;
          const descEnd =
            encoding === 1 || encoding === 2
              ? findDoubleNull(frame, descStart, frame.length)
              : findNull(frame, descStart, frame.length);
          const imgStart = descEnd >= 0 ? descEnd + (encoding === 1 || encoding === 2 ? 2 : 1) : descStart;
          if (imgStart < frame.length) {
            result.coverUrl = toBlobUrl(frame.subarray(imgStart), mime);
          }
        }
      } else if (frameId === 'TIT2' && !result.title) {
        result.title = decodeText(frame.subarray(1), frame[0]);
      } else if (frameId === 'TPE1' && !result.artist) {
        result.artist = decodeText(frame.subarray(1), frame[0]);
      } else if (frameId === 'TALB' && !result.album) {
        result.album = decodeText(frame.subarray(1), frame[0]);
      }
    }

    if (result.coverUrl && result.title && result.artist && result.album) break;
  }

  return result;
}

function parseFlacPictureBlock(bytes: Uint8Array): string | undefined {
  if (bytes.length < 32) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 4; // skip picture type
  const mimeLen = view.getUint32(pos, false);
  pos += 4;
  if (pos + mimeLen > bytes.length) return undefined;
  const mime = parseAscii(bytes, pos, mimeLen);
  pos += mimeLen;
  if (pos + 4 > bytes.length) return undefined;
  const descLen = view.getUint32(pos, false);
  pos += 4 + descLen;
  // skip width, height, depth, indexed colors (16 bytes)
  pos += 16;
  if (pos + 4 > bytes.length) return undefined;
  const dataLen = view.getUint32(pos, false);
  pos += 4;
  if (dataLen <= 0 || pos + dataLen > bytes.length) return undefined;
  return toBlobUrl(bytes.subarray(pos, pos + dataLen), mime);
}

function parseVorbisComments(bytes: Uint8Array, out: ExtractedAudioMetadata): void {
  if (bytes.length < 8) return;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder('utf-8');
  let pos = 0;
  const vendorLen = view.getUint32(pos, true);
  pos += 4 + vendorLen;
  if (pos + 4 > bytes.length) return;
  const count = Math.min(view.getUint32(pos, true), 256);
  pos += 4;
  for (let i = 0; i < count; i++) {
    if (pos + 4 > bytes.length) break;
    const len = view.getUint32(pos, true);
    pos += 4;
    if (pos + len > bytes.length) break;
    const entry = decoder.decode(bytes.subarray(pos, pos + len));
    pos += len;
    const eq = entry.indexOf('=');
    if (eq <= 0) continue;
    const key = entry.slice(0, eq).toUpperCase();
    const val = entry.slice(eq + 1).trim();
    if (!val) continue;
    if (key === 'TITLE' && !out.title) out.title = val;
    else if (key === 'ARTIST' && !out.artist) out.artist = val;
    else if (key === 'ALBUM' && !out.album) out.album = val;
    else if (key === 'METADATA_BLOCK_PICTURE' && !out.coverUrl && val.length < 10 * 1024 * 1024) {
      try {
        const bin = atob(val);
        const picBytes = new Uint8Array(bin.length);
        for (let j = 0; j < bin.length; j++) picBytes[j] = bin.charCodeAt(j);
        out.coverUrl = parseFlacPictureBlock(picBytes);
      } catch {
        // Ignore malformed base64 picture
      }
    }
  }
}

async function parseFlac(file: File): Promise<ExtractedAudioMetadata> {
  const result: ExtractedAudioMetadata = {};
  if (file.size < 4) return result;
  const sig = parseAscii(new Uint8Array(await file.slice(0, 4).arrayBuffer()), 0, 4);
  if (sig !== 'fLaC') return result;

  let offset = 4;
  for (let i = 0; i < 64 && offset + 4 <= file.size; i++) {
    const hdr = new Uint8Array(await file.slice(offset, offset + 4).arrayBuffer());
    const isLast = (hdr[0] & 0x80) !== 0;
    const blockType = hdr[0] & 0x7f;
    const blockLen = (hdr[1] << 16) | (hdr[2] << 8) | hdr[3];
    offset += 4;
    if (blockLen > 0 && blockLen <= 12 * 1024 * 1024 && offset + blockLen <= file.size) {
      if (blockType === 6 && !result.coverUrl) {
        const block = new Uint8Array(await file.slice(offset, offset + blockLen).arrayBuffer());
        result.coverUrl = parseFlacPictureBlock(block);
      } else if (blockType === 4) {
        const block = new Uint8Array(await file.slice(offset, offset + blockLen).arrayBuffer());
        parseVorbisComments(block, result);
      }
    }
    offset += blockLen;
    if (isLast) break;
  }

  return result;
}

function scanMp4Atoms(
  bytes: Uint8Array,
  view: DataView,
  start: number,
  end: number,
  out: ExtractedAudioMetadata,
): void {
  let pos = start;
  const decoder = new TextDecoder('utf-8');
  while (pos + 8 <= end) {
    let size = view.getUint32(pos, false);
    const type = parseAscii(bytes, pos + 4, 4);
    let headerSize = 8;
    if (size === 1 && pos + 16 <= end) {
      // 64-bit extended size (read low 32 bits safely for metadata atoms)
      size = view.getUint32(pos + 12, false);
      headerSize = 16;
    } else if (size === 0) {
      size = end - pos;
    }
    if (size < headerSize || pos + size > end) break;
    const bodyStart = pos + headerSize;
    const bodyEnd = pos + size;

    if (type === 'moov' || type === 'udta' || type === 'ilst') {
      scanMp4Atoms(bytes, view, bodyStart, bodyEnd, out);
    } else if (type === 'meta') {
      // meta box has 4-byte version/flags header before child atoms
      scanMp4Atoms(bytes, view, Math.min(bodyStart + 4, bodyEnd), bodyEnd, out);
    } else if (type === 'covr' || type === '\u00a9nam' || type === '\u00a9ART' || type === '\u00a9alb') {
      let inner = bodyStart;
      while (inner + 8 <= bodyEnd) {
        const dataSize = view.getUint32(inner, false);
        const dataType = parseAscii(bytes, inner + 4, 4);
        if (dataSize < 16 || inner + dataSize > bodyEnd) break;
        if (dataType === 'data') {
          const payload = bytes.subarray(inner + 16, inner + dataSize);
          const indicator = view.getUint32(inner + 8, false);
          if (type === 'covr' && !out.coverUrl) {
            const declared = indicator === 13 ? 'image/jpeg' : indicator === 14 ? 'image/png' : undefined;
            out.coverUrl = toBlobUrl(payload, declared);
          } else if (type === '\u00a9nam' && !out.title) {
            out.title = decoder.decode(payload).trim();
          } else if (type === '\u00a9ART' && !out.artist) {
            out.artist = decoder.decode(payload).trim();
          } else if (type === '\u00a9alb' && !out.album) {
            out.album = decoder.decode(payload).trim();
          }
        }
        inner += dataSize;
      }
    }

    pos += size;
  }
}

async function parseMp4(file: File): Promise<ExtractedAudioMetadata> {
  const result: ExtractedAudioMetadata = {};
  if (file.size < 16) return result;
  const ftyp = new Uint8Array(await file.slice(4, 8).arrayBuffer());
  if (parseAscii(ftyp, 0, 4) !== 'ftyp') return result;

  // Walk top-level atoms to locate moov without reading mdat audio data
  let offset = 0;
  for (let i = 0; i < 64 && offset + 8 <= file.size; i++) {
    const hdrBuf = await file.slice(offset, offset + 8).arrayBuffer();
    const hdrView = new DataView(hdrBuf);
    const hdrBytes = new Uint8Array(hdrBuf);
    let size = hdrView.getUint32(0, false);
    const type = parseAscii(hdrBytes, 4, 4);
    let headerSize = 8;
    if (size === 1 && offset + 16 <= file.size) {
      const extBuf = await file.slice(offset + 8, offset + 16).arrayBuffer();
      const extView = new DataView(extBuf);
      size = extView.getUint32(0, false) * 0x100000000 + extView.getUint32(4, false);
      headerSize = 16;
    } else if (size === 0) {
      size = file.size - offset;
    }
    if (size < headerSize || offset + size > file.size) break;

    if (type === 'moov') {
      const readSize = Math.min(size - headerSize, 12 * 1024 * 1024);
      const moovBuf = await file.slice(offset + headerSize, offset + headerSize + readSize).arrayBuffer();
      scanMp4Atoms(new Uint8Array(moovBuf), new DataView(moovBuf), 0, moovBuf.byteLength, result);
      break;
    }
    offset += size;
  }

  return result;
}

async function parseOggPicture(file: File): Promise<ExtractedAudioMetadata> {
  const result: ExtractedAudioMetadata = {};
  const maxScan = Math.min(file.size, 4 * 1024 * 1024);
  if (maxScan < 64) return result;
  const buf = await file.slice(0, maxScan).arrayBuffer();
  const bytes = new Uint8Array(buf);
  if (parseAscii(bytes, 0, 4) !== 'OggS') return result;

  // Quick scan for METADATA_BLOCK_PICTURE=<base64> inside Ogg header pages
  const text = new TextDecoder('iso-8859-1').decode(bytes);
  const marker = 'METADATA_BLOCK_PICTURE=';
  const idx = text.indexOf(marker);
  if (idx >= 0) {
    const start = idx + marker.length;
    let end = start;
    while (end < text.length && /[A-Za-z0-9+/=]/.test(text[end])) end++;
    if (end - start > 64) {
      try {
        const bin = atob(text.slice(start, end));
        const picBytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) picBytes[i] = bin.charCodeAt(i);
        result.coverUrl = parseFlacPictureBlock(picBytes);
      } catch {
        // Ignore malformed Ogg base64 picture
      }
    }
  }
  return result;
}

export async function extractAudioMetadata(file: File): Promise<ExtractedAudioMetadata> {
  try {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (ext === 'mp3' || file.type === 'audio/mpeg') {
      return await parseId3v2(file);
    }
    if (ext === 'flac' || file.type === 'audio/flac') {
      return await parseFlac(file);
    }
    if (ext === 'm4a' || ext === 'mp4' || ext === 'aac' || file.type === 'audio/mp4' || file.type === 'audio/x-m4a') {
      return await parseMp4(file);
    }
    if (ext === 'ogg' || ext === 'opus' || file.type.includes('ogg')) {
      return await parseOggPicture(file);
    }
    // Fallback probe for MP3 ID3 header even with unusual extension
    return await parseId3v2(file);
  } catch {
    return {};
  }
}
