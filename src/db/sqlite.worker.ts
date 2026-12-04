import sqlite3InitModule, { type Database, type Sqlite3Static } from '@sqlite.org/sqlite-wasm';
import { SCHEMA_SQL, SEED_STATUSES_SQL } from './schema';

export type WorkerPayload =
  | { type: 'init' }
  | { type: 'query'; sql: string; bind?: unknown[] }
  | { type: 'execute'; sql: string; bind?: unknown[] }
  | { type: 'transaction'; statements: Array<{ sql: string; bind?: unknown[] }> }
  | { type: 'exportDb' }
  | { type: 'importDb'; bytes: Uint8Array }
  | { type: 'eraseAll' };

export type WorkerRequest = WorkerPayload & { id: number };

export type StorageMode = 'opfs-sahpool' | 'memory';

export type WorkerResponse =
  | { id: number; ok: true; data?: unknown; storageMode?: StorageMode }
  | { id: number; ok: false; error: string };

let sqlite3: Sqlite3Static | null = null;
let db: Database | null = null;
let poolUtil: Awaited<ReturnType<Sqlite3Static['installOpfsSAHPoolVfs']>> | null = null;
let storageMode: StorageMode = 'memory';

async function initDb(): Promise<StorageMode> {
  if (db) return storageMode;

  sqlite3 = await sqlite3InitModule({
    print: () => {},
    printErr: (msg: string) => console.error('[sqlite-wasm]', msg),
  });

  try {
    if (typeof sqlite3.installOpfsSAHPoolVfs === 'function') {
      const util = await sqlite3.installOpfsSAHPoolVfs({
        initialCapacity: 6,
      });
      poolUtil = util;
      db = new util.OpfsSAHPoolDb('/kybook.sqlite3');
      storageMode = 'opfs-sahpool';
    } else {
      db = new sqlite3.oo1.DB('/kybook.sqlite3', 'ct');
      storageMode = 'memory';
    }
  } catch (err) {
    console.warn('OPFS SAHPool unavailable, falling back to in-memory DB:', err);
    db = new sqlite3.oo1.DB('/kybook.sqlite3', 'ct');
    storageMode = 'memory';
  }

  db.exec(SCHEMA_SQL);

  // Migrate existing order_statuses table if is_completed column is missing
  const cols = db.exec({
    sql: `PRAGMA table_info(order_statuses)`,
    returnValue: 'resultRows',
    rowMode: 'object',
  }) as Array<{ name: string }>;
  if (!cols.some((c) => c.name === 'is_completed')) {
    db.exec(`ALTER TABLE order_statuses ADD COLUMN is_completed INTEGER NOT NULL DEFAULT 0`);
    db.exec(`UPDATE order_statuses SET is_completed = 1 WHERE LOWER(name) = 'delivered'`);
  }

  // Migrate existing orders table if reference_image column is missing
  const orderCols = db.exec({
    sql: `PRAGMA table_info(orders)`,
    returnValue: 'resultRows',
    rowMode: 'object',
  }) as Array<{ name: string }>;
  if (!orderCols.some((c) => c.name === 'reference_image')) {
    db.exec(`ALTER TABLE orders ADD COLUMN reference_image TEXT DEFAULT NULL`);
  }

  // Migrate existing app_settings table if currency_symbol / date_format are missing
  const settingsCols = db.exec({
    sql: `PRAGMA table_info(app_settings)`,
    returnValue: 'resultRows',
    rowMode: 'object',
  }) as Array<{ name: string }>;
  if (!settingsCols.some((c) => c.name === 'currency_symbol')) {
    db.exec(`ALTER TABLE app_settings ADD COLUMN currency_symbol TEXT NOT NULL DEFAULT '₹'`);
  }
  if (!settingsCols.some((c) => c.name === 'date_format')) {
    db.exec(`ALTER TABLE app_settings ADD COLUMN date_format TEXT NOT NULL DEFAULT 'DD MMM YYYY'`);
  }

  db.exec(SEED_STATUSES_SQL);
  return storageMode;
}

