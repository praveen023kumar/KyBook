import type {
  StorageMode,
  WorkerPayload,
  WorkerRequest,
  WorkerResponse,
} from './sqlite.worker';

type PendingRequest = {
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
};

class SqliteClient {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, PendingRequest>();
  private initPromise: Promise<StorageMode> | null = null;
  private lockConflict = false;
  private storageMode: StorageMode = 'memory';

  async hasExistingDatabase(): Promise<boolean> {
    try {
      if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) {
        return false;
      }
      const root = await navigator.storage.getDirectory();
      const iter = (root as unknown as { keys: () => AsyncIterableIterator<string> }).keys();
      for await (const _key of iter) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async init(): Promise<{ storageMode: StorageMode; lockConflict: boolean }> {
    if (!this.initPromise) {
      this.initPromise = this.startWorker();
    }
    const mode = await this.initPromise;
    return { storageMode: mode, lockConflict: this.lockConflict };
  }

  private async startWorker(): Promise<StorageMode> {
    // Acquire a non-blocking Web Lock to detect if another tab already holds OPFS.
    if (typeof navigator !== 'undefined' && navigator.locks) {
      const acquired = await new Promise<boolean>((resolve) => {
        navigator.locks.request(
          'kybook-sqlite-opfs-lock',
          { ifAvailable: true },
          async (lock) => {
            if (!lock) {
              resolve(false);
              return;
            }
            resolve(true);
            // Hold the lock for the lifetime of this tab
            await new Promise(() => {});
          }
        );
      });

      if (!acquired) {
        this.lockConflict = true;
        throw new Error(
          'KyBook is already open in another browser tab. Please close the other tab and reload.'
        );
      }
    }

    this.worker = new Worker(new URL('./sqlite.worker.ts', import.meta.url), {
      type: 'module',
    });

    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const res = event.data;
      const entry = this.pending.get(res.id);
      if (!entry) return;
      this.pending.delete(res.id);

      if (res.ok) {
        if (res.storageMode) {
          this.storageMode = res.storageMode;
        }
        entry.resolve(res.data ?? res.storageMode);
      } else {
        entry.reject(new Error(res.error));
      }
    };

    this.worker.onerror = (err) => {
      console.error('[sqlite-worker error]', err);
    };

    const mode = (await this.send({ type: 'init' })) as StorageMode;
    this.storageMode = mode;
    return mode;
  }

  private send(payload: WorkerPayload, transfer?: Transferable[]): Promise<unknown> {
    if (!this.worker) {
      return Promise.reject(new Error('SQLite worker is not running'));
    }
    const id = this.nextId++;
    const message = { ...payload, id } as WorkerRequest;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      if (transfer && transfer.length > 0) {
        this.worker!.postMessage(message, transfer);
      } else {
        this.worker!.postMessage(message);
      }
    });
  }

  getStorageMode(): StorageMode {
    return this.storageMode;
  }

  private logQuery(
    kind: 'QUERY' | 'EXEC' | 'TX',
    sqlOrStatements: string | Array<{ sql: string; bind?: unknown[] }>,
    bind: unknown[] | undefined,
    startedAt: number,
    meta: string,
    error?: unknown
  ) {
    const duration = (performance.now() - startedAt).toFixed(1);
    const route = typeof window !== 'undefined' ? window.location.pathname : '/';
    if (typeof sqlOrStatements === 'string') {
      const cleanSql = sqlOrStatements.replace(/\s+/g, ' ').trim();
      if (error) {
        console.error(
          `[SQL ERROR] [${route}] ${kind} (${duration}ms) ${cleanSql}`,
          bind ?? [],
          error
        );
      } else {
        console.log(
          `[SQL] [${route}] ${kind} (${duration}ms, ${meta}) ${cleanSql}`,
          bind ?? []
        );
      }
    } else {
      const summarySql = sqlOrStatements
        .map((s) => s.sql.replace(/\s+/g, ' ').trim())
        .join(' ; ');
      if (error) {
        console.error(
          `[SQL ERROR] [${route}] ${kind} (${duration}ms) ${summarySql}`,
          sqlOrStatements,
          error
        );
      } else {
        console.log(
          `[SQL] [${route}] ${kind} (${duration}ms, ${meta}) ${summarySql}`,
          sqlOrStatements
        );
      }
    }
  }

  async query<T = Record<string, unknown>>(sql: string, bind?: unknown[]): Promise<T[]> {
    await this.init();
    const startedAt = performance.now();
    try {
      const rows = (await this.send({ type: 'query', sql, bind })) as T[];
      this.logQuery('QUERY', sql, bind, startedAt, `${rows.length} rows`);
      return rows;
    } catch (err) {
      this.logQuery('QUERY', sql, bind, startedAt, 'failed', err);
      throw err;
    }
  }

  async execute(
    sql: string,
    bind?: unknown[]
  ): Promise<{ lastInsertRowId: number; changes: number }> {
    await this.init();
    const startedAt = performance.now();
    try {
      const res = (await this.send({ type: 'execute', sql, bind })) as {
        lastInsertRowId: number;
        changes: number;
      };
      this.logQuery('EXEC', sql, bind, startedAt, `${res.changes} changes`);
      return res;
    } catch (err) {
      this.logQuery('EXEC', sql, bind, startedAt, 'failed', err);
      throw err;
    }
  }

  async transaction(
    statements: Array<{ sql: string; bind?: unknown[] }>
  ): Promise<Array<{ lastInsertRowId: number; changes: number }>> {
    await this.init();
    const startedAt = performance.now();
    try {
      const res = (await this.send({ type: 'transaction', statements })) as Array<{
        lastInsertRowId: number;
        changes: number;
      }>;
      this.logQuery('TX', statements, undefined, startedAt, `${statements.length} stmts`);
      return res;
    } catch (err) {
      this.logQuery('TX', statements, undefined, startedAt, 'failed', err);
      throw err;
    }
  }

  async exportDb(): Promise<Uint8Array> {
    await this.init();
    return (await this.send({ type: 'exportDb' })) as Uint8Array;
  }

  async importDb(bytes: Uint8Array): Promise<void> {
    await this.init();
    const copy = new Uint8Array(bytes);
    await this.send({ type: 'importDb', bytes: copy }, [copy.buffer]);
  }

  async eraseAllData(): Promise<void> {
    if (this.worker) {
      try {
        await this.send({ type: 'eraseAll' });
      } catch {
        // Proceed to terminate and wipe OPFS directory directly
      }
      this.worker.terminate();
      this.worker = null;
    }
    this.initPromise = null;

    try {
      if (typeof navigator !== 'undefined' && navigator.storage?.getDirectory) {
        const root = await navigator.storage.getDirectory();
        const iter = (root as unknown as { keys: () => AsyncIterableIterator<string> }).keys();
        const names: string[] = [];
        for await (const name of iter) {
          names.push(name);
        }
        for (const name of names) {
          await root.removeEntry(name, { recursive: true });
        }
      }
    } catch {
      // Ignore if OPFS is unavailable
    }
  }
}

export const dbClient = new SqliteClient();
