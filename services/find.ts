import { ScriptBlock } from '../types';

export interface Match {
  id: string;
  start: number;
  end: number;
}

const pattern = (query: string, flags: string) =>
  new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags);

export function findMatches(blocks: ScriptBlock[], query: string): Match[] {
  if (!query) return [];
  const re = pattern(query, 'giu');
  return blocks.flatMap((b) =>
    [...b.content.matchAll(re)].map((m) => ({
      id: b.id,
      start: m.index,
      end: m.index + m[0].length,
    }))
  );
}

/** Replace every match, or only `only`. Lines without one keep their identity. */
export function replaceMatches(
  blocks: ScriptBlock[],
  query: string,
  replacement: string,
  only?: Match
): ScriptBlock[] {
  if (!query) return blocks;
  if (only) {
    return blocks.map((b) =>
      b.id === only.id
        ? {
            ...b,
            content:
              b.content.slice(0, only.start) + replacement + b.content.slice(only.end),
          }
        : b
    );
  }
  const re = pattern(query, 'giu');
  return blocks.map((b) => {
    const content = b.content.replace(re, () => replacement);
    return content === b.content ? b : { ...b, content };
  });
}
