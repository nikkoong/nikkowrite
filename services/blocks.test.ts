import { describe, it, expect } from 'vitest';
import {
  cycleType,
  mergeWithNext,
  mergeWithPrevious,
  pasteText,
  pressEnter,
  removeLines,
  withEditedContent,
  withTypeOverride,
  withTypedHeading,
} from './blocks';
import { BlockType, ScriptBlock } from '../types';

const T = BlockType;
const b = (
  id: string,
  type: BlockType,
  content: string,
  locked?: boolean
): ScriptBlock => ({
  id,
  type,
  content,
  ...(locked !== undefined ? { locked } : {}),
});
const show = (blocks: ScriptBlock[]) => blocks.map((x) => `${x.type}: ${x.content}`);

describe('withTypeOverride', () => {
  it('sets the type, locks the line and leaves the rest alone', () => {
    const blocks = [b('1', T.ACTION, 'some words'), b('2', T.ACTION, 'b')];
    const result = withTypeOverride(blocks, '1', T.SHOT);
    expect(result[0]).toEqual(b('1', T.SHOT, 'some words', true));
    expect(result[1]).toBe(blocks[1]);
    expect(blocks[0].type).toBe(T.ACTION);
  });

  it('adds brackets to a parenthetical, and removes an empty pair afterwards', () => {
    let blocks = withTypeOverride([b('1', T.DIALOGUE, '')], '1', T.PARENTHETICAL);
    expect(blocks[0].content).toBe('()');
    blocks = withTypeOverride(blocks, '1', T.ACTION);
    expect(blocks[0].content).toBe('');
  });
});

describe('typing', () => {
  it('turns "int. " into a heading straight away, but not a name', () => {
    expect(withTypedHeading([b('1', T.ACTION, 'int. ')], '1')[0].type).toBe(
      T.SCENE_HEADING
    );
    const name = [b('1', T.ACTION, 'MAYA ')];
    expect(withTypedHeading(name, '1')).toBe(name);
  });

  it('keeps a hand-picked type until the line is cleared', () => {
    let blocks = [b('1', T.ACTION, 'int.', true)];
    blocks = withEditedContent(blocks, '1', 'int. ');
    expect(withTypedHeading(blocks, '1')).toBe(blocks);
    blocks = withEditedContent(blocks, '1', '');
    blocks = withEditedContent(blocks, '1', 'int. ');
    expect(withTypedHeading(blocks, '1')[0].type).toBe(T.SCENE_HEADING);
  });

  it('cycles element types both ways', () => {
    const blocks = [b('1', T.ACTION, '')];
    expect(cycleType(blocks, '1', 1)[0].type).toBe(T.CHARACTER);
    expect(cycleType(blocks, '1', -1)[0].type).toBe(T.SCENE_HEADING);
  });
});

describe('pressEnter', () => {
  it('opens the element that usually comes next', () => {
    const r = pressEnter([b('1', T.CHARACTER, 'MAYA')], '1', 4, 4, 'n');
    expect(show(r.blocks)).toEqual(['CHARACTER: MAYA', 'DIALOGUE: ']);
    expect(r.focus).toEqual({ id: 'n', caret: 0 });
  });

  it('splits a line at the cursor and drops the selection', () => {
    const r = pressEnter([b('1', T.ACTION, 'One. xx Two.')], '1', 5, 8, 'n');
    expect(show(r.blocks)).toEqual(['ACTION: One.', 'ACTION: Two.']);
  });

  it('opens a line above when the cursor is at the start', () => {
    const r = pressEnter([b('1', T.SCENE_HEADING, 'INT. A')], '1', 0, 0, 'n');
    expect(show(r.blocks)).toEqual(['ACTION: ', 'SCENE_HEADING: INT. A']);
  });

  it('turns an empty line back into action', () => {
    const r = pressEnter([b('1', T.DIALOGUE, '')], '1', 0, 0, 'n');
    expect(show(r.blocks)).toEqual(['ACTION: ']);
  });

  it('steps out of a parenthetical with the bracket kept', () => {
    const r = pressEnter([b('1', T.PARENTHETICAL, '(softly)')], '1', 7, 7, 'n');
    expect(show(r.blocks)).toEqual(['PARENTHETICAL: (softly)', 'DIALOGUE: ']);
  });

  it('recognises the line before moving on', () => {
    const r = pressEnter([b('1', T.ACTION, 'MAYA')], '1', 4, 4, 'n');
    expect(show(r.blocks)).toEqual(['CHARACTER: MAYA', 'DIALOGUE: ']);
  });
});

describe('joining lines', () => {
  const two = [b('1', T.ACTION, 'One.'), b('2', T.DIALOGUE, 'Two.')];
  it('joins backwards with one space and puts the cursor at the seam', () => {
    const r = mergeWithPrevious(two, '2')!;
    expect(show(r.blocks)).toEqual(['ACTION: One. Two.']);
    expect(r.focus).toEqual({ id: '1', caret: 5 });
  });

  it('removes an empty line above without touching this one', () => {
    const r = mergeWithPrevious([b('1', T.ACTION, ''), two[1]], '2')!;
    expect(r.blocks).toEqual([two[1]]);
  });

  it('joins forwards and stops at the ends of the script', () => {
    expect(show(mergeWithNext(two, '1')!.blocks)).toEqual(['ACTION: One. Two.']);
    expect(mergeWithNext(two, '2')).toBeNull();
    expect(mergeWithPrevious(two, '1')).toBeNull();
  });
});

describe('pasteText', () => {
  it('reads several lines as a script and keeps the text around the cursor', () => {
    const r = pasteText(
      [b('1', T.ACTION, 'Start end.')],
      '1',
      6,
      6,
      'INT. A - DAY\n\nMAYA\nHi.',
      'n'
    )!;
    expect(show(r.blocks)).toEqual([
      'ACTION: Start',
      'SCENE_HEADING: INT. A - DAY',
      'CHARACTER: MAYA',
      'DIALOGUE: Hi.',
      'ACTION: end.',
    ]);
    expect(r.focus.caret).toBe(3);
  });

  it('keeps the first id when the line was empty', () => {
    const r = pasteText([b('1', T.ACTION, '')], '1', 0, 0, 'One.\n\nTwo.', 'n')!;
    expect(r.blocks[0].id).toBe('1');
    expect(r.blocks).toHaveLength(2);
  });
});

describe('removeLines', () => {
  it('always leaves a line to type on', () => {
    const blocks = [b('1', T.ACTION, 'a'), b('2', T.ACTION, 'b'), b('3', T.ACTION, 'c')];
    expect(show(removeLines(blocks, 0, 1, 'n').blocks)).toEqual(['ACTION: c']);
    expect(show(removeLines(blocks, 0, 2, 'n').blocks)).toEqual(['ACTION: ']);
  });
});
