import { describe, it, expect } from 'vitest';
import { parseFountain, readFountain } from './fountainParser';
import { BlockType } from '../types';

const types = (blocks: ReturnType<typeof parseFountain>) => blocks.map((b) => b.type);
const contents = (blocks: ReturnType<typeof parseFountain>) =>
  blocks.map((b) => b.content);

describe('parseFountain', () => {
  it('parses scene headings', () => {
    const blocks = parseFountain('INT. COFFEE SHOP - DAY\n\nSome action.');
    expect(types(blocks)).toEqual([BlockType.SCENE_HEADING, BlockType.ACTION]);
    expect(contents(blocks)).toEqual(['INT. COFFEE SHOP - DAY', 'Some action.']);
  });

  it('detects EXT and EST headings', () => {
    const text = 'EXT. STREET - NIGHT\n\nEST. WAREHOUSE CONTINUOUS';
    expect(types(parseFountain(text))[0]).toBe(BlockType.SCENE_HEADING);
    expect(types(parseFountain(text))[1]).toBe(BlockType.SCENE_HEADING);
  });

  it('pairs character cues with dialogue', () => {
    const blocks = parseFountain('INT. ROOM - DAY\n\nMAYA\nHello there.');
    expect(types(blocks)).toEqual([
      BlockType.SCENE_HEADING,
      BlockType.CHARACTER,
      BlockType.DIALOGUE,
    ]);
    expect(blocks[2].content).toBe('Hello there.');
  });

  it('joins multi-line dialogue into one block', () => {
    const blocks = parseFountain('MAYA\nLine one.\nLine two.\n\nNew action.');
    expect(blocks[1].type).toBe(BlockType.DIALOGUE);
    expect(blocks[1].content).toBe('Line one. Line two.');
    expect(blocks[2].type).toBe(BlockType.ACTION);
  });

  it('handles parentheticals between character and dialogue', () => {
    const blocks = parseFountain('MAYA\n(whispering)\nBe quiet.');
    expect(types(blocks)).toEqual([
      BlockType.CHARACTER,
      BlockType.PARENTHETICAL,
      BlockType.DIALOGUE,
    ]);
  });

  it('keeps (V.O.) extensions in character cues', () => {
    const blocks = parseFountain('MYSTERIOUS VOICE (V.O.)\nYou are being watched.');
    expect(blocks[0].type).toBe(BlockType.CHARACTER);
    expect(blocks[0].content).toBe('MYSTERIOUS VOICE (V.O.)');
  });

  it('does not treat scene headings as characters', () => {
    // An all-caps heading followed directly by another heading is not a cue
    const blocks = parseFountain('INT. FIRST - DAY\nINT. SECOND - DAY');
    expect(types(blocks)).toEqual([BlockType.SCENE_HEADING, BlockType.SCENE_HEADING]);
  });

  it('parses forced elements (. @ > !)', () => {
    const blocks = parseFountain(
      '.A NORMAL SENTENCE HEADING\n@maya\n>FADE OUT:\n!Not a transition'
    );
    expect(types(blocks)).toEqual([
      BlockType.SCENE_HEADING,
      BlockType.CHARACTER,
      BlockType.TRANSITION,
      BlockType.ACTION,
    ]);
    expect(contents(blocks)).toEqual([
      'A NORMAL SENTENCE HEADING',
      'MAYA',
      'FADE OUT:',
      'Not a transition',
    ]);
  });

  it('detects common transitions without forcing', () => {
    const blocks = parseFountain('Action line.\n\nCUT TO:\n\nMore action.');
    expect(blocks[1].type).toBe(BlockType.TRANSITION);
    expect(blocks[1].content).toBe('CUT TO:');
  });

  it('skips title page metadata, boneyard, notes, synopses and sections', () => {
    const text = [
      'Title: My Script',
      'Author: Nikko',
      '',
      '/* this is ignored */',
      '[[a note]]',
      '= a synopsis',
      '# section header',
      'Real action.',
    ].join('\n');
    const blocks = parseFountain(text);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].type).toBe(BlockType.ACTION);
    expect(blocks[0].content).toBe('Real action.');
  });

  it('skips unterminated boneyard gracefully', () => {
    const blocks = parseFountain('Before\n/* never closed\nAfter');
    expect(blocks[0].content).toBe('Before');
    expect(blocks).toHaveLength(1);
  });

  it('returns empty for blank input', () => {
    expect(parseFountain('')).toEqual([]);
    expect(parseFountain('\n\n\n')).toEqual([]);
  });
});

