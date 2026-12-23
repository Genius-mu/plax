import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { AppError } from '../http.js';

const MAX_BYTES = 5 * 1024 * 1024;

/** Identify the image from its first bytes; the file name and declared type can lie. */
function detectImage(buf: Buffer): string | null {
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

export interface DecodedImage {
  data: Buffer;
  extension: string;
}

export function decodeImage(dataUrl: string, label: string): DecodedImage {
  const data = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
  const extension = detectImage(data);
  if (!extension) throw new AppError(400, 'BAD_IMAGE', `The ${label} must be a JPG, PNG or WebP image.`);
  if (data.length > MAX_BYTES) throw new AppError(413, 'TOO_LARGE', `The ${label} is larger than 5 MB.`);
  return { data, extension };
}

export async function saveFile(key: string, data: Buffer | string) {
  const target = path.join(config.uploadsDir, key);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, data);
}

/** Returns null when the file is missing. Keys come from the database, never from the request. */
export async function readStoredFile(key: string): Promise<Buffer | null> {
  const target = path.resolve(config.uploadsDir, key);
  if (!target.startsWith(config.uploadsDir + path.sep)) return null;
  return readFile(target).catch(() => null);
}
