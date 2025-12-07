import { v4 as uuidv4 } from 'uuid';
import { BlockType, ScriptBlock } from '../types';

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
    let line = lines[i];
    const trimmed = line.trim();
    
    // Skip empty lines (they act as separators)
    if (!trimmed) {
      i++;
      lastBlockType = null;
      continue;
    }

    // Title page metadata (Key: Value) - skip it
    if (i < 20 && /^(Title|Credit|Author|Source|Draft date|Contact|Copyright|Notes|Revision):/i.test(trimmed)) {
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

    // Section headers (# ... ## ... ###) - treat as action or skip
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
    if (/^(INT\.|EXT\.|INT\.\/EXT\.|EXT\.\/INT\.|I\/E\.|E\/I\.|INT\s|EXT\s|EST\.)/i.test(trimmed)) {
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
    if (/^[A-Z\s]+TO:$/.test(trimmed) || 
        /^FADE (IN|OUT)[.:]?$/i.test(trimmed) ||
        /^(CUT TO BLACK|FADE TO BLACK|THE END)[.:]?$/i.test(trimmed)) {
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

    // Character name detection:
    // - All caps
    // - May have (V.O.), (O.S.), (CONT'D), etc.
    // - Next non-empty line should be dialogue or parenthetical
    const characterPattern = /^[A-Z][A-Z0-9\s\.'\-]+(\s*\((V\.O\.|O\.S\.|O\.C\.|CONT'D|CONT\.?|VO|OS|OC)\))?$/;
    if (characterPattern.test(trimmed) && 
        trimmed.length >= 2 && 
        trimmed.length <= 40 &&
        !/[a-z]/.test(trimmed) &&
        !trimmed.includes('. ')) {
      
      // Check if next non-empty line could be dialogue
      let nextLineIdx = i + 1;
      while (nextLineIdx < lines.length && !lines[nextLineIdx].trim()) {
        nextLineIdx++;
      }
      
      if (nextLineIdx < lines.length) {
        const nextLine = lines[nextLineIdx].trim();
        // If next line is not a scene heading or another character, this is likely a character
        if (!(/^(INT\.|EXT\.)/i.test(nextLine)) && 
            !characterPattern.test(nextLine) || nextLine.startsWith('(')) {
          addBlock(BlockType.CHARACTER, trimmed);
          i++;
          continue;
        }
      }
      
      // Still add as character if it matches pattern
      addBlock(BlockType.CHARACTER, trimmed);
      i++;
      continue;
    }

    // Dialogue: text following a character or parenthetical
    if (lastBlockType === BlockType.CHARACTER || lastBlockType === BlockType.PARENTHETICAL) {
      // Collect multi-line dialogue
      let dialogueContent = trimmed;
      i++;
      
      // Continue collecting if next lines are indented or part of dialogue
      while (i < lines.length) {
        const nextLine = lines[i];
        const nextTrimmed = nextLine.trim();
        
        // Empty line ends dialogue
        if (!nextTrimmed) break;
        
        // Parenthetical breaks dialogue
        if (nextTrimmed.startsWith('(') && nextTrimmed.endsWith(')')) break;
        
        // Scene heading breaks dialogue
        if (/^(INT\.|EXT\.)/i.test(nextTrimmed)) break;
        
        // Character name breaks dialogue
        if (characterPattern.test(nextTrimmed) && !/[a-z]/.test(nextTrimmed)) break;
        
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

/**
 * Extract title from Fountain content if available
 */
export function extractTitleFromFountain(fountainText: string): string | null {
  const lines = fountainText.split('\n');
  
  for (let i = 0; i < Math.min(20, lines.length); i++) {
    const line = lines[i].trim();
    const match = line.match(/^Title:\s*(.+)$/i);
    if (match) {
      return match[1].trim();
    }
  }
  
  return null;
}

/**
 * Extract author from Fountain content if available
 */
export function extractAuthorFromFountain(fountainText: string): string | null {
  const lines = fountainText.split('\n');
  
  for (let i = 0; i < Math.min(20, lines.length); i++) {
    const line = lines[i].trim();
    const match = line.match(/^Author:\s*(.+)$/i);
    if (match) {
      return match[1].trim();
    }
  }
  
  return null;
}
