import { BOLD, ITALIC, Layout, Run, TitlePage, UNDERLINE } from './layout';

/**
 * Writes the laid-out script as a PDF. Courier is one of the fonts every PDF
 * reader has built in, so nothing needs embedding and no library is needed.
 * The one limit is its character set (Western European); canEncode() says
 * whether a script fits.
 */

const PAGE_W = 612;
const PAGE_H = 792;
const LEFT = 108; // 1.5 in
const TOP = 72; // 1 in
const CHAR_W = 7.2; // 12 pt Courier
const LINE_H = 12;

// Windows-1252 differs from Unicode only in 0x80-0x9F
const CP1252 =
  '\u20AC\u0000\u201A\u0192\u201E\u2026\u2020\u2021\u02C6\u2030\u0160\u2039\u0152\u0000\u017D\u0000' +
  '\u0000\u2018\u2019\u201C\u201D\u2022\u2013\u2014\u02DC\u2122\u0161\u203A\u0153\u0000\u017E\u0178';

function byteFor(ch: string): number | null {
  const code = ch.codePointAt(0)!;
  if ((code >= 0x20 && code < 0x7f) || (code >= 0xa0 && code <= 0xff)) return code;
  if (code === 9) return 0x20;
  const i = ch === '\u0000' ? -1 : CP1252.indexOf(ch);
  return i >= 0 ? 0x80 + i : null;
}

export function canEncode(text: string): boolean {
  return Array.from(text.normalize('NFC')).every(
    (ch) => ch === '\n' || byteFor(ch) !== null
  );
}

/** A PDF string literal, as Latin-1 characters. */
function literal(text: string): string {
  let out = '(';
  for (const ch of text.normalize('NFC')) {
    const b = byteFor(ch) ?? 0x3f;
    const c = String.fromCharCode(b);
    out += c === '(' || c === ')' || c === '\\' ? `\\${c}` : c;
  }
  return `${out})`;
}

/** Document properties take UTF-16. */
function utf16(text: string): string {
  let hex = 'FEFF';
  for (let i = 0; i < text.length; i++)
    hex += text.charCodeAt(i).toString(16).padStart(4, '0');
  return `<${hex.toUpperCase()}>`;
}

const num = (n: number) => String(Math.round(n * 100) / 100);

function drawRuns(runs: Run[], x: number, y: number): string {
  let out = '';
  for (const run of runs) {
    const font = 1 + (run.style & BOLD ? 1 : 0) + (run.style & ITALIC ? 2 : 0);
    out += `BT /F${font} 12 Tf ${num(x)} ${num(y)} Td ${literal(run.text)} Tj ET\n`;
    const width = Array.from(run.text).length * CHAR_W;
    if (run.style & UNDERLINE) {
      out += `0.6 w ${num(x)} ${num(y - 1.8)} m ${num(x + width)} ${num(y - 1.8)} l S\n`;
    }
    x += width;
  }
  return out;
}

const plain = (text: string, x: number, y: number, style = 0) =>
  drawRuns([{ text, style }], x, y);
const centred = (text: string, y: number, style = 0) =>
  plain(text, (PAGE_W - Array.from(text).length * CHAR_W) / 2, y, style);

function drawTitlePage(t: TitlePage): string {
  let y = PAGE_H - 264;
  let out = '';
  for (const line of t.title) {
    out += centred(line, y, BOLD | UNDERLINE);
    y -= 18;
  }
  if (t.author) {
    y -= 30;
    out += centred('Written by', y);
    y -= 24;
    out += centred(t.author, y);
  }
  if (t.draftDate) out += centred(t.draftDate, y - 48);
  t.contact.forEach((line, i) => {
    out += plain(line, LEFT, 72 + (t.contact.length - 1 - i) * LINE_H);
  });
  return out;
}

export interface PdfOptions {
  title: string;
  author: string;
  sceneNumbers: boolean;
}

export function buildPdf(
  titlePage: TitlePage | null,
  layout: Layout,
  options: PdfOptions
): Uint8Array<ArrayBuffer> {
  const streams: string[] = [];
  if (titlePage) streams.push(drawTitlePage(titlePage));
  for (const page of layout.pages) {
    let out =
      page.number > 1
        ? plain(
            `${page.number}.`,
            PAGE_W - 72 - `${page.number}.`.length * CHAR_W,
            PAGE_H - 45
          )
        : '';
    for (const line of page.lines) {
      const y = PAGE_H - TOP - 10 - line.row * LINE_H;
      out += drawRuns(line.runs, LEFT + line.col * CHAR_W, y);
      if (line.scene && options.sceneNumbers) {
        out += plain(String(line.scene), LEFT - 43.2, y, BOLD);
        out += plain(String(line.scene), PAGE_W - 50, y, BOLD);
      }
    }
    streams.push(out);
  }

  const objects: string[] = [];
  const FIRST_PAGE = 8;
  const pageRefs = streams.map((_, i) => `${FIRST_PAGE + i * 2} 0 R`).join(' ');
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push(`<< /Type /Pages /Kids [${pageRefs}] /Count ${streams.length} >>`);
  for (const name of [
    'Courier',
    'Courier-Bold',
    'Courier-Oblique',
    'Courier-BoldOblique',
  ]) {
    objects.push(
      `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`
    );
  }
  objects.push(
    `<< /Title ${utf16(options.title)} ${options.author ? `/Author ${utf16(options.author)} ` : ''}/Creator (nikkoWrite) >>`
  );
  streams.forEach((stream, i) => {
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> >> /Contents ${FIRST_PAGE + i * 2 + 1} 0 R >>`
    );
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
  });

  let file = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offsets = objects.map((body, i) => {
    const at = file.length;
    file += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  file += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  const bytes = new Uint8Array(file.length);
  for (let i = 0; i < file.length; i++) bytes[i] = file.charCodeAt(i);
  return bytes;
}
