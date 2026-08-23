import { BlockType, ScriptBlock } from '../types';
import { isUppercaseType } from './screenplayRules';

/** Manually set a block's element type and lock it against auto-detection. */
export function withTypeOverride(
  blocks: ScriptBlock[],
  id: string,
  type: BlockType
): ScriptBlock[] {
  return blocks.map(b =>
    b.id === id
      ? {
          ...b,
          type,
          locked: true,
          content: isUppercaseType(type) ? b.content.toUpperCase() : b.content,
        }
      : b
  );
}

/** Record an edit to a block; editing always unlocks auto-detection again. */
export function withEditedContent(
  blocks: ScriptBlock[],
  id: string,
  content: string
): ScriptBlock[] {
  return blocks.map(b => (b.id === id ? { ...b, content, locked: false } : b));
}
