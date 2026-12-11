import { DatabaseSync } from 'node:sqlite';
import { readdir, readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { NodeD1 } from '../server/lib/db';

async function main() {
  const dbPath = process.env.DB_PATH ?? join(process.cwd(), 'data', 'souq.db');
  await mkdir(join(process.cwd(), 'data'), { recursive: true });
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const db = new NodeD1(sqlite);
  const dir = join(process.cwd(), 'migrations');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    const sql = await readFile(join(dir, file), 'utf8');
    await db.exec(sql);
    console.log(`✓ applied ${file}`);
  }
  console.log(`Database ready at ${dbPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
