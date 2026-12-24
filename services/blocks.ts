import { BlockType, ScriptBlock } from '../types';
import { SCENE_HEADING_PATTERN, detectInContext } from './screenplayRules';
import { parseFountain } from './fountainParser';

/**
 * Every edit to a script, as plain functions from blocks to blocks. New ids
 * are passed in so the functions stay pure.
 */

export interface EditResult {
  blocks: ScriptBlock[];
  /** Line that should have the cursor afterwards, and where in it. */
  focus: { id: string; caret: number };
}

const TYPE_CYCLE: BlockType[] = [
  BlockType.ACTION,
  BlockType.CHARACTER,
  BlockType.DIALOGUE,
  BlockType.PARENTHETICAL,
  BlockType.TRANSITION,
  BlockType.SHOT,
  BlockType.SCENE_HEADING,
];

/** What usually comes after each element when Return is pressed. */
const NEXT_TYPE: Record<BlockType, BlockType> = {
  [BlockType.SCENE_HEADING]: BlockType.ACTION,
  [BlockType.ACTION]: BlockType.ACTION,
  [BlockType.CHARACTER]: BlockType.DIALOGUE,
  [BlockType.DIALOGUE]: BlockType.CHARACTER,
  [BlockType.PARENTHETICAL]: BlockType.DIALOGUE,
  [BlockType.TRANSITION]: BlockType.SCENE_HEADING,
  [BlockType.SHOT]: BlockType.ACTION,
};

const replaceAt = (blocks: ScriptBlock[], idx: number, ...next: ScriptBlock[]) => [
  ...blocks.slice(0, idx),
  ...next,
  ...blocks.slice(idx + 1),
];

/** Set a line's element type by hand and lock it against auto-detection. */
export function withTypeOverride(
  blocks: ScriptBlock[],
  id: string,
  type: BlockType
): ScriptBlock[] {
  return blocks.map((b) => {
    if (b.id !== id) return b;
    let content = b.content;
    if (type === BlockType.PARENTHETICAL && !content.startsWith('('))
      content = `(${content})`;
    else if (b.type === BlockType.PARENTHETICAL && content === '()') content = '';
    return { ...b, type, locked: true, content };
  });
}

/** Record typing. A type picked by hand holds until the line is cleared. */
export function withEditedContent(
  blocks: ScriptBlock[],
  id: string,
  content: string
): ScriptBlock[] {
  return blocks.map((b) =>
    b.id === id ? { ...b, content, locked: b.locked && content !== '' } : b
  );
}

/**
 * Detection while the writer is still typing. Only the unmistakable start of a
 * scene heading ("INT. ") counts; names, transitions and shots wait for
 * Return, because "MAYA" may yet become "MAYA opens the door".
 */
export function withTypedHeading(blocks: ScriptBlock[], id: string): ScriptBlock[] {
  const idx = blocks.findIndex((b) => b.id === id);
  const b = blocks[idx];
  if (!b || b.locked || !/^\S+\.\s/.test(b.content)) return blocks;
  if (b.type === BlockType.SCENE_HEADING || b.type === BlockType.PARENTHETICAL)
    return blocks;
  if (!SCENE_HEADING_PATTERN.test(b.content)) return blocks;
  return replaceAt(blocks, idx, { ...b, type: BlockType.SCENE_HEADING });
}

/** Tab on an empty line steps through the element types. */
export function cycleType(
  blocks: ScriptBlock[],
  id: string,
  step: 1 | -1
): ScriptBlock[] {
  const b = blocks.find((x) => x.id === id);
  if (!b) return blocks;
  const n = TYPE_CYCLE.length;
  const next = TYPE_CYCLE[(TYPE_CYCLE.indexOf(b.type) + step + n) % n];
  return withTypeOverride(blocks, id, next);
}

