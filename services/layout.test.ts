import { describe, it, expect } from 'vitest';
import {
  BOLD,
  ITALIC,
  Layout,
  PAGE_LINES,
  UNDERLINE,
  layoutScript,
  parseEmphasis,
  wrapRuns,
} from './layout';
import { BlockType, ScriptBlock } from '../types';

const T = BlockType;
let n = 0;
const block = (type: BlockType, content: string): ScriptBlock => ({
  id: `b${n++}`,
  type,
  content,
});
const words = (count: number) =>
  Array.from({ length: count }, (_, i) => `word${i}`).join(' ');
const pageText = (l: Layout, i: number) =>
  l.pages[i].lines.map((x) => x.runs.map((r) => r.text).join(''));

describe('wrapRuns', () => {
  const wrap = (t: string, w: number) =>
    wrapRuns([{ text: t, style: 0 }], w).map((l) => l.map((r) => r.text).join(''));
  it('breaks at spaces, after hyphens, and inside words only when it must', () => {
    expect(wrap('the quick brown fox', 9)).toEqual(['the quick', 'brown fox']);
    expect(wrap('well-known', 6)).toEqual(['well-', 'known']);
    expect(wrap('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
  });
});

describe('parseEmphasis', () => {
  it('reads Fountain emphasis', () => {
    expect(parseEmphasis('a *b* **c** _d_')).toEqual([
      { text: 'a ', style: 0 },
      { text: 'b', style: ITALIC },
      { text: ' ', style: 0 },
      { text: 'c', style: BOLD },
      { text: ' ', style: 0 },
      { text: 'd', style: UNDERLINE },
    ]);
  });
  it('leaves sums and snake_case_names alone', () => {
    expect(parseEmphasis('5 * 3 * 2 = 30, my_file_name')).toHaveLength(1);
  });
});

describe('layoutScript', () => {
  it('never runs past the bottom of a page and never loses a word', () => {
    const blocks: ScriptBlock[] = [];
    for (let i = 0; i < 60; i++) {
      blocks.push(
        block(T.SCENE_HEADING, `INT. ROOM ${i} - DAY`),
        block(T.ACTION, words((i * 7) % 90)),
        block(T.CHARACTER, 'MAYA'),
        block(T.PARENTHETICAL, 'softly'),
        block(T.DIALOGUE, words((i * 13) % 140)),
        block(T.TRANSITION, 'CUT TO:')
      );
    }
    const layout = layoutScript(blocks);
    let count = 0;
    for (const page of layout.pages) {
      expect(page.lines.length).toBeGreaterThan(0);
      const rows = page.lines.map((l) => l.row);
      expect(Math.max(...rows)).toBeLessThan(PAGE_LINES);
      expect(new Set(rows).size).toBe(rows.length);
      count += (
        page.lines
          .map((l) => l.runs.map((r) => r.text).join(''))
          .join(' ')
          .match(/word\d+/g) ?? []
      ).length;
    }
    const expected = blocks.reduce(
      (s, b) => s + (b.content.match(/word\d+/g) ?? []).length,
      0
    );
    expect(count).toBe(expected);
    // No page ends on a heading, a cue or a parenthetical
    for (const page of layout.pages.slice(0, -1)) {
      const last = page.lines[page.lines.length - 1].runs.map((r) => r.text).join('');
      expect(last).not.toMatch(/^INT\.|^MAYA|^\(softly/);
    }
  });

  it("splits a long speech with (MORE) and (CONT'D)", () => {
    const layout = layoutScript([
      ...Array.from({ length: 24 }, () => block(T.ACTION, 'Beat.')),
      block(T.CHARACTER, 'maya (V.O.)'),
      block(T.DIALOGUE, words(60)),
    ]);
    expect(layout.pages).toHaveLength(2);
    expect(pageText(layout, 0).at(-1)).toBe('(MORE)');
    expect(pageText(layout, 1)[0]).toBe("MAYA (CONT'D)");
  });

  it('lays out a speech longer than a page', () => {
    const layout = layoutScript([
      block(T.CHARACTER, 'MAYA'),
      block(T.DIALOGUE, words(600)),
    ]);
    expect(layout.pages.length).toBeGreaterThan(2);
  });

  it('puts capitals, brackets and margins where a reader expects them', () => {
    const [page] = layoutScript([
      block(T.SCENE_HEADING, 'int. room - day'),
      block(T.CHARACTER, 'maya'),
      block(T.PARENTHETICAL, 'softly'),
      block(T.DIALOGUE, 'Hi.'),
      block(T.TRANSITION, 'cut to:'),
    ]).pages;
    expect(page.lines.map((l) => [l.col, l.runs[0].text])).toEqual([
      [0, 'INT. ROOM - DAY'],
      [22, 'MAYA'],
      [16, '(softly)'],
      [10, 'Hi.'],
      [53, 'CUT TO:'],
    ]);
  });

  it('gives an empty script one blank page', () => {
    expect(layoutScript([block(T.ACTION, '')]).pages).toHaveLength(1);
  });
});
