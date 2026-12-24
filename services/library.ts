import { v4 as uuidv4 } from 'uuid';
import { BlockType, SavedScript, ScriptBlock, ScriptInfo } from '../types';

/**
 * All of the app's document state, and every way it can change. One reducer
 * owns the scripts, the open script and the undo history, so an edit can never
 * land on the wrong script.
 */

export const DEFAULT_TITLE = 'Untitled Screenplay';
export const TRASH_DAYS = 30;
const MAX_HISTORY = 200;
const TYPE_COALESCE_MS = 700;

interface HistoryEntry {
  blocks: ScriptBlock[];
  focusId: string | null;
}

interface History {
  stack: HistoryEntry[];
  index: number;
  /** Line and time of the last typing commit, for joining keystrokes. */
  typing: { id: string; at: number } | null;
}

export interface LibraryState {
  scripts: SavedScript[];
  currentId: string;
  histories: Record<string, History>;
  /** Ids deleted for good, so another tab cannot bring them back. */
  purged: string[];
  /** Goes up with every change made here; saving follows it. */
  revision: number;
}

export type LibraryAction =
  | { type: 'open'; id: string }
  | { type: 'add'; script: SavedScript }
  | {
      type: 'edit';
      blocks: ScriptBlock[];
      focusId: string | null;
      now: number;
      typingIn?: string;
    }
  | { type: 'undo'; now: number }
  | { type: 'redo'; now: number }
  | { type: 'info'; info: ScriptInfo; now: number }
  | { type: 'note'; name: string; text: string; now: number }
  | { type: 'trash'; id: string; now: number; blank: SavedScript }
  | { type: 'untrash'; id: string; now: number }
  | { type: 'purge'; ids: string[] }
  | { type: 'restore'; scripts: SavedScript[] }
  | { type: 'sync'; scripts: SavedScript[]; purged: string[]; blank: SavedScript };

export const blankBlocks = (): ScriptBlock[] => [
  { id: uuidv4(), type: BlockType.ACTION, content: '' },
];

export function createScript(
  info: Partial<ScriptInfo> = {},
  blocks: ScriptBlock[] = blankBlocks()
): SavedScript {
  return {
    id: uuidv4(),
    info: { title: DEFAULT_TITLE, author: '', draftDate: '', ...info },
    blocks: blocks.length > 0 ? blocks : blankBlocks(),
    lastModified: Date.now(),
  };
}

/** "Title", then "Title 2", "Title 3"... ignoring case and deleted scripts. */
export function uniqueTitle(
  wanted: string,
  scripts: SavedScript[],
  exceptId?: string
): string {
  const taken = new Set(
    scripts
      .filter((s) => s.id !== exceptId && !s.deletedAt)
      .map((s) => s.info.title.toLowerCase())
  );
  if (!taken.has(wanted.toLowerCase())) return wanted;
  let n = 2;
  while (taken.has(`${wanted} ${n}`.toLowerCase())) n++;
  return `${wanted} ${n}`;
}

const newest = (scripts: SavedScript[]) =>
  scripts.filter((s) => !s.deletedAt).sort((a, b) => b.lastModified - a.lastModified)[0];

const freshHistory = (blocks: ScriptBlock[]): History => ({
  stack: [{ blocks, focusId: null }],
  index: 0,
  typing: null,
});

const withHistory = (state: LibraryState, id: string): LibraryState => {
  if (state.histories[id]) return state;
  const script = state.scripts.find((s) => s.id === id);
  if (!script) return state;
  return {
    ...state,
    histories: { ...state.histories, [id]: freshHistory(script.blocks) },
  };
};

/** Make sure some live script is open, creating a blank one if none is left. */
function settle(state: LibraryState, blank: SavedScript): LibraryState {
  const open = state.scripts.find((s) => s.id === state.currentId);
  if (open && !open.deletedAt) return withHistory(state, open.id);
  const next = newest(state.scripts);
  if (next) return withHistory({ ...state, currentId: next.id }, next.id);
  return withHistory(
    {
      ...state,
      scripts: [...state.scripts, blank],
      currentId: blank.id,
      revision: state.revision + 1,
    },
    blank.id
  );
}

export function initLibrary(
  scripts: SavedScript[],
  currentId: string | null,
  purged: string[],
  now: number,
  blank: SavedScript
): LibraryState {
  const cutoff = now - TRASH_DAYS * 24 * 60 * 60 * 1000;
  const expired = scripts
    .filter((s) => s.deletedAt && s.deletedAt < cutoff)
    .map((s) => s.id);
  const usable = scripts
    .filter((s) => !expired.includes(s.id))
    .map((s) => (s.blocks?.length ? s : { ...s, blocks: blankBlocks() }));
  return settle(
    {
      scripts: usable,
      currentId: currentId ?? '',
      histories: {},
      purged: [...purged, ...expired],
      revision: expired.length ? 1 : 0,
    },
    blank
  );
}

const patch = (
  state: LibraryState,
  id: string,
  update: (s: SavedScript) => SavedScript
): LibraryState => ({
  ...state,
  scripts: state.scripts.map((s) => (s.id === id ? update(s) : s)),
  revision: state.revision + 1,
});

function step(state: LibraryState, delta: 1 | -1, now: number): LibraryState {
  const h = state.histories[state.currentId];
  const entry = h?.stack[h.index + delta];
  if (!entry) return state;
  return {
    ...patch(state, state.currentId, (s) => ({
      ...s,
      blocks: entry.blocks,
      lastModified: now,
    })),
    histories: {
      ...state.histories,
      [state.currentId]: { ...h, index: h.index + delta, typing: null },
    },
  };
}

