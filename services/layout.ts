import { BlockType, ScriptBlock, ScriptInfo } from '../types';
import { characterName, isOpening } from './screenplayRules';

/**
 * Lays a script out on US Letter pages: 12 point Courier, ten characters to
 * the inch, six lines to the inch. The PDF, the print view and the page count
 * in the editor all come from this one function, so they always agree.
 */

export const PAGE_LINES = 54; // 9 in of text, 1 in margins top and bottom
export const PAGE_COLS = 60; // 6 in of text, 1.5 in left margin, 1 in right

/** Left edge and width of each element, in characters. */
const COLUMNS: Record<BlockType, { col: number; width: number }> = {
  [BlockType.SCENE_HEADING]: { col: 0, width: 60 },
  [BlockType.ACTION]: { col: 0, width: 60 },
  [BlockType.CHARACTER]: { col: 22, width: 38 },
  [BlockType.DIALOGUE]: { col: 10, width: 35 },
  [BlockType.PARENTHETICAL]: { col: 16, width: 25 },
  [BlockType.TRANSITION]: { col: 0, width: 60 },
  [BlockType.SHOT]: { col: 0, width: 60 },
};

export const BOLD = 1;
export const ITALIC = 2;
export const UNDERLINE = 4;

export interface Run {
  text: string;
  style: number;
}

export interface Line {
  col: number;
  runs: Run[];
  /** Line on the page, counted from 0 at the top margin. */
  row: number;
  scene?: number;
}

export interface Page {
  number: number;
  lines: Line[];
}

export interface Layout {
  pages: Page[];
  /** Page each block starts on. Blank blocks are not listed. */
  pageOf: Map<string, number>;
}

// Marks have to hug the words: "5 * 3" is a sum. A lone * may not span another.
const EMPHASIS =
  /(^|[^\w\\*])(?:(\*{2,3}|_)(?=\S)(.*?\S)\2|(\*)(?=[^\s*])([^*]*[^\s*])\*)(?![\w*])/;

/** Turn Fountain emphasis (*italic*, **bold**, _underline_) into styled text. */
export function parseEmphasis(text: string, base = 0): Run[] {
  const m = EMPHASIS.exec(text);
  if (!m) return text ? [{ text: text.replace(/\\([*_])/g, '$1'), style: base }] : [];
  const start = m.index + m[1].length;
  const mark = m[2] ?? m[4];
  const inner = m[3] ?? m[5];
  const add = mark === '_' ? UNDERLINE : [0, ITALIC, BOLD, BOLD | ITALIC][mark.length];
  return [
    ...parseEmphasis(text.slice(0, start), base),
    ...parseEmphasis(inner, base | add),
    ...parseEmphasis(text.slice(m.index + m[0].length), base),
  ];
}

/** Word-wrap styled text to a width in characters. */
export function wrapRuns(runs: Run[], width: number): Run[][] {
  const chars = runs.flatMap((r) => Array.from(r.text, (ch) => ({ ch, style: r.style })));
  const lines: Run[][] = [];
  let start = 0;
  while (start < chars.length) {
    let end = Math.min(start + width, chars.length);
    let resume = end;
    if (end < chars.length) {
      // Break at the last space that fits, or after a hyphen
      let cut = end;
      while (cut > start && chars[cut].ch !== ' ' && chars[cut - 1].ch !== '-') cut--;
      if (cut > start) end = resume = cut;
      while (resume < chars.length && chars[resume].ch === ' ') resume++;
    }
    const line: Run[] = [];
    for (const { ch, style } of chars.slice(start, end)) {
      const last = line[line.length - 1];
      if (last && last.style === style) last.text += ch;
      else line.push({ text: ch, style });
    }
    lines.push(line);
    start = resume;
  }
  return lines;
}

const lengthOf = (runs: Run[]) => runs.reduce((n, r) => n + Array.from(r.text).length, 0);

interface Para {
  type: BlockType;
  id: string;
  lines: { col: number; runs: Run[] }[];
  scene?: number;
}

const wrapInParens = (text: string) =>
  `(${text.trim().replace(/^\(+/, '').replace(/\)+$/, '')})`;

function toPara(block: ScriptBlock): Para | null {
  const raw = block.content.trim();
  if (!raw || raw === '()') return null;
  const { col, width } = COLUMNS[block.type];
  const upper = raw.toUpperCase();
  let runs: Run[];
  switch (block.type) {
    case BlockType.SCENE_HEADING:
    case BlockType.SHOT:
      runs = parseEmphasis(upper, BOLD);
      break;
    case BlockType.CHARACTER:
    case BlockType.TRANSITION:
      runs = parseEmphasis(upper);
      break;
    case BlockType.PARENTHETICAL:
      runs = parseEmphasis(wrapInParens(raw));
      break;
    default:
      runs = parseEmphasis(raw);
  }
  const lines = wrapRuns(runs, width).map((r, i) => {
    if (block.type === BlockType.TRANSITION && !isOpening(block))
      return { col: PAGE_COLS - lengthOf(r), runs: r };
    // Later lines of a parenthetical sit one character in, past the bracket
    if (block.type === BlockType.PARENTHETICAL && i > 0) return { col: col + 1, runs: r };
    return { col, runs: r };
  });
  return { type: block.type, id: block.id, lines };
}

