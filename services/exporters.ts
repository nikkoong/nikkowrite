import { BlockType, SavedScript, ScriptBlock, ScriptInfo } from '../types';
import { BOLD, ITALIC, Run, UNDERLINE, layoutScript, layoutTitlePage } from './layout';
import { buildPdf, canEncode } from './pdf';
import {
  PARENTHETICAL_PATTERN,
  SCENE_HEADING_PATTERN,
  looksLikeCharacter,
  looksLikeShot,
  looksLikeTransition,
} from './screenplayRules';

// ---------------------------------------------------------------------------
// Fountain
// ---------------------------------------------------------------------------

/**
 * Plain Fountain where the text speaks for itself, and Fountain's "forced"
 * marks (. @ > !) where it would otherwise be read back as something else.
 */
export function buildFountain(info: ScriptInfo, blocks: ScriptBlock[]): string {
  const head = [`Title: ${info.title.trim() || 'Untitled Screenplay'}`];
  if (info.author.trim())
    head.push('Credit: Written by', `Author: ${info.author.trim()}`);
  if (info.draftDate.trim()) head.push(`Draft date: ${info.draftDate.trim()}`);
  const contact = (info.contact ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (contact.length) head.push('Contact:', ...contact.map((l) => `    ${l}`));

  const lines = blocks.filter((b) => b.content.trim() && b.content.trim() !== '()');
  let body = '';
  let inSpeech = false;

  lines.forEach((b, i) => {
    const text = b.content.trim().replace(/\s*\n\s*/g, ' ');
    const upper = text.toUpperCase();
    const next = lines[i + 1]?.type;
    const spokenNext = next === BlockType.DIALOGUE || next === BlockType.PARENTHETICAL;

    if (
      inSpeech &&
      (b.type === BlockType.DIALOGUE || b.type === BlockType.PARENTHETICAL)
    ) {
      body += b.type === BlockType.DIALOGUE ? `${text}\n` : `${withParens(text)}\n`;
      return;
    }
    inSpeech = false;

    let out: string;
    switch (b.type) {
      case BlockType.SCENE_HEADING:
        out = SCENE_HEADING_PATTERN.test(upper)
          ? upper
          : `.${upper.replace(/^\.+\s*/, '')}`;
        break;
      case BlockType.CHARACTER:
        out =
          spokenNext && looksLikeCharacter(upper) && !looksLikeTransition(upper)
            ? upper
            : `@${upper}`;
        inSpeech = spokenNext;
        break;
      case BlockType.PARENTHETICAL:
        out = withParens(text);
        break;
      case BlockType.TRANSITION:
        out = looksLikeTransition(upper) ? upper : `>${upper}`;
        break;
      case BlockType.SHOT:
        out =
          looksLikeShot(upper) &&
          !looksLikeTransition(upper) &&
          !SCENE_HEADING_PATTERN.test(upper)
            ? upper
            : `!${upper}`;
        break;
      default:
        out = needsForcing(text) ? `!${text}` : text;
    }
    body += `\n${out}\n`;
  });

  return `${head.join('\n')}\n${body}`;
}

const withParens = (text: string) => `(${text.replace(/^\(+/, '').replace(/\)+$/, '')})`;

const needsForcing = (text: string) =>
  /^[.!@>=#~]/.test(text) ||
  SCENE_HEADING_PATTERN.test(text) ||
  PARENTHETICAL_PATTERN.test(text) ||
  looksLikeTransition(text) ||
  looksLikeShot(text);

// ---------------------------------------------------------------------------
// PDF and print
// ---------------------------------------------------------------------------

export interface PrintOptions {
  titlePage: boolean;
  sceneNumbers: boolean;
}

/** The script as a PDF, or null when it uses letters Courier does not have. */
export function scriptToPdf(
  info: ScriptInfo,
  blocks: ScriptBlock[],
  options: PrintOptions
): Uint8Array<ArrayBuffer> | null {
  const everything = [
    info.title,
    info.author,
    info.draftDate,
    info.contact ?? '',
    ...blocks.map((b) => b.content),
  ];
  if (!everything.every((t) => canEncode(t) && canEncode(t.toUpperCase()))) return null;
  return buildPdf(
    options.titlePage ? layoutTitlePage(info) : null,
    layoutScript(blocks),
    {
      title: info.title || 'Untitled Screenplay',
      author: info.author,
      sceneNumbers: options.sceneNumbers,
    }
  );
}

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function runsToHtml(runs: Run[]): string {
  return runs
    .map((r) => {
      let html = escapeHtml(r.text);
      if (r.style & UNDERLINE) html = `<u>${html}</u>`;
      if (r.style & ITALIC) html = `<i>${html}</i>`;
      if (r.style & BOLD) html = `<b>${html}</b>`;
      return html;
    })
    .join('');
}

export function buildPrintableHtml(
  info: ScriptInfo,
  blocks: ScriptBlock[],
  options: PrintOptions
): string {
  const { pages } = layoutScript(blocks);
  const t = layoutTitlePage(info);
  const at = (col: number, row: number, html: string, cls = '') =>
    `<div${cls && ` class="${cls}"`} style="left:${1.5 + col / 10}in;top:${1 + row / 6}in">${html}</div>`;

  const title = `<section>
<div class="mid" style="top:3.5in"><b><u>${t.title.map(escapeHtml).join('<br>')}</u></b>
${t.author ? `<p>Written by</p><p>${escapeHtml(t.author)}</p>` : ''}
${t.draftDate ? `<p style="margin-top:.5in">${escapeHtml(t.draftDate)}</p>` : ''}</div>
<div style="left:1.5in;bottom:1in">${t.contact.map(escapeHtml).join('<br>')}</div>
</section>`;

  const body = pages
    .map((page) => {
      const rows = page.lines.map((line) => {
        let html = at(line.col, line.row, runsToHtml(line.runs));
        if (line.scene && options.sceneNumbers) {
          html +=
            at(-6, line.row, `<b>${line.scene}</b>`) +
            at(63, line.row, `<b>${line.scene}</b>`);
        }
        return html;
      });
      const number =
        page.number > 1 ? `<div style="right:1in;top:.5in">${page.number}.</div>` : '';
      return `<section>${number}${rows.join('\n')}</section>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>${escapeHtml(info.title || 'Untitled Screenplay')}</title>
<style>
@page { size: letter; margin: 0; }
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font: 12pt/12pt 'Courier Prime', 'Courier New', Courier, monospace; color: #000; background: #fff; }
section { position: relative; width: 8.5in; height: 10.98in; overflow: hidden; break-after: page; }
section:last-child { break-after: auto; }
section > div { position: absolute; white-space: pre; }
section > .mid { left: 0; right: 0; text-align: center; line-height: 18pt; }
.mid p { margin-top: 14pt; line-height: 12pt; }
</style>
</head>
<body>
${options.titlePage ? title : ''}
${body}
</body>
</html>`;
}

/** Print through a hidden frame, so no pop-up blocker gets involved. */
export function printHtml(html: string): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.tabIndex = -1;
  Object.assign(iframe.style, {
    position: 'fixed',
    right: '0',
    bottom: '0',
    width: '0',
    height: '0',
    border: '0',
    visibility: 'hidden',
  } satisfies Partial<CSSStyleDeclaration>);

  iframe.srcdoc = html;
  iframe.onload = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    // Give the print dialog time to read the page before it goes away
    setTimeout(() => iframe.remove(), 60_000);
  };
  document.body.appendChild(iframe);
}

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

export function fileNameFor(title: string, extension: string): string {
  const base = title
    .normalize('NFC')
    .replace(/[\\/:*?"<>|\p{C}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+/, '')
    .trim()
    .slice(0, 80);
  return `${base || 'Untitled Screenplay'}.${extension}`;
}

/**
 * Hand a file to the writer: the share sheet on phones and tablets (so it can
 * go to Files, Mail or Messages), a download everywhere else.
 * Resolves to false if they closed the share sheet.
 */
export async function deliverFile(
  data: BlobPart,
  name: string,
  type: string
): Promise<boolean> {
  const file = new File([data], name, { type });
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false;
      // anything else: fall through to a plain download
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return true;
}

// ---------------------------------------------------------------------------
// Backup of everything
// ---------------------------------------------------------------------------

export function buildBackup(scripts: SavedScript[]): string {
  return JSON.stringify({ app: 'nikkoWrite', version: 1, scripts }, null, 1);
}

/** Read a backup file. Throws with a message fit to show if it is not one. */
export function readBackup(text: string): SavedScript[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not a nikkoWrite backup.');
  }
  const scripts = (data as { scripts?: unknown } | null)?.scripts;
  if (!Array.isArray(scripts)) throw new Error('That file is not a nikkoWrite backup.');
  const types = new Set<string>(Object.values(BlockType));
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  return scripts.flatMap((s): SavedScript[] => {
    if (!s || typeof s !== 'object' || !Array.isArray(s.blocks) || !str(s.id)) return [];
    const blocks = (s.blocks as ScriptBlock[])
      .filter((b) => b && str(b.id) && types.has(b.type) && typeof b.content === 'string')
      .map((b) => ({
        id: b.id,
        type: b.type,
        content: b.content,
        ...(b.locked ? { locked: true } : {}),
      }));
    if (blocks.length === 0) return [];
    const info = s.info ?? {};
    return [
      {
        id: s.id,
        info: {
          title: str(info.title),
          author: str(info.author),
          draftDate: str(info.draftDate),
          contact: str(info.contact),
        },
        blocks,
        lastModified: Number(s.lastModified) || Date.now(),
        ...(Number(s.deletedAt) ? { deletedAt: Number(s.deletedAt) } : {}),
        ...(s.characterNotes && typeof s.characterNotes === 'object'
          ? { characterNotes: s.characterNotes }
          : {}),
      },
    ];
  });
}