describe('dialogue', () => {
  it('keeps shouted lines in dialogue as dialogue', () => {
    const blocks = parseFountain('MAYA\nSTOP\n\nShe runs.');
    expect(types(blocks)).toEqual([
      BlockType.CHARACTER,
      BlockType.DIALOGUE,
      BlockType.ACTION,
    ]);
  });

  it('ends a speech at a blank line', () => {
    const blocks = parseFountain('MAYA\nHi.\n\nShe leaves.\nThe door closes.');
    expect(types(blocks)).toEqual([
      BlockType.CHARACTER,
      BlockType.DIALOGUE,
      BlockType.ACTION,
      BlockType.ACTION,
    ]);
  });

  it('reads dual dialogue marks, lyrics and accented names', () => {
    const blocks = parseFountain('ZOË ^\n~La la la\n\nDR. SMITH\nQuiet, please.');
    expect(contents(blocks)).toEqual(['ZOË', 'La la la', 'DR. SMITH', 'Quiet, please.']);
    expect(blocks[2].type).toBe(BlockType.CHARACTER);
  });

  it('treats capitals with nothing under them as action', () => {
    expect(types(parseFountain('A LOUD BANG\n\nSilence.'))).toEqual([
      BlockType.ACTION,
      BlockType.ACTION,
    ]);
  });
});

describe('what is left out', () => {
  it('removes notes and comments inside a line and counts them', () => {
    const doc = readFountain(
      'She waits [[how long?]] here.\n\n/* cut\nthis */He sits.\n\n# Act 1\n\n= summary\n\n===\n'
    );
    expect(contents(doc.blocks)).toEqual(['She waits  here.', 'He sits.']);
    expect(doc.skipped).toEqual({ notes: 1, comments: 1, sections: 1, synopses: 1 });
  });

  it('drops scene numbers', () => {
    expect(contents(parseFountain('INT. ROOM - DAY #12A#'))).toEqual(['INT. ROOM - DAY']);
  });
});

describe('title page', () => {
  it('reads the usual keys', () => {
    const { info } = readFountain(
      'Title: The Screenplay\nCredit: Written by\nAuthor: Jane Doe\nDraft date: August 2026\n\nFADE IN:'
    );
    expect(info).toEqual({
      title: 'The Screenplay',
      author: 'Jane Doe',
      draftDate: 'August 2026',
    });
  });

  it('reads indented values and Windows line endings', () => {
    const doc = readFountain(
      'Title:\r\n    _**BRICK & STEEL**_\r\n    FULL RETIRED\r\nAuthors: A and B\r\nContact:\r\n\tOne\r\n\tTwo\r\n\r\nINT. X - DAY'
    );
    expect(doc.info).toEqual({
      title: 'BRICK & STEEL FULL RETIRED',
      author: 'A and B',
      contact: 'One\nTwo',
    });
    expect(doc.blocks).toHaveLength(1);
  });

  it('is only looked for at the top', () => {
    const doc = readFountain('INT. ROOM - DAY\n\nNotes: she keeps a diary.');
    expect(doc.info).toEqual({});
    expect(contents(doc.blocks)).toEqual([
      'INT. ROOM - DAY',
      'Notes: she keeps a diary.',
    ]);
    expect(readFountain('FADE IN:\n\nHello.').blocks[0].type).toBe(BlockType.TRANSITION);
  });
});
