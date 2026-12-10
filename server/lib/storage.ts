import type { StorageDriver } from './context';

/** R2 storage for the Cloudflare Worker deployment. */
export class R2Storage implements StorageDriver {
  constructor(private bucket: R2BucketLike) {}
  async put(key: string, data: ArrayBuffer, contentType: string) {
    await this.bucket.put(key, data, { httpMetadata: { contentType } });
  }
  async get(key: string) {
    const obj = await this.bucket.get(key);
    if (!obj) return null;
    const data = await obj.arrayBuffer();
    return { data, contentType: obj.httpMetadata?.contentType ?? guessType(key) };
  }
  async delete(key: string) {
    await this.bucket.delete(key);
  }
}

export interface R2BucketLike {
  put(key: string, value: ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<
    { arrayBuffer(): Promise<ArrayBuffer>; httpMetadata?: { contentType?: string } } | null
  >;
  delete(key: string): Promise<unknown>;
}

export function sanitizeKey(key: string): string {
  const clean = key
    .replace(/\\/g, '/')
    .split('/')
    .filter((segment) => segment && segment !== '.' && segment !== '..')
    .join('/');
  if (!/^[a-zA-Z0-9/_\-\.]+$/.test(clean) || clean.includes('..')) throw new Error('Invalid storage key');
  return clean;
}

export function guessType(key: string): string {
  if (key.endsWith('.png')) return 'image/png';
  if (key.endsWith('.webp')) return 'image/webp';
  if (key.endsWith('.gif')) return 'image/gif';
  if (key.endsWith('.mp4')) return 'video/mp4';
  return 'image/jpeg';
}

/** Detect real image type from magic bytes — never trust the client mime type. */
export function detectImageType(bytes: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  const riff = String.fromCharCode(...bytes.slice(0, 4));
  const webp = String.fromCharCode(...bytes.slice(8, 12));
  if (riff === 'RIFF' && webp === 'WEBP') return 'image/webp';
  return null;
}

export const extensionFor = (mime: string) =>
  mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
