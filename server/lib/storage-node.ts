import { mkdir, writeFile, readFile, unlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { StorageDriver } from './context';
import { sanitizeKey, guessType } from './storage';

const ROOT = join(process.cwd(), 'data', 'uploads');

/** Local disk storage used for development and the self-hosted Node runtime. */
export class LocalStorage implements StorageDriver {
  async put(key: string, data: ArrayBuffer, _contentType: string) {
    const safe = sanitizeKey(key);
    const file = join(ROOT, safe);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, Buffer.from(data));
  }
  async get(key: string) {
    const safe = sanitizeKey(key);
    const file = join(ROOT, safe);
    const data = await readFile(file);
    return { data: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer, contentType: guessType(safe) };
  }
  async delete(key: string) {
    try {
      await unlink(join(ROOT, sanitizeKey(key)));
    } catch {
      /* noop */
    }
  }
}

