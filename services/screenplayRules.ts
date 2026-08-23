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
  'CU -',
  'ECU -',
  'EXTREME CLOSE UP',
  'WIDE SHOT',
  'WIDE ON',
  'MEDIUM SHOT',
  'MED SHOT',
  'POV',
  'POV -',
  'INSERT -',
  'INSERT:',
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
  'RESUME:',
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
  /^(INT\.|EXT\.|INT\.\/EXT\.|EXT\.\/INT\.|I\/E\.|E\/I\.|INT\s|EXT\s|EST\.)/i;

// All-caps character cue, with optional (V.O.) / (O.S.) / (O.C.) / (CONT'D) extension
export const CHARACTER_PATTERN =
  /^[A-Z][A-Z0-9\s.'-]+(\s*\((V\.O\.|O\.S\.|O\.C\.|CONT'D|CONT\.?|VO|OS|OC)\))?$/;

/**
 * Does this line look like a character cue?
 * Guards against scene headings ("INT. HOUSE" is all caps but contains ". ")
 * and over-long action lines shouted in caps.
 */
export function looksLikeCharacter(line: string): boolean {
  const trimmed = line.trim();
  return (
    trimmed.length >= 2 &&
    trimmed.length <= 40 &&
    !/[a-z]/.test(trimmed) &&
    !trimmed.includes('. ') &&
    CHARACTER_PATTERN.test(trimmed)
  );
}

export const PARENTHETICAL_PATTERN = /^\(.*\)$/;

/**
 * Auto-detect the block type of a line of text as the user types.
 * Returns null when nothing matches (i.e. it stays/becomes ACTION).
 */
export function detectBlockType(content: string): BlockType | null {
  const trimmed = content.trim();
  if (!trimmed) return null;
  const upper = trimmed.toUpperCase();

  // Scene heading: starts with INT., EXT., INT./EXT., I/E, or EST.
  if (SCENE_HEADING_PATTERN.test(trimmed)) {
    return BlockType.SCENE_HEADING;
  }

  // Parenthetical: wrapped in parentheses
  if (PARENTHETICAL_PATTERN.test(trimmed)) {
    return BlockType.PARENTHETICAL;
  }

  // Transition: common list match, or ends with "TO:", or FADE IN/OUT
  if (
    TRANSITIONS.some(t => upper === t || upper === t.replace(/[:.]/g, ''))
  ) {
    return BlockType.TRANSITION;
  }
  if (/TO:$/i.test(trimmed) || /^FADE (IN|OUT)/i.test(trimmed)) {
    return BlockType.TRANSITION;
  }

  // Shot: starts with a known shot/secondary-heading keyword
  if (SHOTS.some(s => upper.startsWith(s))) {
    return BlockType.SHOT;
  }

  // Character: all caps cue (with optional extension)
  if (looksLikeCharacter(trimmed)) {
    return BlockType.CHARACTER;
  }

  return null;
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
 * Best inline completion for the typed content, or null.
 * Candidates are tried in order; the first one that starts with the typed
 * text (and is longer than it, without just continuing at a word boundary)
 * wins. Returns only the missing suffix.
 */
export function computeGhostCompletion(
  content: string,
  candidates: string[]
): string | null {
  if (!content.trim()) return null;
  const upper = content.toUpperCase();
  const match = candidates.find(c => {
    const cUpper = c.toUpperCase();
    return (
      cUpper.startsWith(upper) &&
      cUpper.length > upper.length &&
      cUpper[upper.length] !== ' '
    );
  });
  return match ? match.toUpperCase().slice(upper.length) : null;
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
