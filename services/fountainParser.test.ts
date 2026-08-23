import { describe, it, expect } from 'vitest';
import {
  parseFountain,
  extractTitleFromFountain,
  extractAuthorFromFountain,
  extractDraftDateFromFountain,
} from './fountainParser';
import { BlockType } from '../types';

const types = (blocks: ReturnType<typeof parseFountain>) => blocks.map(b => b.type);
const contents = (blocks: ReturnType<typeof parseFountain>) => blocks.map(b => b.content);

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
    const blocks = parseFountain('.A NORMAL SENTENCE HEADING\n@maya\n>FADE OUT:\n!Not a transition');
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

describe('title page extraction', () => {
  const text = ['Title: The Screenplay', 'Credit: Written by', 'Author: Jane Doe', 'Draft date: August 2026', '', 'FADE IN:'].join('\n');

  it('extracts title', () => {
    expect(extractTitleFromFountain(text)).toBe('The Screenplay');
  });
  it('extracts author', () => {
    expect(extractAuthorFromFountain(text)).toBe('Jane Doe');
  });
  it('extracts draft date', () => {
    expect(extractDraftDateFromFountain(text)).toBe('August 2026');
  });
  it('returns null when absent', () => {
    expect(extractTitleFromFountain('INT. ROOM - DAY')).toBeNull();
    expect(extractAuthorFromFountain('INT. ROOM - DAY')).toBeNull();
    expect(extractDraftDateFromFountain('INT. ROOM - DAY')).toBeNull();
  });
});
