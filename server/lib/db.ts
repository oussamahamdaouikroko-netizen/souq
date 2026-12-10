/**
 * Minimal D1-compatible adapter on top of node:sqlite.
 * The exact same SQL and repository code runs locally and on Cloudflare D1.
 */
import { DatabaseSync } from 'node:sqlite';

type BindValue = string | number | null | Uint8Array;

function normalize(value: unknown): BindValue {
  if (value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value instanceof Date) return value.toISOString();
  if (value === null) return null;
  return value as BindValue;
}

export interface D1Meta {
  changes: number;
  last_row_id: number | null;
  duration: number;
}
export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: D1Meta;
}

export class NodeStatement {
  constructor(
    private db: DatabaseSync,
    private sql: string,
    private params: BindValue[] = [],
  ) {}

  bind(...values: unknown[]): NodeStatement {
    return new NodeStatement(this.db, this.sql, values.map(normalize));
  }

  async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
    const row = this.db.prepare(this.sql).get(...this.params) as Record<string, unknown> | undefined;
    if (!row) return null;
    if (colName) return (row[colName] ?? null) as T | null;
    return row as T;
  }

  async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const rows = this.db.prepare(this.sql).all(...this.params) as T[];
    return { results: rows, success: true, meta: { changes: 0, last_row_id: null, duration: 0 } };
  }

  async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const info = this.db.prepare(this.sql).run(...this.params);
    const changes = Number(info.changes ?? 0);
    const last = info.lastInsertRowid;
    return {
      results: [],
      success: true,
      meta: {
        changes,
        last_row_id: last === undefined ? null : Number(last),
        duration: 0,
      },
    };
  }
}

export class NodeD1 {
  constructor(private db: DatabaseSync) {}

  prepare(sql: string): NodeStatement {
    return new NodeStatement(this.db, sql);
  }

  async batch(stmts: NodeStatement[]): Promise<D1Result[]> {
    const out: D1Result[] = [];
    for (const stmt of stmts) out.push(await stmt.run());
    return out;
  }

  async exec(sql: string) {
    this.db.exec(sql);
    return { count: 1, duration: 0 };
  }
}

/** Subset of the Cloudflare D1 interface used by the application. */
export interface D1DatabaseLike {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(col?: string): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
      run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
    };
    first<T = Record<string, unknown>>(col?: string): Promise<T | null>;
    all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
    run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  };
  batch(statements: unknown[]): Promise<D1Result[]>;
  exec(sql: string): Promise<{ count: number; duration: number }>;
}
