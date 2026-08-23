import { BlockType } from '../types';

export type MinimalStorage = Pick<Storage, 'getItem' | 'setItem'>;

const KEY = 'nikkowrite_lessons_seen';

/** One-line format explanations shown once per element type, per browser. */
export const BLOCK_TYPE_LESSONS: Record<BlockType, string> = {
  [BlockType.SCENE_HEADING]:
    'Scene headings start a new location: INT. or EXT., the place, then time of day.',
  [BlockType.ACTION]:
    'Action lines describe what we see and hear, written in present tense.',
  [BlockType.CHARACTER]: 'A name in ALL CAPS introduces who is speaking.',
  [BlockType.DIALOGUE]: 'Dialogue is what the character says, out loud.',
  [BlockType.PARENTHETICAL]:
    'Parentheticals are short acting directions under a character cue.',
  [BlockType.TRANSITION]:
    'Transitions like CUT TO: move us between scenes or moments.',
  [BlockType.SHOT]: 'Shots are camera directions like ANGLE ON or CLOSE UP.',
};

function readSeen(storage: MinimalStorage): Set<string> {
  try {
    const raw = storage.getItem(KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return new Set(parsed.filter((x): x is string => typeof x === 'string'));
      }
    }
  } catch {
    // corrupted data: treat as empty and repair on next write
  }
  return new Set();
}

export function hasSeenLesson(storage: MinimalStorage, type: BlockType): boolean {
  return readSeen(storage).has(type);
}

export function markLessonSeen(storage: MinimalStorage, type: BlockType): void {
  const seen = readSeen(storage);
  seen.add(type);
  storage.setItem(KEY, JSON.stringify(Array.from(seen)));
}
