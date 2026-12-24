import { BlockType } from '../types';

/**
 * Single source of truth for screenplay formatting rules.
 * Shared by the live editor (auto-detection), the Fountain parser and tests,
 * so detection behaves identically while typing and while importing.
 */

// Common screenplay transitions
export const TRANSITIONS: string[] = [
  'CUT TO:',
  'FADE TO:',
  'FADE IN:',
  'FADE OUT.',
  'FADE OUT:',
  'DISSOLVE TO:',
  'SMASH CUT TO:',
  'MATCH CUT TO:',
  'JUMP CUT TO:',
  'WIPE TO:',
  'IRIS IN:',
  'IRIS OUT:',
  'FADE TO BLACK.',
  'FADE TO BLACK:',
  'FADE TO WHITE.',
  'FADE TO WHITE:',
  'CUT TO BLACK.',
  'CUT TO BLACK:',
  'TIME CUT:',
  'FLASH CUT TO:',
  'QUICK CUT TO:',
  'INTERCUT:',
  'INTERCUT WITH:',
  'BACK TO:',
  'CONTINUOUS:',
  'MOMENTS LATER:',
  'LATER:',
  'THE END',
  'THE END.',
  'END CREDITS',
  'TITLE CARD:',
  'SUPER:',
  'TITLE:',
  'CHYRON:',
  'TEXT:',
];

// Common shot types / secondary headings that should be detected as SHOT
export const SHOTS: string[] = [
  'ANGLE ON',
  'CLOSE ON',
  'CLOSE UP',
  'CLOSEUP',
  'CU ',
  'ECU ',
  'EXTREME CLOSE UP',
  'WIDE SHOT',
  'WIDE ON',
  'MEDIUM SHOT',
  'MED SHOT',
  'POV',
  'INSERT',
  'FLASHBACK',
  'FLASH BACK',
  'END FLASHBACK',
  'FLASHFORWARD',
  'FLASH FORWARD',
  'END FLASHFORWARD',
  'DREAM SEQUENCE',
  'END DREAM SEQUENCE',
  'FANTASY',
  'END FANTASY',
  'MONTAGE',
  'END MONTAGE',
  'SERIES OF SHOTS',
  'END SERIES OF SHOTS',
  'BACK TO SCENE',
  'BACK TO PRESENT',
  'RESUME',
  'LATER',
  'MOMENTS LATER',
  'CONTINUOUS',
  'SAME TIME',
  'SPLIT SCREEN',
  'END SPLIT SCREEN',
  'FREEZE FRAME',
  'SLOW MOTION',
  'END SLOW MOTION',
  'TIME LAPSE',
  'STOCK SHOT',
  'ARCHIVAL FOOTAGE',
];

export const SCENE_HEADING_PATTERN =
  /^(INT\.\/EXT\.|EXT\.\/INT\.|INT\/EXT[.\s]|INT\.|EXT\.|I\/E[.\s]|E\/I[.\s]|INT\s|EXT\s|EST[.\s])/i;

const NAME_TITLES = /\b(DR|MR|MRS|MS|ST|SGT|LT|CAPT|PROF|REV|GEN|COL|DET|JR|SR|NO)\./g;

// All-caps cue in any script with capitals (ZOË, MAN #2, MOM & DAD), then any
// number of extensions such as (V.O.) or (CONT'D).
export const CHARACTER_PATTERN =
  /^(?=.*\p{Lu})[\p{Lu}\d][\p{Lu}\p{M}\d\s.'’\-#&/]*(\s*\([^()]*\))*$/u;

/**
 * Does this line look like a character cue?
 * Rejects scene headings, over-long lines and shouted sentences ("BANG.").
 */
export function looksLikeCharacter(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length < 2 || trimmed.length > 40) return false;
  if (SCENE_HEADING_PATTERN.test(trimmed)) return false;
  if (!CHARACTER_PATTERN.test(trimmed)) return false;
  const name = trimmed.replace(/\([^()]*\)/g, '').trim();
  // Full stops are fine inside initials and titles (J.R., DR. SMITH), but not
  // as the end of a sentence.
  const bare = name.replace(NAME_TITLES, '$1').replace(/\b(\p{Lu}\.)+/gu, 'X');
  return !bare.includes('.');
}

export const PARENTHETICAL_PATTERN = /^\(.*\)$/;

