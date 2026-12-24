import { describe, it, expect } from 'vitest';
import {
  LibraryState,
  canRedo,
  canUndo,
  createScript,
  initLibrary,
  libraryReducer,
  mergeScripts,
  uniqueTitle,
} from './library';
import { BlockType, SavedScript } from '../types';

const script = (
  id: string,
  text: string,
  lastModified = 1,
  extra: Partial<SavedScript> = {}
): SavedScript => ({
  id,
  info: { title: id.toUpperCase(), author: '', draftDate: '' },
  blocks: [{ id: `${id}1`, type: BlockType.ACTION, content: text }],
  lastModified,
  ...extra,
});
const blank = () => createScript();
const start = (...scripts: SavedScript[]) =>
  initLibrary(scripts, null, [], 1000, blank());
const textOf = (s: LibraryState, id: string) =>
  s.scripts.find((x) => x.id === id)?.blocks[0].content;
const type = (s: LibraryState, content: string, now: number, typingIn = 'x') => {
  const blocks = [{ ...s.scripts.find((x) => x.id === s.currentId)!.blocks[0], content }];
  return libraryReducer(s, {
    type: 'edit',
    blocks,
    focusId: blocks[0].id,
    now,
    typingIn,
  });
};

describe('opening and creating', () => {
  it('starts with a blank script, or the most recent one', () => {
    expect(start().scripts).toHaveLength(1);
    expect(start(script('a', 'A', 1), script('b', 'B', 5)).currentId).toBe('b');
  });

  it('leaves the open script alone when a new one is added', () => {
    // Regression: New used to blank whatever was open
    let s = start(script('a', 'My work'));
    s = libraryReducer(s, { type: 'add', script: createScript() });
    expect(s.currentId).not.toBe('a');
    expect(textOf(s, 'a')).toBe('My work');
    s = type(s, 'new text', 5000);
    expect(textOf(s, 'a')).toBe('My work');
  });

  it('numbers repeated titles', () => {
    expect(uniqueTitle('a', [script('a', '')])).toBe('a 2');
    expect(uniqueTitle('a', [script('a', '', 1, { deletedAt: 5 })])).toBe('a');
  });
});

describe('undo', () => {
  it('joins quick typing into one step and keeps a history per script', () => {
    let s = start(script('a', ''), script('b', 'B', 0));
    s = type(s, 'h', 1000);
    s = type(s, 'hi', 1200);
    s = type(s, 'hi there', 9000);
    s = libraryReducer(s, { type: 'undo', now: 9100 });
    expect(textOf(s, 'a')).toBe('hi');
    s = libraryReducer(s, { type: 'open', id: 'b' });
    expect(canUndo(s)).toBe(false);
    s = libraryReducer(s, { type: 'open', id: 'a' });
    s = libraryReducer(s, { type: 'undo', now: 9200 });
    expect(textOf(s, 'a')).toBe('');
    expect(canUndo(s)).toBe(false);
    s = libraryReducer(s, { type: 'redo', now: 9300 });
    expect(textOf(s, 'a')).toBe('hi');
    expect(canRedo(s)).toBe(true);
  });
});

describe('deleting', () => {
  it('moves to the bin, opens another script, and comes back', () => {
    let s = start(script('a', 'A', 5), script('b', 'B', 1));
    s = libraryReducer(s, { type: 'trash', id: 'a', now: 50, blank: blank() });
    expect(s.currentId).toBe('b');
    expect(textOf(s, 'a')).toBe('A');
    s = libraryReducer(s, { type: 'untrash', id: 'a', now: 60 });
    expect(s.scripts.find((x) => x.id === 'a')?.deletedAt).toBeUndefined();
  });

  it('always leaves something open', () => {
    const s = libraryReducer(start(script('a', 'A')), {
      type: 'trash',
      id: 'a',
      now: 50,
      blank: blank(),
    });
    expect(s.scripts.find((x) => x.id === s.currentId)?.deletedAt).toBeUndefined();
    expect(s.scripts).toHaveLength(2);
  });

  it('clears the bin after thirty days', () => {
    const day = 86_400_000;
    const s = initLibrary(
      [script('a', 'A', 1, { deletedAt: day }), script('b', 'B')],
      'b',
      [],
      40 * day,
      blank()
    );
    expect(s.scripts.map((x) => x.id)).toEqual(['b']);
    expect(s.purged).toEqual(['a']);
  });
});

describe('two tabs', () => {
  it('keeps the newer copy of each script and honours deletions', () => {
    const merged = mergeScripts(
      [script('a', 'mine', 5), script('b', 'mine', 1), script('x', 'gone')],
      [script('a', 'theirs', 3), script('b', 'theirs', 2), script('c', 'theirs')],
      ['x']
    );
    expect(merged.map((s) => [s.id, s.blocks[0].content])).toEqual([
      ['a', 'mine'],
      ['b', 'theirs'],
      ['c', 'theirs'],
    ]);
  });

  it('does not count a sync as an edit', () => {
    const s = start(script('a', 'A'));
    const synced = libraryReducer(s, {
      type: 'sync',
      scripts: [script('a', 'newer', 9)],
      purged: [],
      blank: blank(),
    });
    expect(textOf(synced, 'a')).toBe('newer');
    expect(synced.revision).toBe(s.revision);
    expect(canUndo(synced)).toBe(false);
  });
});

describe('restoring a backup', () => {
  it('never replaces what is already there', () => {
    let s = start(script('a', 'current'), script('b', 'same'));
    s = libraryReducer(s, {
      type: 'restore',
      scripts: [script('a', 'old'), script('b', 'same'), script('c', 'extra')],
    });
    expect(s.scripts.map((x) => x.info.title)).toEqual(['A', 'B', 'A (backup)', 'C']);
    expect(textOf(s, 'a')).toBe('current');
  });
});
