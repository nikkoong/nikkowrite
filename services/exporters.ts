import { BlockType, ScriptBlock, ScriptInfo } from '../types';

/**
 * Export helpers: Fountain text export and print/PDF output.
 *
 * The PDF path builds a paginated HTML document (real page breaks and page
 * numbers, unlike CSS paged-media margin boxes which Chrome/Safari ignore)
 * and prints it via a hidden iframe, avoiding popup blockers.
 */

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// ---------------------------------------------------------------------------
// Fountain export
// ---------------------------------------------------------------------------

export function buildFountain(scriptInfo: ScriptInfo, blocks: ScriptBlock[]): string {
  const titlePage = `Title: ${scriptInfo.title || 'Untitled Screenplay'}
Credit: Written by
Author: ${scriptInfo.author || 'Author Name'}
Draft date: ${scriptInfo.draftDate || new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}

`;

  const body = blocks
    .map(b => {
      if (b.type === BlockType.SCENE_HEADING) return '\n' + b.content.toUpperCase() + '\n';
      if (b.type === BlockType.CHARACTER) return '\n' + b.content.toUpperCase();
      if (b.type === BlockType.DIALOGUE) return b.content;
      if (b.type === BlockType.PARENTHETICAL)
        return '(' + b.content.replace(/^\(|\)$/g, '') + ')';
      if (b.type === BlockType.TRANSITION) return '\n' + b.content.toUpperCase() + '\n';
      return '\n' + b.content;
    })
    .join('\n');

  return titlePage + body;
}

export function sanitizeFilename(title: string): string {
  return (title || 'script').replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
}

