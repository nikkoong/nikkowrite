import { describe, it, expect } from 'vitest';
import { findMatches, replaceMatches } from './find';
import { BlockType } from '../types';

const blocks = [
  { id: '1', type: BlockType.ACTION, content: 'Maya (28) sees maya.' },
  { id: '2', type: BlockType.ACTION, content: 'Nothing.' },
];

describe('find and replace', () => {
  it('ignores case and treats symbols as text', () => {
    expect(findMatches(blocks, 'MAYA')).toHaveLength(2);
    expect(findMatches(blocks, '(28)')).toEqual([{ id: '1', start: 5, end: 9 }]);
    expect(findMatches(blocks, '')).toEqual([]);
  });

  it('replaces all or one, literally', () => {
    const all = replaceMatches(blocks, 'maya', '$&Jo');
    expect(all[0].content).toBe('$&Jo (28) sees $&Jo.');
    expect(all[1]).toBe(blocks[1]);
    const one = replaceMatches(blocks, 'maya', 'Jo', findMatches(blocks, 'maya')[1]);
    expect(one[0].content).toBe('Maya (28) sees Jo.');
  });
});
