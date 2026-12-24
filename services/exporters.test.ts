import { describe, it, expect } from 'vitest';
import {
  buildBackup,
  buildFountain,
  buildPrintableHtml,
  fileNameFor,
  readBackup,
  scriptToPdf,
} from './exporters';
import { readFountain } from './fountainParser';
import { EXAMPLE_FOUNTAIN } from './exampleScript';
import { createScript } from './library';
import { BlockType, ScriptBlock, ScriptInfo } from '../types';

const info: ScriptInfo = { title: 'Test Script', author: 'Jane', draftDate: 'Aug 2026' };
const T = BlockType;
let n = 0;
const block = (type: BlockType, content: string): ScriptBlock => ({
  id: `b${n++}`,
  type,
  content,
});
const pairs = (blocks: ScriptBlock[]) => blocks.map((b) => [b.type, b.content]);
const options = { titlePage: true, sceneNumbers: true };

describe('Fountain export', () => {
  it('writes a title page without inventing an author or a date', () => {
    const text = buildFountain({ title: 'Mine', author: '', draftDate: '' }, [
      block(T.ACTION, 'Hi.'),
    ]);
    expect(text).toBe('Title: Mine\n\nHi.\n');
  });

  it('reads back exactly as written, element for element', () => {
    const script: [BlockType, string][] = [
      [T.TRANSITION, 'FADE IN:'],
      [T.SCENE_HEADING, 'INT. ROOM - DAY'],
      [T.SCENE_HEADING, 'THE ROOF'],
      [T.ACTION, 'A door.'],
      [T.ACTION, 'LATER THAT NIGHT, rain.'],
      [T.ACTION, 'INT. is short for interior.'],
      [T.ACTION, '(nobody moves)'],
      [T.ACTION, '.38 calibre.'],
      [T.ACTION, '@home by six'],
      [T.ACTION, '# of cups: 3'],
      [T.ACTION, 'CUT TO:'],
      [T.ACTION, 'BANG'],
      [T.CHARACTER, 'MAYA (V.O.)'],
      [T.PARENTHETICAL, '(softly)'],
      [T.DIALOGUE, 'NO'],
      [T.PARENTHETICAL, '(then)'],
      [T.DIALOGUE, 'Fine.'],
      [T.CHARACTER, 'THE 3 WISE MEN, TOGETHER'],
      [T.DIALOGUE, 'Hello.'],
      [T.CHARACTER, 'NOBODY'],
      [T.SHOT, 'ANGLE ON THE DOOR'],
      [T.TRANSITION, 'WHIP PAN'],
      [T.SHOT, 'MONTAGE'],
    ];
    const text = buildFountain(
      info,
      script.map(([t, c]) => block(t, c))
    );
    const back = readFountain(text);
    expect(pairs(back.blocks)).toEqual(script);
    expect(back.info).toEqual(info);
  });

  it('keeps contact lines', () => {
    const full = { ...info, contact: 'Jane\njane@example.com' };
    expect(readFountain(buildFountain(full, [block(T.ACTION, 'Hi.')])).info).toEqual(
      full
    );
  });

  it('round-trips the example script', () => {
    const first = readFountain(EXAMPLE_FOUNTAIN);
    expect(first.blocks.length).toBeGreaterThan(60);
    const second = readFountain(buildFountain(info, first.blocks));
    expect(pairs(second.blocks)).toEqual(pairs(first.blocks));
  });
});

describe('PDF', () => {
  const text = (bytes: Uint8Array | null) =>
    Array.from(bytes!, (b) => String.fromCharCode(b)).join('');

  it('has a valid cross-reference table', () => {
    const file = text(scriptToPdf(info, readFountain(EXAMPLE_FOUNTAIN).blocks, options));
    const xref = Number(/startxref\n(\d+)/.exec(file)![1]);
    expect(file.slice(xref, xref + 4)).toBe('xref');
    const entries = [...file.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map((m) =>
      Number(m[1])
    );
    entries.forEach((at, i) =>
      expect(file.slice(at).startsWith(`${i + 1} 0 obj`)).toBe(true)
    );
  });

  it('escapes brackets and maps typographic characters', () => {
    const file = text(scriptToPdf(info, [block(T.ACTION, 'a (b) \\ “c” — é')], options));
    expect(file).toContain('(a \\(b\\) \\\\ \x93c\x94 \x97 \xe9)');
  });

  it('declines scripts that Courier cannot show', () => {
    expect(scriptToPdf(info, [block(T.ACTION, 'こんにちは')], options)).toBeNull();
  });

  it('can leave out the title page and scene numbers', () => {
    const blocks = [block(T.SCENE_HEADING, 'INT. ROOM - DAY')];
    const file = text(
      scriptToPdf(info, blocks, { titlePage: false, sceneNumbers: false })
    );
    expect(file).toContain('/Count 1');
    expect(file).not.toContain('(1)');
  });
});

describe('print view', () => {
  it('escapes script text and metadata', () => {
    const html = buildPrintableHtml(
      {
        title: '<img src=x onerror=alert(1)>',
        author: '<script>bad()</script>',
        draftDate: '',
      },
      [block(T.ACTION, '<b>bold</b> & tricky')],
      options
    );
    expect(html).not.toContain('<script>bad');
    expect(html.toLowerCase()).not.toContain('<img src=x');
    expect(html).toContain('&lt;b&gt;bold&lt;/b&gt; &amp; tricky');
  });
});

describe('files', () => {
  it('makes safe file names that keep the title readable', () => {
    expect(fileNameFor('Été: Part 1/2', 'pdf')).toBe('Été Part 1 2.pdf');
    expect(fileNameFor('...', 'pdf')).toBe('Untitled Screenplay.pdf');
  });

  it('reads its own backups and refuses anything else', () => {
    const script = createScript({ title: 'A' }, [block(T.ACTION, 'Hi.')]);
    const [back] = readBackup(buildBackup([script]));
    expect(back.blocks).toEqual(script.blocks);
    expect(() => readBackup('hello')).toThrow(/not a nikkoWrite backup/);
    expect(() => readBackup('{"a":1}')).toThrow(/not a nikkoWrite backup/);
    expect(
      readBackup(
        '{"scripts":[null,{"id":"x","blocks":[{"id":"1","type":"EVIL","content":"a"}]}]}'
      )
    ).toEqual([]);
  });
});