function assertDb(): Database {
  if (!db) {
    throw new Error('Database not initialized');
  }
  return db;
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  try {
    switch (req.type) {
      case 'init': {
        const mode = await initDb();
        self.postMessage({ id: req.id, ok: true, storageMode: mode } satisfies WorkerResponse);
        break;
      }

      case 'query': {
        const database = assertDb();
        const rows = database.exec({
          sql: req.sql,
          ...(req.bind && req.bind.length > 0 ? { bind: req.bind as never } : {}),
          returnValue: 'resultRows',
          rowMode: 'object',
        });
        self.postMessage({ id: req.id, ok: true, data: rows } satisfies WorkerResponse);
        break;
      }

      case 'execute': {
        const database = assertDb();
        database.exec({
          sql: req.sql,
          ...(req.bind && req.bind.length > 0 ? { bind: req.bind as never } : {}),
        });
        const lastInsertRowId = database.selectValue('SELECT last_insert_rowid()');
        const changes = database.changes();
        self.postMessage({
          id: req.id,
          ok: true,
          data: { lastInsertRowId: Number(lastInsertRowId), changes },
        } satisfies WorkerResponse);
        break;
      }

      case 'transaction': {
        const database = assertDb();
        const results: Array<{ lastInsertRowId: number; changes: number }> = [];
        database.transaction(() => {
          for (const stmt of req.statements) {
            database.exec({
              sql: stmt.sql,
              ...(stmt.bind && stmt.bind.length > 0 ? { bind: stmt.bind as never } : {}),
            });
            results.push({
              lastInsertRowId: Number(database.selectValue('SELECT last_insert_rowid()')),
              changes: database.changes(),
            });
          }
        });
        self.postMessage({ id: req.id, ok: true, data: results } satisfies WorkerResponse);
        break;
      }

      case 'exportDb': {
        const database = assertDb();
        if (!sqlite3) throw new Error('SQLite not initialized');
        const bytes = sqlite3.capi.sqlite3_js_db_export(database);
        self.postMessage(
          { id: req.id, ok: true, data: bytes } satisfies WorkerResponse,
          { transfer: [bytes.buffer] }
        );
        break;
      }

      case 'importDb': {
        if (!sqlite3) throw new Error('SQLite not initialized');
        const bytes = req.bytes;
        if (db) {
          db.close();
          db = null;
        }
        if (storageMode === 'opfs-sahpool' && poolUtil?.importDb) {
          await poolUtil.importDb('/kybook.sqlite3', bytes);
          db = new poolUtil.OpfsSAHPoolDb('/kybook.sqlite3');
        } else {
          const newDb = new sqlite3.oo1.DB('/kybook.sqlite3', 'ct');
          const p = sqlite3.wasm.allocFromTypedArray(bytes);
          const rc = sqlite3.capi.sqlite3_deserialize(
            newDb,
            'main',
            p,
            bytes.byteLength,
            bytes.byteLength,
            sqlite3.capi.SQLITE_DESERIALIZE_FREEONCLOSE |
              sqlite3.capi.SQLITE_DESERIALIZE_RESIZEABLE
          );
          newDb.checkRc(rc);
          db = newDb;
        }
        db.exec(SCHEMA_SQL);
        db.exec(SEED_STATUSES_SQL);
        self.postMessage({ id: req.id, ok: true, storageMode } satisfies WorkerResponse);
        break;
      }

      case 'eraseAll': {
        if (db) {
          db.close();
          db = null;
        }
        if (poolUtil && 'wipeFiles' in poolUtil && typeof poolUtil.wipeFiles === 'function') {
          await poolUtil.wipeFiles();
        }
        poolUtil = null;
        self.postMessage({ id: req.id, ok: true } satisfies WorkerResponse);
        break;
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    self.postMessage({ id: req.id, ok: false, error: message } satisfies WorkerResponse);
  }
};