/** Return pressed, with the cursor (or selection) at start..end. */
export function pressEnter(
  blocks: ScriptBlock[],
  id: string,
  start: number,
  end: number,
  newId: string
): EditResult {
  const idx = blocks.findIndex((b) => b.id === id);
  const current = blocks[idx];
  const isBlank = current.content.trim() === '' || current.content === '()';

  // Return on an empty line drops back to action
  if (isBlank && current.type !== BlockType.ACTION) {
    return {
      blocks: replaceAt(blocks, idx, {
        ...current,
        type: BlockType.ACTION,
        content: '',
        locked: false,
      }),
      focus: { id, caret: 0 },
    };
  }

  // At the very start of a line: open an empty line above it
  if (end === 0 && !isBlank) {
    const above: ScriptBlock = { id: newId, type: BlockType.ACTION, content: '' };
    return {
      blocks: replaceAt(blocks, idx, above, current),
      focus: { id: newId, caret: 0 },
    };
  }

  let head = current.content.slice(0, start);
  let tail = current.content.slice(end);
  if (current.type === BlockType.PARENTHETICAL && tail === ')') {
    head += ')';
    tail = '';
  }

  const type = current.locked ? current.type : detectInContext(current.type, head);
  if (tail.trim() === '') {
    const next: ScriptBlock = { id: newId, type: NEXT_TYPE[type], content: '' };
    return {
      blocks: replaceAt(blocks, idx, { ...current, content: head, type }, next),
      focus: { id: newId, caret: 0 },
    };
  }

  // In the middle: split. Prose keeps its type; a heading's remainder is action.
  const keeps = type === BlockType.ACTION || type === BlockType.DIALOGUE;
  const next: ScriptBlock = {
    id: newId,
    type: keeps ? type : NEXT_TYPE[type],
    content: tail.trimStart(),
  };
  return {
    blocks: replaceAt(blocks, idx, { ...current, content: head.trimEnd(), type }, next),
    focus: { id: newId, caret: 0 },
  };
}

/** Backspace at the start of a line: join it onto the previous one. */
export function mergeWithPrevious(blocks: ScriptBlock[], id: string): EditResult | null {
  const idx = blocks.findIndex((b) => b.id === id);
  const current = blocks[idx];
  if (idx < 0) return null;

  if (idx === 0) {
    // Nothing above. An empty first line can still be removed.
    if (current.content !== '' || blocks.length === 1) return null;
    return { blocks: blocks.slice(1), focus: { id: blocks[1].id, caret: 0 } };
  }

  const prev = blocks[idx - 1];
  if (prev.content === '') {
    // Drop the empty line above and leave this one exactly as it is
    return { blocks: replaceAt(blocks, idx - 1), focus: { id, caret: 0 } };
  }
  const own = current.content === '()' ? '' : current.content;
  const glue = own && !/\s$/.test(prev.content) && !/^\s/.test(own) ? ' ' : '';
  const merged = { ...prev, content: prev.content + glue + own };
  return {
    blocks: replaceAt(replaceAt(blocks, idx), idx - 1, merged),
    focus: { id: prev.id, caret: prev.content.length + glue.length },
  };
}

/** Delete at the end of a line: pull the next one up. */
export function mergeWithNext(blocks: ScriptBlock[], id: string): EditResult | null {
  const idx = blocks.findIndex((b) => b.id === id);
  const next = blocks[idx + 1];
  if (idx < 0 || !next) return null;
  const caret = blocks[idx].content.length;
  if (caret === 0)
    return { blocks: replaceAt(blocks, idx), focus: { id: next.id, caret: 0 } };
  if (next.content === '')
    return { blocks: replaceAt(blocks, idx + 1), focus: { id, caret } };
  const result = mergeWithPrevious(blocks, next.id);
  return result && { ...result, focus: { id, caret } };
}

/**
 * Paste several lines at the cursor. The text is read as Fountain, so blank
 * lines end a speech. Whatever was on the line before and after the cursor is
 * kept.
 */
export function pasteText(
  blocks: ScriptBlock[],
  id: string,
  start: number,
  end: number,
  text: string,
  newId: string
): EditResult | null {
  const pasted = parseFountain(text);
  const idx = blocks.findIndex((b) => b.id === id);
  if (pasted.length === 0 || idx < 0) return null;

  const current = blocks[idx];
  const head = current.content.slice(0, start);
  const tail = current.content.slice(end);

  const out: ScriptBlock[] = [];
  if (head.trim()) out.push({ ...current, content: head.trimEnd() });
  out.push(...pasted);
  // Keep the current id on the first line so the cursor's own field survives
  if (!head.trim()) out[0] = { ...out[0], id: current.id };
  if (tail.trim()) out.push({ id: newId, type: current.type, content: tail.trimStart() });

  const last = tail.trim() ? out[out.length - 2] : out[out.length - 1];
  return {
    blocks: replaceAt(blocks, idx, ...out),
    focus: { id: last.id, caret: last.content.length },
  };
}

/** Remove a run of lines, always leaving one to type on. */
export function removeLines(
  blocks: ScriptBlock[],
  from: number,
  to: number,
  newId: string
): EditResult {
  const rest = [...blocks.slice(0, from), ...blocks.slice(to + 1)];
  if (rest.length === 0) {
    return {
      blocks: [{ id: newId, type: BlockType.ACTION, content: '' }],
      focus: { id: newId, caret: 0 },
    };
  }
  const target = rest[Math.min(from, rest.length - 1)];
  return { blocks: rest, focus: { id: target.id, caret: 0 } };
}
