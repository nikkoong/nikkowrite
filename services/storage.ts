import { get, set, update } from 'idb-keyval';
import { SavedScript } from '../types';
import { mergeScripts } from './library';

const SCRIPTS_KEY = 'nikkowrite_scripts_idb';
const CURRENT_KEY = 'nikkowrite_current_script_idb';
const PURGED_KEY = 'nikkowrite_purged_idb';
const LEGACY_SCRIPTS_KEY = 'nikkowrite_scripts';
const LEGACY_CURRENT_KEY = 'nikkowrite_current_script';
const LEGACY_NOTES_KEY = 'nikkowrite_character_descriptions';

export interface StoredLibrary {
  scripts: SavedScript[];
  currentId: string | null;
  purged: string[];
}

function readLocal<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Character notes used to live in localStorage as "<script id>:<NAME>". */
function adoptOldNotes(scripts: SavedScript[]): SavedScript[] {
  const old = readLocal<Record<string, string>>(LEGACY_NOTES_KEY);
  if (!old || typeof old !== 'object') return scripts;
  return scripts.map((s) => {
    if (s.characterNotes) return s;
    const mine = Object.entries(old).filter(([k, v]) => k.startsWith(`${s.id}:`) && v);
    if (mine.length === 0) return s;
    return {
      ...s,
      characterNotes: Object.fromEntries(
        mine.map(([k, v]) => [k.slice(s.id.length + 1), v])
      ),
    };
  });
}

/**
 * Load everything. Rejects if the database cannot be read, so the caller never
 * mistakes "could not open" for "empty" and saves over real work.
 */
export async function loadLibrary(): Promise<StoredLibrary> {
  const [scripts, currentId, purged] = await Promise.all([
    get<SavedScript[]>(SCRIPTS_KEY),
    get<string>(CURRENT_KEY),
    get<string[]>(PURGED_KEY),
  ]);
  if (Array.isArray(scripts)) {
    return {
      scripts: adoptOldNotes(scripts),
      currentId: currentId ?? null,
      purged: purged ?? [],
    };
  }

  // First run after the move from localStorage
  const legacy = readLocal<SavedScript[]>(LEGACY_SCRIPTS_KEY);
  let legacyCurrent: string | null = null;
  try {
    legacyCurrent = localStorage.getItem(LEGACY_CURRENT_KEY);
  } catch {
    // storage blocked
  }
  return {
    scripts: Array.isArray(legacy) ? adoptOldNotes(legacy) : [],
    currentId: legacyCurrent,
    purged: [],
  };
}

const channel =
  typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('nikkowrite');

/**
 * Save by merging into what is stored, in one transaction, so two open tabs
 * cannot overwrite each other's scripts.
 */
export async function saveLibrary(
  scripts: SavedScript[],
  purged: string[]
): Promise<void> {
  await update<string[]>(PURGED_KEY, (old) =>
    [...new Set([...(old ?? []), ...purged])].slice(-500)
  );
  await update<SavedScript[]>(SCRIPTS_KEY, (old) =>
    mergeScripts(scripts, Array.isArray(old) ? old : [], purged)
  );
  channel?.postMessage('saved');
  try {
    localStorage.removeItem(LEGACY_SCRIPTS_KEY);
    localStorage.removeItem(LEGACY_CURRENT_KEY);
  } catch {
    // ignore
  }
}

export async function saveCurrentId(id: string): Promise<void> {
  await set(CURRENT_KEY, id);
}

/** Call back when another tab has saved. Returns an unsubscribe function. */
export function onOtherTabSaved(callback: () => void): () => void {
  if (!channel) return () => {};
  channel.addEventListener('message', callback);
  return () => channel.removeEventListener('message', callback);
}

/** Ask the browser not to clear this site's data when space runs low. */
export async function requestPersistence(): Promise<void> {
  try {
    if (!(await navigator.storage?.persisted?.())) await navigator.storage?.persist?.();
  } catch {
    // not supported
  }
}
