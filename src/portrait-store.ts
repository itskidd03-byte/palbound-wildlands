// ---------------------------------------------------------------------------
// Portrait store: keeps rendered Paldex portraits out of the main save.
// Records live in IndexedDB (with an in-memory cache) so a full collection
// cannot fill the localStorage save limit. Portraits are deterministic and
// can be rendered again from the 3D model when the store is not available.
// ---------------------------------------------------------------------------
export interface PortraitRecord { rev: string; data: string; }

const DB_NAME = 'palbound_wildlands_portraits';
const DB_VERSION = 1;
const STORE = 'portraits';

const memory = new Map<string, PortraitRecord>();
let db: IDBDatabase | null = null;
let ready: Promise<void> | null = null;
let writeChain: Promise<void> = Promise.resolve();

function openDatabase(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') { resolve(null); return; }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
}

function loadAll(d: IDBDatabase): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = d.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).openCursor();
      req.onsuccess = () => {
        const cur = req.result;
        if (!cur) { resolve(); return; }
        const val = cur.value as Partial<PortraitRecord> | undefined;
        const id = String(cur.key);
        if (val && typeof val.data === 'string' && val.data.startsWith('data:image/') && typeof val.rev === 'string' && !memory.has(id)) {
          memory.set(id, { rev: val.rev, data: val.data });
        }
        cur.continue();
      };
      req.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch { resolve(); }
  });
}

/** Loads stored portraits into memory. Safe to call more than once. */
export function initPortraitStore(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    const d = await openDatabase();
    db = d;
    if (d) await loadAll(d);
  })().catch(() => { db = null; });
  return ready;
}

/** Returns the stored portrait for a species when its appearance revision matches. */
export function getPortrait(speciesId: string, rev?: string): string | null {
  const rec = memory.get(speciesId);
  if (!rec) return null;
  if (rev && rec.rev !== rev) return null;
  return rec.data;
}

/** Stores a portrait thumbnail and writes it to IndexedDB after the store loads. */
export function putPortrait(speciesId: string, rev: string, data: string): void {
  if (!speciesId || !rev || !data || !data.startsWith('data:image/')) return;
  const prev = memory.get(speciesId);
  if (prev && prev.rev === rev && prev.data === data) return;
  memory.set(speciesId, { rev, data });
  writeChain = writeChain.then(async () => {
    await initPortraitStore();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db!.transaction(STORE, 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
        tx.objectStore(STORE).put({ rev, data }, speciesId);
      } catch { resolve(); }
    });
  }).catch(() => { /* keep the in-memory copy when storage is blocked */ });
}
