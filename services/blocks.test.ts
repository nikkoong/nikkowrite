import { describe, it, expect } from 'vitest';
import { withTypeOverride, withEditedContent } from './blocks';
import { BlockType, ScriptBlock } from '../types';

const b = (id: string, type: BlockType, content: string, locked?: boolean): ScriptBlock => ({
  id,
  type,
  content,
  ...(locked !== undefined ? { locked } : {}),
});

describe('withTypeOverride', () => {
  it('sets the type and locks the block', () => {
    const blocks = [b('1', BlockType.ACTION, 'MONTAGE of the city')];
    const result = withTypeOverride(blocks, '1', BlockType.SHOT);
    expect(result[0].type).toBe(BlockType.SHOT);
    expect(result[0].locked).toBe(true);
  });

  it('uppercases content when the new type renders uppercase', () => {
    const blocks = [b('1', BlockType.ACTION, 'maya chen')];
    const result = withTypeOverride(blocks, '1', BlockType.CHARACTER);
    expect(result[0].content).toBe('MAYA CHEN');
  });

  it('leaves content alone when switching to dialogue', () => {
    const blocks = [b('1', BlockType.ACTION, 'some words')];
    const result = withTypeOverride(blocks, '1', BlockType.DIALOGUE);
    expect(result[0].content).toBe('some words');
  });

  it('does not mutate or affect other blocks', () => {
    const blocks = [b('1', BlockType.ACTION, 'a'), b('2', BlockType.ACTION, 'b', true)];
    const result = withTypeOverride(blocks, '1', BlockType.TRANSITION);
    expect(result[1]).toEqual(b('2', BlockType.ACTION, 'b', true));
    expect(blocks[0].type).toBe(BlockType.ACTION);
  });
});

describe('withEditedContent', () => {
  it('updates content and clears the lock', () => {
    const blocks = [b('1', BlockType.SHOT, 'ANGLE ON', true)];
    const result = withEditedContent(blocks, '1', 'ANGLE ON the room');
    expect(result[0].content).toBe('ANGLE ON the room');
    expect(result[0].locked).toBe(false);
  });

  it('clears the lock even when content is unchanged', () => {
    const blocks = [b('1', BlockType.SHOT, 'X', true)];
    const result = withEditedContent(blocks, '1', 'X');
    expect(result[0].locked).toBe(false);
  });
});
