import { describe, it, expect } from 'vitest';
import { extractLocation, scriptStats, suggestionsFor } from './stats';
import { BlockType, ScriptBlock } from '../types';

const T = BlockType;
let n = 0;
const b = (type: BlockType, content: string): ScriptBlock => ({
  id: `s${n++}`,
  type,
  content,
});

const script = [
  b(T.SCENE_HEADING, 'INT. SHOP - BACK ROOM - DAY'),
  b(T.ACTION, 'Quiet.'),
  b(T.CHARACTER, 'MAYA (V.O.)'),
  b(T.DIALOGUE, 'One two three.'),
  b(T.CHARACTER, 'DAVID'),
  b(T.DIALOGUE, 'Four.'),
  b(T.CHARACTER, "maya (CONT'D)"),
  b(T.DIALOGUE, 'Five.'),
];

describe('scriptStats', () => {
  it('counts one person once, however the cue is written', () => {
    const s = scriptStats(script);
    expect(s.characters).toEqual([
      { name: 'MAYA', speeches: 2, words: 4 },
      { name: 'DAVID', speeches: 1, words: 1 },
    ]);
    expect(s.scenes[0]).toMatchObject({
      number: 1,
      preview: 'Quiet.',
      characters: ['MAYA', 'DAVID'],
    });
    expect(s.locations).toEqual(['SHOP - BACK ROOM']);
  });

  it('copes with headings that have no time of day', () => {
    expect(extractLocation('INT./EXT. CAR')).toBe('CAR');
    expect(extractLocation('INT.')).toBeNull();
  });
});

describe('suggestionsFor', () => {
  it('offers the other person in the conversation first', () => {
    const cue = b(T.CHARACTER, '');
    expect(suggestionsFor([...script, cue], cue.id)).toEqual([
      'DAVID',
      "MAYA (CONT'D)",
      'MAYA',
    ]);
  });
  it('filters by what is typed and drops exact matches', () => {
    const cue = b(T.CHARACTER, 'da');
    expect(suggestionsFor([...script, cue], cue.id)).toEqual(['DAVID']);
    cue.content = 'DAVID';
    expect(suggestionsFor([...script, cue], cue.id)).toEqual([]);
  });
  it('offers earlier headings', () => {
    const h = b(T.SCENE_HEADING, 'int. sh');
    expect(suggestionsFor([...script, h], h.id)).toEqual(['INT. SHOP - BACK ROOM - DAY']);
  });
});