export function libraryReducer(state: LibraryState, action: LibraryAction): LibraryState {
  switch (action.type) {
    case 'open': {
      if (!state.scripts.some((s) => s.id === action.id && !s.deletedAt)) return state;
      return withHistory({ ...state, currentId: action.id }, action.id);
    }

    case 'add': {
      const title = uniqueTitle(action.script.info.title, state.scripts);
      const script = { ...action.script, info: { ...action.script.info, title } };
      return withHistory(
        {
          ...state,
          scripts: [...state.scripts, script],
          currentId: script.id,
          revision: state.revision + 1,
        },
        script.id
      );
    }

    case 'edit': {
      const h = state.histories[state.currentId];
      const typing = action.typingIn ? { id: action.typingIn, at: action.now } : null;
      const joins =
        !!typing &&
        h.index > 0 &&
        h.typing?.id === typing.id &&
        action.now - h.typing.at < TYPE_COALESCE_MS;
      const entry = { blocks: action.blocks, focusId: action.focusId };
      const stack = [...h.stack.slice(0, joins ? h.index : h.index + 1), entry].slice(
        -MAX_HISTORY
      );
      return {
        ...patch(state, state.currentId, (s) => ({
          ...s,
          blocks: action.blocks,
          lastModified: action.now,
        })),
        histories: {
          ...state.histories,
          [state.currentId]: { stack, index: stack.length - 1, typing },
        },
      };
    }

    case 'undo':
      return step(state, -1, action.now);
    case 'redo':
      return step(state, 1, action.now);

    case 'info': {
      const title = uniqueTitle(
        action.info.title.trim() || DEFAULT_TITLE,
        state.scripts,
        state.currentId
      );
      return patch(state, state.currentId, (s) => ({
        ...s,
        info: { ...action.info, title },
        lastModified: action.now,
      }));
    }

    case 'note':
      return patch(state, state.currentId, (s) => ({
        ...s,
        characterNotes: { ...s.characterNotes, [action.name]: action.text },
        lastModified: action.now,
      }));

    case 'trash':
      return settle(
        patch(state, action.id, (s) => ({
          ...s,
          deletedAt: action.now,
          lastModified: action.now,
        })),
        action.blank
      );

    case 'untrash':
      return patch(state, action.id, (s) => {
        const { deletedAt: _gone, ...rest } = s;
        return {
          ...rest,
          info: {
            ...rest.info,
            title: uniqueTitle(rest.info.title, state.scripts, s.id),
          },
          lastModified: action.now,
        };
      });

    case 'purge': {
      const gone = new Set(action.ids);
      return {
        ...state,
        scripts: state.scripts.filter((s) => !gone.has(s.id)),
        purged: [...state.purged, ...action.ids],
        revision: state.revision + 1,
      };
    }

    case 'restore':
      return {
        ...state,
        scripts: mergeBackup(state, action.scripts),
        revision: state.revision + 1,
      };

    case 'sync': {
      // Another tab saved. Take whatever is newer; keep the rest.
      const scripts = mergeScripts(state.scripts, action.scripts, action.purged);
      const histories = { ...state.histories };
      let changed = scripts.length !== state.scripts.length;
      for (const s of scripts) {
        const ours = state.scripts.find((o) => o.id === s.id);
        if (ours === s) continue;
        changed = true;
        if (ours && ours.blocks !== s.blocks) delete histories[s.id];
      }
      if (!changed) return state;
      return settle(
        {
          ...state,
          scripts,
          histories,
          purged: [...new Set([...state.purged, ...action.purged])],
        },
        action.blank
      );
    }
  }
}

/** Union by id. The most recently edited copy wins; ties keep `mine`. */
export function mergeScripts(
  mine: SavedScript[],
  theirs: SavedScript[],
  purged: string[]
): SavedScript[] {
  const gone = new Set(purged);
  const out = new Map(mine.map((s) => [s.id, s]));
  for (const s of theirs) {
    const own = out.get(s.id);
    if (!own || s.lastModified > own.lastModified) out.set(s.id, s);
  }
  return [...out.values()].filter((s) => !gone.has(s.id));
}

const sameText = (a: SavedScript, b: SavedScript) =>
  a.blocks.length === b.blocks.length &&
  a.blocks.every(
    (x, i) => x.type === b.blocks[i].type && x.content === b.blocks[i].content
  );

/**
 * Bring a backup in without losing anything already here: a script that
 * differs from the copy in the app arrives as a separate script.
 */
function mergeBackup(state: LibraryState, incoming: SavedScript[]): SavedScript[] {
  const scripts = [...state.scripts];
  for (const s of incoming) {
    const own = scripts.find((o) => o.id === s.id);
    if (own && !own.deletedAt && sameText(own, s)) continue;
    const { deletedAt: _gone, ...live } = s;
    const wanted = own ? `${s.info.title} (backup)` : s.info.title;
    scripts.push({
      ...live,
      // An id that was used before, even by a deleted script, gets a new one
      id: own || state.purged.includes(s.id) ? uuidv4() : s.id,
      info: { ...s.info, title: uniqueTitle(wanted || DEFAULT_TITLE, scripts) },
    });
  }
  return scripts;
}

export const canUndo = (s: LibraryState) => (s.histories[s.currentId]?.index ?? 0) > 0;
export const canRedo = (s: LibraryState) => {
  const h = s.histories[s.currentId];
  return !!h && h.index < h.stack.length - 1;
};
