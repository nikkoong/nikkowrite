import { describe, it, expect } from 'vitest';
import {
  characterName,
  computeGhostCompletion,
  detectBlockType,
  detectInContext,
  looksLikeCharacter,
} from './screenplayRules';
import { BlockType } from '../types';
import { extractLocation } from './stats';

describe('detectBlockType', () => {
  it('detects scene headings', () => {
    expect(detectBlockType('INT. HOUSE - DAY')).toBe(BlockType.SCENE_HEADING);
    expect(detectBlockType('ext. street - night')).toBe(BlockType.SCENE_HEADING);
    expect(detectBlockType('EST. LATER')).toBe(BlockType.SCENE_HEADING);
  });

  it('detects parentheticals', () => {
    expect(detectBlockType('(whispering)')).toBe(BlockType.PARENTHETICAL);
    expect(detectBlockType('(to himself)')).toBe(BlockType.PARENTHETICAL);
  });

  it('detects transitions from the list and patterns', () => {
    expect(detectBlockType('CUT TO:')).toBe(BlockType.TRANSITION);
    expect(detectBlockType('SMASH CUT TO:')).toBe(BlockType.TRANSITION);
    expect(detectBlockType('FADE IN:')).toBe(BlockType.TRANSITION);
    expect(detectBlockType('FADE OUT.')).toBe(BlockType.TRANSITION);
    expect(detectBlockType('WEIRD THING TO:')).toBe(BlockType.TRANSITION);
  });

  it('detects shots from the list', () => {
    expect(detectBlockType('ANGLE ON')).toBe(BlockType.SHOT);
    expect(detectBlockType('CLOSE UP on her face')).toBe(BlockType.SHOT);
    expect(detectBlockType('INSERT: the letter')).toBe(BlockType.SHOT);
  });

  it('detects character cues', () => {
    expect(detectBlockType('MAYA')).toBe(BlockType.CHARACTER);
    expect(detectBlockType('DETECTIVE SMITH')).toBe(BlockType.CHARACTER);
    expect(detectBlockType("MAYA (CONT'D)")).toBe(BlockType.CHARACTER);
    expect(detectBlockType('VOICE (V.O.)')).toBe(BlockType.CHARACTER);
  });

  it('rejects non-characters', () => {
    // Scene headings win over character detection
    expect(detectBlockType('INT. HOUSE')).toBe(BlockType.SCENE_HEADING);
    expect(looksLikeCharacter('INT. HOUSE')).toBe(false);
    // lowercase present
    expect(looksLikeCharacter('Maya')).toBe(false);
    // too long
    expect(
      looksLikeCharacter('THIS IS A VERY LONG ALL CAPS ACTION SENTENCE SHOUTED OUT LOUD')
    ).toBe(false);
    // plain mixed text
    expect(detectBlockType('The door creaks open.')).toBeNull();
  });
});

describe('extractLocation ', () => {
  it('strips INT./EXT. prefixes and time-of-day suffixes', () => {
    expect(extractLocation('INT. COFFEE SHOP - DAY')).toBe('COFFEE SHOP');
    expect(extractLocation('EXT. CITY STREET - NIGHT')).toBe('CITY STREET');
    expect(extractLocation("INT. DAVID'S OFFICE - CONTINUOUS")).toBe("DAVID'S OFFICE");
  });

  it('keeps hyphenated names intact when there is no time segment', () => {
    expect(extractLocation('INT. WARE-HOUSE')).toBe('WARE-HOUSE');
  });

  it('handles headings with multiple dashes', () => {
    expect(extractLocation('INT. APARTMENT - BATHROOM - NIGHT')).toBe(
      'APARTMENT - BATHROOM'
    );
  });

  it('returns null for empty input', () => {
    expect(extractLocation('')).toBeNull();
    expect(extractLocation('INT.')).toBeNull();
  });
});

describe('computeGhostCompletion', () => {
  const candidates = ['MAYA', 'MAYA CHEN', 'MOM', 'INT. COFFEE SHOP - DAY'];

  it('returns the suffix of the first matching candidate', () => {
    expect(computeGhostCompletion('MA', candidates)).toBe('YA');
  });

  it('returns null when typed text already equals a full candidate', () => {
    expect(computeGhostCompletion('MAYA', candidates)).toBeNull();
  });

  it('completes scene headings', () => {
    expect(computeGhostCompletion('INT. COF', candidates)).toBe('FEE SHOP - DAY');
  });

  it('is case-insensitive on the typed content', () => {
    expect(computeGhostCompletion('ma', candidates)).toBe('YA');
  });

  it('returns null for empty input or no match', () => {
    expect(computeGhostCompletion('', candidates)).toBeNull();
    expect(computeGhostCompletion('ZZZ', candidates)).toBeNull();
  });
});

describe('ordinary sentences stay action', () => {
  it.each([
    'Later that night the kettle boils.',
    'He turns to:',
    'Fade in the light, slowly.',
    'Continuous rain.',
    'Pov is everything.',
    'Montage of a wedding.',
    'Poverty is everywhere.',
    'FANTASYLAND opens its gates.',
    'BANG.',
    'Title',
  ])('%s', (line) => {
    expect(detectBlockType(line)).toBeNull();
  });
});

describe('character cues', () => {
  it.each([
    'ZOË',
    'MAN #2',
    'MOM & DAD',
    'DR. SMITH',
    'J.R.',
    "MAYA (V.O.) (CONT'D)",
    'R2-D2',
    'MAYA (ON PHONE)',
  ])('%s', (cue) => expect(looksLikeCharacter(cue)).toBe(true));
  it('knows one person by several cues', () => {
    expect(characterName("maya  (V.O.) (CONT'D)")).toBe('MAYA');
  });
});

describe('detectInContext', () => {
  const { DIALOGUE, CHARACTER, ACTION, PARENTHETICAL, SCENE_HEADING, SHOT } = BlockType;
  it('leaves shouting in dialogue alone', () => {
    expect(detectInContext(DIALOGUE, 'NO')).toBe(DIALOGUE);
    expect(detectInContext(DIALOGUE, 'LATER')).toBe(DIALOGUE);
    expect(detectInContext(DIALOGUE, '(beat)')).toBe(PARENTHETICAL);
    expect(detectInContext(DIALOGUE, 'INT. ROOM - DAY')).toBe(SCENE_HEADING);
  });
  it('detects freely from action', () => {
    expect(detectInContext(ACTION, 'MAYA')).toBe(CHARACTER);
    expect(detectInContext(ACTION, 'MONTAGE')).toBe(SHOT);
  });
  it('keeps a name on a character line', () => {
    expect(detectInContext(CHARACTER, 'FANTASY')).toBe(CHARACTER);
    expect(detectInContext(CHARACTER, 'INT. ROOM')).toBe(SCENE_HEADING);
  });
});
