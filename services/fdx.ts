import { v4 as uuidv4 } from 'uuid';
import { BlockType, ScriptBlock, ScriptInfo } from '../types';
import { isUppercaseType } from './screenplayRules';
import { BOLD, ITALIC, UNDERLINE, parseEmphasis } from './layout';

/** Final Draft's .fdx format, which is XML with one Paragraph per line. */

const TO_FDX: Record<BlockType, string> = {
  [BlockType.SCENE_HEADING]: 'Scene Heading',
  [BlockType.ACTION]: 'Action',
  [BlockType.CHARACTER]: 'Character',
  [BlockType.DIALOGUE]: 'Dialogue',
  [BlockType.PARENTHETICAL]: 'Parenthetical',
  [BlockType.TRANSITION]: 'Transition',
  [BlockType.SHOT]: 'Shot',
};

const FROM_FDX: Record<string, BlockType> = Object.fromEntries(
  Object.entries(TO_FDX).map(([ours, theirs]) => [
    theirs.toLowerCase(),
    ours as BlockType,
  ])
);

const escapeXml = (text: string) =>
  text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '') // eslint-disable-line no-control-regex
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

const unescapeXml = (text: string) =>
  text.replace(/&(#x?[0-9a-f]+|\w+);/gi, (whole, name: string) => {
    if (name[0] !== '#') return ENTITIES[name] ?? whole;
    const code = /^#x/i.test(name)
      ? parseInt(name.slice(2), 16)
      : parseInt(name.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });

const paragraph = (type: string, content: string, attrs = '') => {
  const texts = parseEmphasis(content).map((run) => {
    const style = [
      run.style & BOLD && 'Bold',
      run.style & ITALIC && 'Italic',
      run.style & UNDERLINE && 'Underline',
    ]
      .filter(Boolean)
      .join('+');
    return `<Text${style ? ` Style="${style}"` : ''}>${escapeXml(run.text)}</Text>`;
  });
  return `    <Paragraph${attrs} Type="${type}">${texts.join('')}</Paragraph>`;
};

export function buildFdx(info: ScriptInfo, blocks: ScriptBlock[]): string {
  const body = blocks
    .filter((b) => b.content.trim() && b.content.trim() !== '()')
    .map((b) => {
      const text = b.content.trim();
      return paragraph(
        TO_FDX[b.type],
        isUppercaseType(b.type) ? text.toUpperCase() : text
      );
    });
  const title = [
    paragraph('Action', info.title, ' Alignment="Center"'),
    ...(info.author
      ? ['Written by', info.author].map((t) =>
          paragraph('Action', t, ' Alignment="Center"')
        )
      : []),
    ...(info.draftDate
      ? [paragraph('Action', info.draftDate, ' Alignment="Center"')]
      : []),
    ...(info.contact ?? '')
      .split('\n')
      .filter((l) => l.trim())
      .map((l) => paragraph('Action', l.trim())),
  ];
  return `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>
<FinalDraft DocumentType="Script" Template="No" Version="5">
  <Content>
${body.join('\n')}
  </Content>
  <TitlePage>
    <Content>
${title.join('\n')}
    </Content>
  </TitlePage>
</FinalDraft>
`;
}

export function readFdx(xml: string): {
  info: Partial<ScriptInfo>;
  blocks: ScriptBlock[];
} {
  if (!/<FinalDraft[\s>]/.test(xml))
    throw new Error('That file is not a Final Draft script.');
  const [script, titlePage = ''] = xml.split(/<TitlePage[\s>]/);

  const paragraphs = (source: string) =>
    [...source.matchAll(/<Paragraph\b([^>]*?)(?:\/>|>([\s\S]*?)<\/Paragraph>)/g)].map(
      (m) => ({
        type: /\bType="([^"]*)"/.exec(m[1])?.[1].toLowerCase() ?? '',
        text: [...(m[2] ?? '').matchAll(/<Text\b[^>]*?>([\s\S]*?)<\/Text>/g)]
          .map((t) => unescapeXml(t[1]))
          .join('')
          .replace(/\s+/g, ' ')
          .trim(),
      })
    );

  const blocks = paragraphs(script)
    .filter((p) => p.text)
    .map((p): ScriptBlock => {
      const type = FROM_FDX[p.type] ?? BlockType.ACTION;
      return {
        id: uuidv4(),
        type,
        content: isUppercaseType(type) ? p.text.toUpperCase() : p.text,
      };
    });

  const lines = paragraphs(titlePage)
    .map((p) => p.text)
    .filter(Boolean);
  const info: Partial<ScriptInfo> = {};
  if (lines[0]) info.title = lines[0];
  const by = lines.findIndex((l) => /^(written |screenplay )?by$/i.test(l));
  if (by > 0 && lines[by + 1]) info.author = lines[by + 1];
  return { info, blocks };
}