export function downloadFountainFile(scriptInfo: ScriptInfo, blocks: ScriptBlock[]): void {
  const text = buildFountain(scriptInfo, blocks);
  const filename = sanitizeFilename(scriptInfo.title);
  const blob = new Blob([text], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.fountain`;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Paginated printable HTML
// ---------------------------------------------------------------------------

// Letter page: 8.5 x 11in. Margins achieved via @page 0.5in + sheet padding,
// leaving a 6in wide x 9in (648pt) tall content area.
const PAGE_HEIGHT_PT = 640; // slight slack below the theoretical 648pt
const FONT_PT = 12;
const LINE_PT = FONT_PT * 1.1; // line-height: 1.1
const CHAR_PT = FONT_PT * 0.6; // Courier advance width

// Characters per line by block type, given the 6in content column
function charsPerLine(type: BlockType): number {
  const widthIn =
    type === BlockType.DIALOGUE
      ? 3 // 1.5in padding each side
      : type === BlockType.PARENTHETICAL
        ? 2 // 2in padding each side
        : 6;
  return Math.floor((widthIn * 72 - 4) / CHAR_PT);
}

export interface PrintableElement {
  html: string;
  lines: number;
  spaceBefore: number;
  spaceAfter: number;
  keepWithNext?: boolean;
}

function makeElement(block: ScriptBlock): PrintableElement | null {
  const content = block.content.trim();
  if (!content) return null;
  const escaped = escapeHtml(content);

  const el = (
    html: string,
    cls: string,
    spaceBefore: number,
    spaceAfter: number,
    opts?: Partial<PrintableElement>
  ): PrintableElement => ({
    html: `<div class="${cls}">${html}</div>\n`,
    lines: Math.max(1, Math.ceil(content.length / charsPerLine(block.type))),
    spaceBefore,
    spaceAfter,
    ...opts,
  });

  switch (block.type) {
    case BlockType.SCENE_HEADING:
      return el(
        escaped,
        'scene',
        24,
        12,
        { keepWithNext: true }
      );
    case BlockType.ACTION:
      return el(escaped, 'action', 12, 12);
    case BlockType.CHARACTER:
      return el(escaped, 'character', 18, 0, { lines: 1 });
    case BlockType.DIALOGUE:
      return el(escaped, 'dialogue', 0, 0);
    case BlockType.PARENTHETICAL:
      return el(
        escaped.startsWith('(') ? escaped : `(${escaped})`,
        'parenthetical',
        0,
        0
      );
    case BlockType.TRANSITION:
      return el(escaped, 'transition', 24, 24);
    case BlockType.SHOT:
      return el(escaped, 'shot', 18, 12);
    default:
      return el(escaped, 'action', 12, 12);
  }
}

/** Split elements into pages honoring estimated heights and margin collapse. */
export function paginateElements(elements: PrintableElement[]): PrintableElement[][] {
  const pages: PrintableElement[][] = [];
  let current: PrintableElement[] = [];
  let used = 0;
  let prevAfter = 0;

  const flush = () => {
    if (current.length > 0) pages.push(current);
    current = [];
    used = 0;
    prevAfter = 0;
  };

  elements.forEach((el, i) => {
    const startGap = current.length === 0 ? el.spaceBefore : Math.max(prevAfter, el.spaceBefore);
    let height = startGap + el.lines * LINE_PT;

    // Keep a scene heading on the same page as the element that follows it
    let keep = 0;
    if (el.keepWithNext && i + 1 < elements.length) {
      const next = elements[i + 1];
      keep += Math.max(el.spaceAfter, next.spaceBefore) + next.lines * LINE_PT;
    }

    if (current.length > 0 && used + height + keep > PAGE_HEIGHT_PT) {
      flush();
      height = el.spaceBefore + el.lines * LINE_PT;
    }

    current.push(el);
    used += height;
    prevAfter = el.spaceAfter;
  });

  flush();
  return pages;
}

export function buildPrintableHtml(scriptInfo: ScriptInfo, blocks: ScriptBlock[]): string {
  const title = scriptInfo.title || 'UNTITLED SCREENPLAY';
  const author = scriptInfo.author || 'Author Name';
  const draftDate =
    scriptInfo.draftDate ||
    new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const safeTitle = escapeHtml(title);
  const safeAuthor = escapeHtml(author);
  const safeDate = escapeHtml(draftDate);

  const elements: PrintableElement[] = [];
  let sceneNumber = 0;
  for (const block of blocks) {
    const el = makeElement(block);
    if (!el) continue;
    if (block.type === BlockType.SCENE_HEADING) {
      sceneNumber++;
      el.html = `<div class="scene"><span class="scene-number-left">${sceneNumber}</span><span class="scene-text">${escapeHtml(block.content.trim())}</span><span class="scene-number">${sceneNumber}</span></div>\n`;
    }
    elements.push(el);
  }

  const pages = paginateElements(elements);

  const pageHtml = pages
    .map(
      (page, idx) => `
<section class="sheet">
  ${idx > 0 ? `<div class="page-num">${idx + 1}.</div>` : ''}
  ${page.map(el => el.html).join('')}
</section>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${safeTitle}</title>
  <style>
    @page { size: letter; margin: 0.5in; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Courier New', Courier, monospace;
      font-size: ${FONT_PT}pt;
      line-height: 1.1;
      background: #555;
    }

    .sheet {
      position: relative;
      width: 8.5in;
      min-height: 11in;
      padding: 0.5in 0.5in 0.5in 1in;
      background: #fff;
      color: #000;
    }
    @media screen {
      .sheet { margin: 0.25in auto; box-shadow: 0 2px 12px rgba(0,0,0,0.5); }
    }
    @media print {
      body { background: #fff; }
      .sheet { width: auto; min-height: 0; margin: 0; box-shadow: none; page-break-after: always; }
      .sheet:last-child { page-break-after: auto; }
    }

    .page-num {
      position: absolute;
      top: 0.05in;
      right: 0.55in;
      font-size: ${FONT_PT}pt;
    }

    /* Title Page */
    .title-page {
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      text-align: center;
      height: 10in;
    }
    .title-page .title {
      font-size: 14pt;
      font-weight: bold;
      text-transform: uppercase;
      text-decoration: underline;
      margin-bottom: 48pt;
    }
    .title-page .written-by { font-size: 12pt; margin-bottom: 12pt; }
    .title-page .author { font-size: 12pt; margin-bottom: 48pt; }
    .title-page .draft-date { font-size: 12pt; }

    /* Script elements - standard screenplay layout */
    .scene {
      text-transform: uppercase;
      font-weight: bold;
      display: flex;
      justify-content: space-between;
    }
    .scene-text { flex: 1; }
    .scene-number, .scene-number-left { font-weight: bold; min-width: 30pt; }
    .scene-number-left { text-align: left; margin-right: 12pt; }
    .scene-number { text-align: right; }
    .action { }
    .character { text-transform: uppercase; padding-left: 2.5in; }
    .dialogue { padding-left: 1.5in; padding-right: 1.5in; }
    .parenthetical { padding-left: 2in; padding-right: 2in; font-style: normal; }
    .transition { text-transform: uppercase; text-align: right; }
    .shot { text-transform: uppercase; font-weight: bold; }
  </style>
</head>
<body>

<!-- Title Page -->
<section class="sheet">
  <div class="title-page">
    <div class="title">${safeTitle.toUpperCase()}</div>
    <div class="written-by">Written by</div>
    <div class="author">${safeAuthor}</div>
    <div class="draft-date">${safeDate}</div>
  </div>
</section>

<!-- Script Content -->
${pageHtml}

</body>
</html>`;
}

/**
 * Print the given HTML document via a hidden iframe. Unlike window.open()
 * with a blob URL this is not blocked by popup blockers, including on iOS.
 */
export function printHtml(html: string): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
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
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      // Give the print dialog time to consume the document before cleanup
      setTimeout(() => iframe.remove(), 60_000);
    }
  };
  document.body.appendChild(iframe);
}

/** Fallback when printing is unavailable: download the HTML file. */
export function downloadHtmlBackup(scriptInfo: ScriptInfo, blocks: ScriptBlock[]): void {
  const html = buildPrintableHtml(scriptInfo, blocks);
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFilename(scriptInfo.title)}-${new Date().toISOString().slice(0, 10)}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
