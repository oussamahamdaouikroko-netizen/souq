import { Hono } from 'hono';
import type { HonoEnv } from '../lib/context';
import { deps } from '../lib/context';
import { apiError, notFound } from '../lib/errors';
import { requireUser } from '../lib/guards';
import { checkRateLimit } from '../lib/rate-limit';
import { detectImageType, extensionFor, guessType } from '../lib/storage';
import { MAX_UPLOAD_BYTES } from '../../shared/constants';

export const uploadRoutes = new Hono<HonoEnv>();

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

uploadRoutes.post('/', async (c) => {
  const { db, storage } = deps(c);
  const user = requireUser(c);
  if (!(await checkRateLimit(db, `upload:${user.id}`, 80, 3600))) {
    throw apiError(429, 'Upload limit reached. Please try again later.');
  }
  const contentType = c.req.header('content-type') ?? '';
  if (!contentType.includes('multipart/form-data')) {
    throw apiError(415, 'Expected multipart/form-data');
  }
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    throw apiError(400, 'Malformed upload');
  }
  const file = form.get('file');
  if (!(file instanceof File)) throw apiError(422, 'No file field in the upload');
  if (file.size === 0) throw apiError(422, 'Empty file');
  if (file.size > MAX_UPLOAD_BYTES) {
    throw apiError(413, `Each image must be smaller than ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB`);
  }
  if (file.type && !ALLOWED.has(file.type)) {
    throw apiError(415, 'Only JPEG, PNG or WebP images are accepted');
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const realType = detectImageType(bytes);
  if (!realType) throw apiError(415, 'The file is not a valid image');
  const ext = extensionFor(realType);
  const date = new Date();
  const key = `products/${date.getUTCFullYear()}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${ext}`;
  await storage.put(key, bytes.buffer as ArrayBuffer, realType);
  return c.json({ url: `/api/uploads/${key}`, key, size: file.size, type: realType }, 201);
});

uploadRoutes.get('/*', async (c) => {
  const { storage } = deps(c);
  const key = c.req.path.replace(/^\/api\/uploads\//, '');
  if (!key || key.includes('..')) throw notFound('File');
  if (!storage.get) throw notFound('File');
  try {
    const file = await storage.get(key);
    if (!file) throw notFound('File');
    return new Response(file.data, {
      headers: {
        'Content-Type': file.contentType || guessType(key),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'inline',
      },
    });
  } catch {
    throw notFound('File');
  }
});