const isSpeechPart = (t: BlockType) =>
  t === BlockType.DIALOGUE || t === BlockType.PARENTHETICAL;

export function layoutScript(blocks: ScriptBlock[]): Layout {
  const paras: Para[] = [];
  let sceneCount = 0;
  for (const block of blocks) {
    const para = toPara(block);
    if (!para) continue;
    if (para.type === BlockType.SCENE_HEADING) para.scene = ++sceneCount;
    paras.push(para);
  }

  // A cue and everything said under it move together
  const groups: Para[][] = [];
  for (const para of paras) {
    const last = groups[groups.length - 1];
    if (
      last &&
      isSpeechPart(para.type) &&
      (last[0].type === BlockType.CHARACTER || isSpeechPart(last[0].type))
    ) {
      last.push(para);
    } else {
      groups.push([para]);
    }
  }

  const pages: Page[] = [{ number: 1, lines: [] }];
  const pageOf = new Map<string, number>();
  let used = 0;

  const page = () => pages[pages.length - 1];
  const newPage = () => {
    pages.push({ number: pages.length + 1, lines: [] });
    used = 0;
  };
  const put = (line: { col: number; runs: Run[] }, id?: string, scene?: number) => {
    page().lines.push({ ...line, row: used++, ...(scene ? { scene } : {}) });
    if (id && !pageOf.has(id)) pageOf.set(id, page().number);
  };

  const gapBefore = (g: Para[]) =>
    used === 0 ? 0 : g[0].type === BlockType.SCENE_HEADING ? 2 : 1;

  /** Fewest lines of a group that may stand at the foot of a page. */
  const minimum = (index: number): number => {
    const g = groups[index];
    const total = g.reduce((n, p) => n + p.lines.length, 0);
    if (g[0].type === BlockType.SCENE_HEADING || g[0].type === BlockType.SHOT) {
      return total + (index + 1 < groups.length ? 1 + minimum(index + 1) : 0);
    }
    if (g[0].type === BlockType.CHARACTER) {
      let lead = 0;
      for (const p of g) {
        if (p.type === BlockType.DIALOGUE) {
          // Either the whole line of dialogue, or two rows and room for (MORE)
          return Math.min(total, lead + Math.min(p.lines.length, 2) + 1);
        }
        lead += p.lines.length;
      }
      return total;
    }
    return total <= 3 ? total : 2;
  };

  groups.forEach((group, index) => {
    const room = () => PAGE_LINES - used;
    if (used > 0 && gapBefore(group) + minimum(index) > room()) newPage();
    used += gapBefore(group);

    const rows = group.flatMap((p) =>
      p.lines.map((line, i) => ({ line, para: p, first: i === 0 }))
    );
    const isSpeech = group[0].type === BlockType.CHARACTER;
    const cueRows = isSpeech ? group[0].lines.length : 0;
    let at = 0;

    while (rows.length - at > room()) {
      const more = isSpeech ? 1 : 0;
      let take = room() - more;
      if (rows.length - at - take < 2) take = rows.length - at - 2; // no single line left over
      // Do not end a page on a parenthetical
      while (
        isSpeech &&
        take > 0 &&
        rows[at + take - 1].para.type === BlockType.PARENTHETICAL
      )
        take--;
      const least = isSpeech && at === 0 ? cueRows + 1 : 1;
      if (take < least) {
        if (used === 0)
          take = Math.max(1, room() - more); // longer than a page either way
        else {
          newPage();
          continue;
        }
      }
      rows
        .slice(at, at + take)
        .forEach((r) => put(r.line, r.para.id, r.first ? r.para.scene : undefined));
      at += take;
      if (isSpeech) {
        put({
          col: COLUMNS[BlockType.CHARACTER].col,
          runs: [{ text: '(MORE)', style: 0 }],
        });
        newPage();
        const cue = `${characterName(group[0].lines.map((l) => l.runs.map((r) => r.text).join('')).join(' '))} (CONT'D)`;
        put({ col: COLUMNS[BlockType.CHARACTER].col, runs: [{ text: cue, style: 0 }] });
      } else {
        newPage();
      }
    }
    rows
      .slice(at)
      .forEach((r) => put(r.line, r.para.id, r.first ? r.para.scene : undefined));
  });

  if (page().lines.length === 0 && pages.length > 1) pages.pop();
  return { pages, pageOf };
}

export interface TitlePage {
  title: string[];
  author: string;
  draftDate: string;
  contact: string[];
}

export function layoutTitlePage(info: ScriptInfo): TitlePage {
  const text = (runs: Run[]) => runs.map((r) => r.text).join('');
  const title = (info.title.trim() || 'Untitled Screenplay').toUpperCase();
  return {
    title: wrapRuns([{ text: title, style: 0 }], 40).map(text),
    author: info.author.trim(),
    draftDate: info.draftDate.trim(),
    contact: (info.contact ?? '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 8),
  };
}
