import { v4 as uuidv4 } from 'uuid';
import { BlockType, ScriptBlock } from '../types';
import {
  CHARACTER_PATTERN,
  SCENE_HEADING_PATTERN,
  looksLikeCharacter,
} from './screenplayRules';

/**
 * Parse a Fountain format screenplay into ScriptBlocks
 * Reference: https://fountain.io/syntax
 */
export function parseFountain(fountainText: string): ScriptBlock[] {
  const blocks: ScriptBlock[] = [];
  const lines = fountainText.split('\n');

  let i = 0;
  let lastBlockType: BlockType | null = null;

  const addBlock = (type: BlockType, content: string) => {
    if (content.trim()) {
      blocks.push({ id: uuidv4(), type, content: content.trim() });
      lastBlockType = type;
    }
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip empty lines (they act as separators)
    if (!trimmed) {
      i++;
      lastBlockType = null;
      continue;
    }


    // Title page metadata (Key: Value) - skip it
    if (
      i < 20 &&
      /^(Title|Credit|Author|Source|Draft date|Contact|Copyright|Notes|Revision):/i.test(trimmed)
    ) {
      i++;
      continue;
    }

    // Boneyard (/* ... */) - skip commented sections
    if (trimmed.startsWith('/*')) {
      while (i < lines.length && !lines[i].includes('*/')) {
        i++;
      }
      i++;
      continue;
    }

    // Notes ([[ ... ]]) - skip
    if (trimmed.startsWith('[[') && trimmed.endsWith(']]')) {
      i++;
      continue;
    }

    // Synopsis (= ...) - skip
    if (trimmed.startsWith('=') && !trimmed.startsWith('==')) {
      i++;
      continue;
    }

    // Section headers (# ... ## ... ###) - organizational only, skip
    if (/^#{1,3}\s/.test(trimmed)) {
      i++;
      continue;
    }

    // Forced scene heading (.SCENE)
    if (trimmed.startsWith('.') && !trimmed.startsWith('..')) {
      addBlock(BlockType.SCENE_HEADING, trimmed.slice(1).trim());
      i++;
      continue;
    }

    // Scene heading (INT. / EXT. / etc.)
    if (SCENE_HEADING_PATTERN.test(trimmed)) {
      addBlock(BlockType.SCENE_HEADING, trimmed);
      i++;
      continue;
    }

    // Forced transition (> TEXT)
    if (trimmed.startsWith('>') && !trimmed.endsWith('<')) {
      addBlock(BlockType.TRANSITION, trimmed.slice(1).trim());
      i++;
      continue;
    }

    // Transition (ends with TO: or common transitions)
    if (
      /^[A-Z\s]+TO:$/.test(trimmed) ||
      /^FADE (IN|OUT)[.:]?$/i.test(trimmed) ||
      /^(CUT TO BLACK|FADE TO BLACK|THE END)[.:]?$/i.test(trimmed)
    ) {
      addBlock(BlockType.TRANSITION, trimmed);
      i++;
      continue;
    }

    // Centered text (> TEXT <) - treat as action
    if (trimmed.startsWith('>') && trimmed.endsWith('<')) {
      addBlock(BlockType.ACTION, trimmed.slice(1, -1).trim());
      i++;
      continue;
    }

    // Forced character (@CHARACTER)
    if (trimmed.startsWith('@')) {
      addBlock(BlockType.CHARACTER, trimmed.slice(1).trim().toUpperCase());
      i++;
      continue;
    }

    // Parenthetical
    if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
      addBlock(BlockType.PARENTHETICAL, trimmed);
      i++;
      continue;
    }

    // Character name detection: all-caps cue whose next non-empty line is
    // dialogue/parenthetical rather than another scene heading or cue.
    if (looksLikeCharacter(trimmed)) {
      // Find next non-empty line
      let nextLineIdx = i + 1;
      while (nextLineIdx < lines.length && !lines[nextLineIdx].trim()) {
        nextLineIdx++;
      }
      const nextLine = nextLineIdx < lines.length ? lines[nextLineIdx].trim() : '';

      // It's a character cue if followed by a parenthetical or dialogue.
      // Explicit parens make the precedence obvious:
      //   NOT a scene heading AND NOT another character cue, OR a parenthetical follows.
      const followedByParenthetical = /^\(/.test(nextLine);
      const followedByScene = SCENE_HEADING_PATTERN.test(nextLine);
      const followedByCharacter =
        looksLikeCharacter(nextLine) ||
        (CHARACTER_PATTERN.test(nextLine) && !/[a-z]/.test(nextLine));

      if (followedByParenthetical || (!followedByScene && !followedByCharacter)) {
        addBlock(BlockType.CHARACTER, trimmed);
        i++;
        continue;
      }

      // Ambiguous (next line is another cue/heading): still treat as character,
      // matching the lenient behavior of most Fountain readers.
      addBlock(BlockType.CHARACTER, trimmed);
      i++;
      continue;
    }

    // Dialogue: text following a character or parenthetical
    if (lastBlockType === BlockType.CHARACTER || lastBlockType === BlockType.PARENTHETICAL) {
      // Collect multi-line dialogue
      let dialogueContent = trimmed;
      i++;

      // Continue collecting until an empty line or a new element starts
      while (i < lines.length) {
        const nextTrimmed = lines[i].trim();

        // Empty line ends dialogue
        if (!nextTrimmed) break;

        // Parenthetical breaks dialogue
        if (nextTrimmed.startsWith('(') && nextTrimmed.endsWith(')')) break;

        // Scene heading breaks dialogue
        if (SCENE_HEADING_PATTERN.test(nextTrimmed)) break;

        // Character cue breaks dialogue
        if (looksLikeCharacter(nextTrimmed)) break;

        // Otherwise, add to dialogue
        dialogueContent += ' ' + nextTrimmed;
        i++;
      }

      addBlock(BlockType.DIALOGUE, dialogueContent);
      continue;
    }

    // Forced action (!ACTION)
    if (trimmed.startsWith('!')) {
      addBlock(BlockType.ACTION, trimmed.slice(1).trim());
      i++;
      continue;
    }

    // Default: Action
    addBlock(BlockType.ACTION, trimmed);
    i++;
  }

  return blocks;
}

/** Extract a title-page value like "Title: ..." from the first ~20 lines. */
function extractTitlePageValue(fountainText: string, key: string): string | null {
  const lines = fountainText.split('\n');
  const pattern = new RegExp(`^${key}:\\s*(.+)$`, 'i');

  for (let i = 0; i < Math.min(20, lines.length); i++) {
    const match = lines[i].trim().match(pattern);
    if (match) {
      return match[1].trim();
    }
  }

  return null;
}

export function extractTitleFromFountain(fountainText: string): string | null {
  return extractTitlePageValue(fountainText, 'Title');
}

export function extractAuthorFromFountain(fountainText: string): string | null {
  return extractTitlePageValue(fountainText, 'Author');
}

export function extractDraftDateFromFountain(fountainText: string): string | null {
  return extractTitlePageValue(fountainText, 'Draft date');
}
