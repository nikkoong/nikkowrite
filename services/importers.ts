import { ScriptBlock, ScriptInfo, SavedScript } from '../types';
import { readBackup } from './exporters';
import { readFdx } from './fdx';
import { readFountain } from './fountainParser';

export type Imported =
  | {
      kind: 'script';
      info: Partial<ScriptInfo>;
      blocks: ScriptBlock[];
      note: string | null;
    }
  | { kind: 'backup'; scripts: SavedScript[] };

const MAX_BYTES = 10 * 1024 * 1024;

const list = (items: string[]) =>
  items.length < 2
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/** Read a script or a backup. Throws an Error whose message can be shown. */
export async function importFile(file: File): Promise<Imported> {
  if (file.size > MAX_BYTES) throw new Error(`${file.name} is too large to be a script.`);
  const bytes = new Uint8Array(await file.arrayBuffer());

  let encoding = 'utf-8';
  if (bytes[0] === 0xff && bytes[1] === 0xfe) encoding = 'utf-16le';
  else if (bytes[0] === 0xfe && bytes[1] === 0xff) encoding = 'utf-16be';
  let text: string;
  try {
    text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes); // older Windows text files
  }
  if (text.includes('\u0000') || text.startsWith('%PDF')) {
    throw new Error(
      `${file.name} is not a text file. Import reads Fountain, Final Draft and plain text.`
    );
  }

  const name = file.name.replace(/\.[^.]+$/, '').trim();
  if (/\.json$/i.test(file.name)) return { kind: 'backup', scripts: readBackup(text) };

  if (/\.fdx$/i.test(file.name) || /<FinalDraft[\s>]/.test(text.slice(0, 500))) {
    const { info, blocks } = readFdx(text);
    if (!blocks.length) throw new Error(`${file.name} has no script in it.`);
    return {
      kind: 'script',
      info: { ...info, title: info.title ?? name },
      blocks,
      note: null,
    };
  }

  const { info, blocks, skipped } = readFountain(text);
  if (!blocks.length) throw new Error(`${file.name} has no script in it.`);
  const left = (
    [
      [skipped.notes, 'note', 'notes'],
      [skipped.comments, 'comment', 'comments'],
      [skipped.sections, 'section heading', 'section headings'],
      [skipped.synopses, 'synopsis', 'synopses'],
    ] as const
  )
    .filter(([n]) => n)
    .map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);
  return {
    kind: 'script',
    info: { ...info, title: info.title ?? name },
    blocks,
    note: left.length ? `Left out ${list(left)}, which nikkoWrite does not keep.` : null,
  };
}
