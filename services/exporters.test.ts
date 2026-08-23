import { describe, it, expect } from 'vitest';
import {
  buildFountain,
  buildPrintableHtml,
  paginateElements,
  PrintableElement,
} from './exporters';
import { BlockType, ScriptBlock, ScriptInfo } from '../types';

const info: ScriptInfo = { title: 'Test Script', author: 'Jane', draftDate: 'Aug 2026' };

const block = (type: BlockType, content: string): ScriptBlock => ({
  id: `${type}-${content}`,
  type,
  content,
});

describe('buildFountain', () => {
  it('emits a title page and formatted body', () => {
    const text = buildFountain(info, [
      block(BlockType.SCENE_HEADING, 'int. room - day'),
      block(BlockType.CHARACTER, 'maya'),
      block(BlockType.DIALOGUE, 'Hello.'),
      block(BlockType.PARENTHETICAL, '(softly)'),
    ]);

    expect(text).toContain('Title: Test Script');
    expect(text).toContain('Author: Jane');
    expect(text).toContain('Draft date: Aug 2026');
    expect(text).toContain('INT. ROOM - DAY');
    expect(text).toContain('MAYA');
    expect(text).toContain('(softly)');
  });

  it('strips and re-adds parenthetical wrappers', () => {
    const text = buildFountain(info, [block(BlockType.PARENTHETICAL, 'angry')]);
    expect(text).toContain('\n(angry)');
  });
});

describe('paginateElements', () => {
  it('keeps everything on one page when it fits', () => {
    const els: PrintableElement[] = [
      { html: '<div class="action">A</div>\n', lines: 2, spaceBefore: 12, spaceAfter: 12 },
      { html: '<div class="action">B</div>\n', lines: 2, spaceBefore: 12, spaceAfter: 12 },
    ];
    expect(paginateElements(els)).toHaveLength(1);
  });

  it('breaks onto a new page when content overflows', () => {
    // ~50 full-width lines each; two cannot fit in one 640pt page (~48 lines)
    const big = (label: string): PrintableElement => ({
      html: `<div class="action">${label}</div>\n`,
      lines: 45,
      spaceBefore: 12,
      spaceAfter: 12,
    });
    const pages = paginateElements([big('A'), big('B')]);
    expect(pages.length).toBeGreaterThanOrEqual(2);
    expect(pages[0][0].html).toContain('A');
    expect(pages[1][0].html).toContain('B');
  });

  it('keeps a scene heading with the following element', () => {
    const filler: PrintableElement[] = Array.from({ length: 20 }, (_, i) => ({
      html: `<div class="action">filler ${i}</div>\n`,
      lines: 4,
      spaceBefore: 12,
      spaceAfter: 12,
    }));
    const scene: PrintableElement = {
      html: '<div class="scene">INT. LATE - NIGHT</div>\n',
      lines: 1,
      spaceBefore: 24,
      spaceAfter: 12,
      keepWithNext: true,
    };
    const action: PrintableElement = {
      html: '<div class="action">after scene</div>\n',
      lines: 3,
      spaceBefore: 0,
      spaceAfter: 0,
    };

    const pages = paginateElements([...filler, scene, action]);
    const lastPage = pages[pages.length - 1];
    // The scene heading must not be orphaned at the bottom of a page
    expect(lastPage.some(el => el.html.includes('INT. LATE'))).toBe(true);
    expect(lastPage.some(el => el.html.includes('after scene'))).toBe(true);
  });
});

describe('buildPrintableHtml', () => {
  it('escapes script text and metadata', () => {
    const evil: ScriptInfo = {
      title: '<img src=x onerror=alert(1)>',
      author: '<script>bad()</script>',
      draftDate: '',
    };
    const html = buildPrintableHtml(evil, [
      block(BlockType.ACTION, '<b>bold</b> & tricky'),
    ]);
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<script>bad()');
    expect(html).toContain('&lt;b&gt;bold&lt;/b&gt; &amp; tricky');
  });

  it('numbers pages after the first script page', () => {
    const filler: ScriptBlock[] = Array.from({ length: 120 }, (_, i) =>
      block(
        BlockType.ACTION,
        `Line of action number ${i} that goes on for a while to fill vertical space.`
      )
    );
    const html = buildPrintableHtml(info, filler);
    expect(html).toMatch(/class="page-num">2\.<\/div>/);
  });

  it('includes exactly one title page sheet', () => {
    const html = buildPrintableHtml(info, [block(BlockType.ACTION, 'Hi.')]);
    expect(html.match(/<div class="title-page">/g)).toHaveLength(1);
  });
});
