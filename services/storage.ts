import { get, set } from 'idb-keyval';
import { SavedScript } from '../types';

const SCRIPTS_KEY = 'nikkowrite_scripts_idb';
const CURRENT_KEY = 'nikkowrite_current_script_idb';
const LEGACY_SCRIPTS_KEY = 'nikkowrite_scripts';
const LEGACY_CURRENT_KEY = 'nikkowrite_current_script';

let legacyCleared = false;

export interface Library {
  scripts: SavedScript[];
  currentId: string | null;
}

/**
 * Load the script library from IndexedDB.
 * Falls back to (and migrates from) the legacy localStorage keys on first run.
 */
export async function loadLibrary(): Promise<Library> {
  try {
    const [scripts, currentId] = await Promise.all([
      get<SavedScript[]>(SCRIPTS_KEY),
      get<string>(CURRENT_KEY),
    ]);
    if (Array.isArray(scripts)) {
      return { scripts, currentId: currentId ?? null };
    }
  } catch (e) {
    console.error('Failed to load scripts from IndexedDB:', e);
  }

  // First run after upgrade (or IDB failure): migrate legacy localStorage data
  try {
    const legacy = localStorage.getItem(LEGACY_SCRIPTS_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy);
      if (Array.isArray(parsed)) {
        return {
          scripts: parsed,
          currentId: localStorage.getItem(LEGACY_CURRENT_KEY),
        };
      }
    }
  } catch (e) {
    console.error('Failed to migrate legacy scripts:', e);
  }

  return { scripts: [], currentId: null };
}

/**
 * Persist the full library to IndexedDB. Once a successful write has happened,
 * the legacy localStorage copies are removed so there is a single source of truth.
 */
export async function saveLibrary(scripts: SavedScript[], currentId: string | null): Promise<void> {
  await Promise.all([set(SCRIPTS_KEY, scripts), set(CURRENT_KEY, currentId)]);
  if (!legacyCleared) {
    try {
      localStorage.removeItem(LEGACY_SCRIPTS_KEY);
      localStorage.removeItem(LEGACY_CURRENT_KEY);
    } catch {
      // ignore
    }
    legacyCleared = true;
  }
}