/** Is this whole line a transition, written the way a transition is written? */
export function looksLikeTransition(line: string): boolean {
  const trimmed = line.trim();
  const upper = trimmed.toUpperCase();
  // "Cut to:" in any case, as long as it is the whole line
  if (TRANSITIONS.includes(upper)) return true;
  // Everything looser has to be in capitals: "He turns to:" is a sentence.
  if (upper !== trimmed || !/\p{Lu}/u.test(trimmed)) return false;
  return (
    /TO:$/.test(trimmed) ||
    /^FADE (IN|OUT|TO [A-Z]+)[.:]?$/.test(trimmed) ||
    TRANSITIONS.some((t) => trimmed === t.replace(/[:.]/g, ''))
  );
}

/** FADE IN: opens a script, and sits on the left where other transitions do not. */
export const isOpening = (block: { type: BlockType; content: string }) =>
  block.type === BlockType.TRANSITION && /^fade in\b/i.test(block.content.trim());

/** Shot or secondary heading: a known keyword in capitals at the start. */
export function looksLikeShot(line: string): boolean {
  const trimmed = line.trim();
  return SHOTS.some(
    (s) => trimmed.startsWith(s) && !/^[\p{L}\d]/u.test(trimmed.slice(s.length))
  );
}

/**
 * Work out the element type of a line from its text.
 * Returns null when nothing matches, i.e. it is action.
 */
export function detectBlockType(content: string): BlockType | null {
  const trimmed = content.trim();
  if (!trimmed) return null;
  if (SCENE_HEADING_PATTERN.test(trimmed)) return BlockType.SCENE_HEADING;
  if (PARENTHETICAL_PATTERN.test(trimmed)) return BlockType.PARENTHETICAL;
  if (looksLikeTransition(trimmed)) return BlockType.TRANSITION;
  if (looksLikeShot(trimmed)) return BlockType.SHOT;
  if (looksLikeCharacter(trimmed)) return BlockType.CHARACTER;
  return null;
}

/**
 * Same, but taking into account what the line already is. A shouted "NO" in
 * dialogue is still dialogue, and a name typed on a character line is still a
 * name even when it reads like a shot.
 */
export function detectInContext(type: BlockType, content: string): BlockType {
  const found = detectBlockType(content);
  if (!found) return type;
  switch (type) {
    case BlockType.ACTION:
      return found;
    case BlockType.DIALOGUE:
      if (found === BlockType.PARENTHETICAL) return found;
      if (found === BlockType.SCENE_HEADING && /^\S*\./.test(content.trim()))
        return found;
      if (found === BlockType.TRANSITION && /:$/.test(content.trim())) return found;
      return type;
    case BlockType.CHARACTER:
      return found === BlockType.SHOT &&
        looksLikeCharacter(content) &&
        !/^(MONTAGE|INSERT|FLASHBACK|END )/i.test(content.trim())
        ? type
        : found;
    default:
      return found === BlockType.CHARACTER || found === BlockType.SHOT ? type : found;
  }
}

/** "MAYA (V.O.) (CONT'D)" and "maya" are the same person. */
export function characterName(cue: string): string {
  return cue
    .replace(/\([^()]*\)?/g, '')
    .replace(/\^\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

/** Block types whose text should always render uppercase. */
export function isUppercaseType(type: BlockType): boolean {
  return (
    type === BlockType.SCENE_HEADING ||
    type === BlockType.CHARACTER ||
    type === BlockType.TRANSITION ||
    type === BlockType.SHOT
  );
}

/**
 * The rest of the first candidate that continues what has been typed, or null.
 * Stops short of offering "CHEN" after "MAYA", since "MAYA" is already whole.
 */
export function computeGhostCompletion(
  content: string,
  candidates: string[]
): string | null {
  if (!content.trim()) return null;
  const upper = content.toUpperCase();
  const match = candidates.find(
    (c) => c.startsWith(upper) && c.length > upper.length && c[upper.length] !== ' '
  );
  return match ? match.slice(upper.length) : null;
}

/** Human-readable names for each element type. */
export const BLOCK_TYPE_LABELS: Record<BlockType, string> = {
  [BlockType.SCENE_HEADING]: 'Scene Heading',
  [BlockType.ACTION]: 'Action',
  [BlockType.CHARACTER]: 'Character',
  [BlockType.DIALOGUE]: 'Dialogue',
  [BlockType.PARENTHETICAL]: 'Parenthetical',
  [BlockType.TRANSITION]: 'Transition',
  [BlockType.SHOT]: 'Shot',
};
