import { describe, it, expect, beforeEach } from 'vitest';
import {
  BLOCK_TYPE_LESSONS,
  hasSeenLesson,
  markLessonSeen,
  MinimalStorage,
} from './lessons';
import { BlockType } from '../types';

function fakeStorage(): MinimalStorage {
  const data: Record<string, string> = {};
  return {
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

describe('lesson tracker', () => {
  let storage: MinimalStorage;
  beforeEach(() => {
    storage = fakeStorage();
  });

  it('has copy for every block type', () => {
    for (const type of Object.values(BlockType)) {
      expect(BLOCK_TYPE_LESSONS[type].length).toBeGreaterThan(10);
    }
  });

  it('reports unseen by default', () => {
    expect(hasSeenLesson(storage, BlockType.CHARACTER)).toBe(false);
  });

  it('marks seen and persists per type', () => {
    markLessonSeen(storage, BlockType.CHARACTER);
    expect(hasSeenLesson(storage, BlockType.CHARACTER)).toBe(true);
    expect(hasSeenLesson(storage, BlockType.DIALOGUE)).toBe(false);
  });

  it('tolerates corrupted stored data', () => {
    storage.setItem('nikkowrite_lessons_seen', '{not json');
    expect(hasSeenLesson(storage, BlockType.CHARACTER)).toBe(false);
    markLessonSeen(storage, BlockType.CHARACTER); // repairs the key
    expect(hasSeenLesson(storage, BlockType.CHARACTER)).toBe(true);
  });
});
