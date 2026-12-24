import { v4 as uuidv4 } from 'uuid';
import { BlockType, ScriptBlock, ScriptInfo } from '../types';
import {
  SCENE_HEADING_PATTERN,
  isUppercaseType,
  looksLikeCharacter,
  looksLikeShot,
  looksLikeTransition,
} from './screenplayRules';

/**
 * Reads the Fountain screenplay format (https://fountain.io/syntax).
 *
 * nikkoWrite has no place to keep notes, sections, synopses or commented-out
 * text, so they are left out and counted; the app tells the writer.
 */

export interface FountainDocument {
  info: Partial<ScriptInfo>;
  blocks: ScriptBlock[];
  skipped: { notes: number; sections: number; synopses: number; comments: number };
}

const TITLE_KEYS =
  /^(title|credit|authors?|written by|source|notes?|draft ?date|date|contact|copyright|revision|format|font|language|watermark)\s*:/i;

/** Split off the title page: "Key: value" lines, and indented lines under them. */
function readTitlePage(lines: string[]): {
  info: Partial<ScriptInfo>;
  bodyStart: number;
} {
  let i = 0;
  while (i < lines.length && !lines[i].trim()) i++;
  if (i >= lines.length || !TITLE_KEYS.test(lines[i].trim()))
    return { info: {}, bodyStart: 0 };

  const values: Record<string, string[]> = {};
  let key = '';
  for (; i < lines.length && lines[i].trim(); i++) {
    const m = /^(\S[^:]*):\s*(.*)$/.exec(lines[i]);
    if (m && !/^\s/.test(lines[i])) {
      key = m[1].trim().toLowerCase().replace(/\s+/g, ' ');
      values[key] = m[2].trim() ? [m[2].trim()] : [];
    } else if (key) {
      values[key].push(lines[i].trim());
    }
  }

  // Titles are often written with emphasis marks; the title page adds its own
  const plain = (v: string) => v.replace(/^[*_]+|[*_]+$/g, '').trim();
  const pick = (joiner: string, ...keys: string[]) => {
    const found = keys.map((k) => values[k]).find((v) => v?.length);
    return found ? found.map(plain).filter(Boolean).join(joiner) : undefined;
  };
  const info: Partial<ScriptInfo> = {};
  const title = pick(' ', 'title');
  const author = pick(', ', 'author', 'authors', 'written by');
  const draftDate = pick(' ', 'draft date', 'draftdate', 'date', 'revision');
  const contact = pick('\n', 'contact');
  if (title) info.title = title;
  if (author) info.author = author;
  if (draftDate) info.draftDate = draftDate;
  if (contact) info.contact = contact;
  return { info, bodyStart: i };
}

export function readFountain(source: string): FountainDocument {
  const skipped = { notes: 0, sections: 0, synopses: 0, comments: 0 };
  let text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');

  // Comments (/* */) and notes ([[ ]]) can sit inside a line or span several.
  // An unclosed comment runs to the end of the file.
  text = text.replace(/\/\*[\s\S]*?(\*\/|$)/g, () => {
    skipped.comments++;
    return '';
  });
  text = text.replace(/\[\[[\s\S]*?\]\]/g, () => {
    skipped.notes++;
    return '';
  });

  const lines = text.split('\n');
  const { info, bodyStart } = readTitlePage(lines);
  const blocks: ScriptBlock[] = [];
  let inSpeech = false;

  const add = (type: BlockType, content: string) => {
    const clean = content.trim();
    if (!clean) return;
    blocks.push({
      id: uuidv4(),
      type,
      content: isUppercaseType(type) ? clean.toUpperCase() : clean,
    });
  };

  for (let i = bodyStart; i < lines.length; i++) {
    const line = lines[i].trim();
    const next = (lines[i + 1] ?? '').trim();

    if (!line) {
      inSpeech = false;
      continue;
    }

    // Forced transition, or centred text
    if (line.startsWith('>')) {
      inSpeech = false;
      if (line.endsWith('<')) add(BlockType.ACTION, line.slice(1, -1));
      else add(BlockType.TRANSITION, line.slice(1));
      continue;
    }

    const isHeading = SCENE_HEADING_PATTERN.test(line);

    // Everything under a cue is dialogue until a blank line, capitals or not
    if (inSpeech && !(isHeading && /^\S*\./.test(line))) {
      const spoken = line.replace(/^~/, '');
      const previous = blocks[blocks.length - 1];
      if (/^\(.*\)$/.test(line)) add(BlockType.PARENTHETICAL, line);
      else if (previous?.type === BlockType.DIALOGUE)
        previous.content += ` ${spoken.trim()}`;
      else add(BlockType.DIALOGUE, spoken);
      continue;
    }
    inSpeech = false;

    if (/^={3,}$/.test(line)) continue; // page break
    if (/^#{1,6}(\s|\w)/.test(line)) {
      skipped.sections++;
      continue;
    }
    if (line.startsWith('=')) {
      skipped.synopses++;
      continue;
    }

    if (isHeading || /^\.[^.\s]/.test(line)) {
      const heading = isHeading ? line : line.slice(1);
      add(BlockType.SCENE_HEADING, heading.replace(/\s*#[^#]+#\s*$/, '')); // drop scene numbers
      continue;
    }

    if (line.startsWith('!')) {
      add(BlockType.ACTION, line.slice(1));
      continue;
    }

    if (line.startsWith('@')) {
      add(BlockType.CHARACTER, line.slice(1).replace(/\^\s*$/, ''));
      inSpeech = true;
      continue;
    }

    if (looksLikeTransition(line)) {
      add(BlockType.TRANSITION, line);
      continue;
    }

    const cue = line.replace(/\s*\^\s*$/, ''); // ^ marks dual dialogue
    if (next && looksLikeCharacter(cue)) {
      add(BlockType.CHARACTER, cue);
      inSpeech = true;
      continue;
    }

    if (/^\(.*\)$/.test(line)) {
      add(BlockType.PARENTHETICAL, line);
      continue;
    }

    if (looksLikeShot(line)) {
      add(BlockType.SHOT, line);
      continue;
    }

    add(BlockType.ACTION, line.replace(/^~/, ''));
  }

  return { info, blocks, skipped };
}

export function parseFountain(source: string): ScriptBlock[] {
  return readFountain(source).blocks;
}
