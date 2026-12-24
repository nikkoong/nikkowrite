import { BlockType, ScriptBlock } from '../types';
import { SCENE_HEADING_PATTERN, characterName } from './screenplayRules';

export interface CharacterStat {
  name: string;
  /** Times they start speaking. */
  speeches: number;
  words: number;
}

export interface SceneStat {
  id: string;
  number: number;
  heading: string;
  /** First line after the heading, as a reminder of what happens. */
  preview: string;
  characters: string[];
}

export interface ScriptStats {
  scenes: SceneStat[];
  characters: CharacterStat[];
  locations: string[];
  words: number;
}

const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** "INT. COFFEE SHOP - NIGHT" -> "COFFEE SHOP". */
export function extractLocation(heading: string): string | null {
  const rest = heading.trim().replace(SCENE_HEADING_PATTERN, '').trim();
  const parts = rest.split(/\s+[-–—]\s+/);
  const loc = parts.length > 1 ? parts.slice(0, -1).join(' - ') : rest;
  return loc.trim() || null;
}

export function scriptStats(blocks: ScriptBlock[]): ScriptStats {
  const scenes: SceneStat[] = [];
  const people = new Map<string, CharacterStat>();
  const locations = new Set<string>();
  let words = 0;
  let speaker: CharacterStat | null = null;

  for (const b of blocks) {
    const text = b.content.trim();
    if (!text || text === '()') continue;
    words += countWords(text);
    const scene = scenes[scenes.length - 1];

    if (b.type === BlockType.SCENE_HEADING) {
      const heading = text.toUpperCase();
      scenes.push({
        id: b.id,
        number: scenes.length + 1,
        heading,
        preview: '',
        characters: [],
      });
      const loc = extractLocation(heading);
      if (loc) locations.add(loc);
      speaker = null;
    } else if (b.type === BlockType.CHARACTER) {
      const name = characterName(text);
      if (!name) continue;
      speaker = people.get(name) ?? { name, speeches: 0, words: 0 };
      speaker.speeches++;
      people.set(name, speaker);
      if (scene && !scene.characters.includes(name)) scene.characters.push(name);
    } else if (b.type === BlockType.DIALOGUE) {
      if (speaker) speaker.words += countWords(text);
    } else if (b.type !== BlockType.PARENTHETICAL) {
      speaker = null;
      if (scene && !scene.preview) scene.preview = text;
    }
  }

  return {
    scenes,
    characters: [...people.values()].sort(
      (a, b) => b.words - a.words || a.name.localeCompare(b.name)
    ),
    locations: [...locations].sort(),
    words,
  };
}

/** Names and headings to offer while typing the line `id`. */
export function suggestionsFor(blocks: ScriptBlock[], id: string): string[] {
  const idx = blocks.findIndex((b) => b.id === id);
  const block = blocks[idx];
  if (!block) return [];
  const typed = block.content.trimStart().toUpperCase();

  if (block.type === BlockType.CHARACTER) {
    // Most recent speakers first; whoever spoke just before the last one leads
    const recent: string[] = [];
    let lastSpeaker = '';
    let sameScene = true;
    for (let i = idx - 1; i >= 0; i--) {
      if (blocks[i].type === BlockType.SCENE_HEADING) sameScene = false;
      if (blocks[i].type !== BlockType.CHARACTER) continue;
      const name = characterName(blocks[i].content);
      if (!name) continue;
      if (!lastSpeaker) {
        lastSpeaker = name;
        if (sameScene) recent.push(`${name} (CONT'D)`);
      }
      if (!recent.includes(name)) recent.push(name);
    }
    for (const b of blocks.slice(idx + 1)) {
      const name = b.type === BlockType.CHARACTER ? characterName(b.content) : '';
      if (name && !recent.includes(name)) recent.push(name);
    }
    const others = recent.filter((n) => characterName(n) !== lastSpeaker);
    const own = recent.filter((n) => characterName(n) === lastSpeaker);
    return [...others.slice(0, 1), ...own, ...others.slice(1)]
      .filter((n) => n.startsWith(typed) && n !== typed)
      .slice(0, 5);
  }

  if (block.type === BlockType.SCENE_HEADING && typed.length >= 3) {
    const seen = new Set<string>();
    for (const b of blocks) {
      if (b.type === BlockType.SCENE_HEADING && b.id !== id)
        seen.add(b.content.trim().toUpperCase());
    }
    return [...seen].filter((h) => h.startsWith(typed) && h !== typed).slice(0, 4);
  }
  return [];
}
