import { serve } from '@hono/node-server';
import { readFile, readdir, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from './app';
import { NodeD1 } from './lib/db';
import { LocalStorage } from './lib/storage-node';
import type { AppConfig } from './lib/context';

const PORT = Number(process.env.PORT ?? 8787);
const DB_PATH = process.env.DB_PATH ?? join(process.cwd(), 'data', 'souq.db');
const isProduction = process.env.NODE_ENV === 'production';

async function migrate(db: NodeD1) {
  const dir = join(process.cwd(), 'migrations');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    const sql = await readFile(join(dir, file), 'utf8');
    await db.exec(sql);
  }
}

async function main() {
  await mkdir(join(process.cwd(), 'data'), { recursive: true });
  const sqlite = new DatabaseSync(DB_PATH);
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const db = new NodeD1(sqlite);
  await migrate(db);

  const config: AppConfig = {
    appOrigin: process.env.APP_ORIGIN ?? `http://localhost:${PORT}`,
    isProduction,
    sessionDays: Number(process.env.SESSION_DAYS ?? 30),
    allowDevReset: !isProduction,
  };
  const app = createApp({ db, storage: new LocalStorage(), config });

  const distDir = join(process.cwd(), 'web', 'dist');
  const mime: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.txt': 'text/plain; charset=utf-8',
    '.xml': 'application/xml',
  };

  serve(
    {
      port: PORT,
      hostname: '0.0.0.0',
      fetch: async (request: Request) => {
        const url = new URL(request.url);
        const response = await app.fetch(request);
        if (response.status !== 404 || url.pathname.startsWith('/api/') || !isProduction || !existsSync(distDir)) {
          return response;
        }
        // SPA static hosting
        let path = decodeURIComponent(url.pathname);
        if (path === '/') path = '/index.html';
        let file = join(distDir, path.replace(/^\/+/, ''));
        if (!existsSync(file) || path.includes('..')) file = join(distDir, 'index.html');
        try {
          const data = await readFile(file);
          return new Response(data, {
            headers: {
              'Content-Type': mime[extname(file)] ?? 'application/octet-stream',
              'Cache-Control': file.endsWith('index.html')
                ? 'no-cache'
                : 'public, max-age=31536000, immutable',
            },
          });
        } catch {
          return new Response('Not found', { status: 404 });
        }
      },
    },
    (info) => {
      console.log(`SOUQ API listening on http://0.0.0.0:${info.port} (${isProduction ? 'production' : 'development'})`);
    },
  );
}

main().catch((err) => {
  console.error('Failed to start SOUQ server', err);
  process.exit(1);
});
