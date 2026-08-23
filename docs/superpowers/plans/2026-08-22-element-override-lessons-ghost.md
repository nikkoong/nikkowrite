# Usability Batch: Element Override, Micro-Lessons, Ghost Autocomplete — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make auto-formatting correctable and teachable: writers can manually set any block's element type, learn format via one-time tooltips, and accept character/scene completions inline with Tab.

**Architecture:** A `locked` flag on `ScriptBlock` makes manual overrides stick until the text is edited again. Pure logic (override/unlock helpers, ghost-completion computation, lesson tracking with injected storage) lives in tested service modules; `BlockInput` gains a tappable type badge, an append-and-select ghost completion, and a dismissible lesson tooltip; `Editor` wires the handlers through its existing history system.

**Tech Stack:** React 19, TypeScript (strict), Vitest, Tailwind 3 (built), localStorage. **No new runtime dependencies.**

## Global Constraints

- Local-only: no backend, no accounts, no AI APIs (spec: docs/superpowers/specs/2026-08-22-usability-roadmap-design.md)
- TypeScript strict must pass: `npx tsc --noEmit`
- All tests pass: `npm test`; lint clean: `npm run lint`; build passes: `npm run build`
- No dynamic Tailwind class interpolation (`opacity-${x}`) — use full literal class strings
- No emojis anywhere in code/UI copy (locked indicator uses text, not emoji)
- Every user-visible change works with touch (mobile-first) and mouse/keyboard (desktop)

---

### Task 1: Data model + block override helpers

**Files:**
- Modify: `types.ts`
- Create: `services/blocks.ts`
- Test: `services/blocks.test.ts`

**Interfaces:**
- Consumes: `ScriptBlock`, `BlockType`, `isUppercaseType` (existing)
- Produces: `ScriptBlock.locked?: boolean`; `withTypeOverride(blocks: ScriptBlock[], id: string, type: BlockType): ScriptBlock[]`; `withEditedContent(blocks: ScriptBlock[], id: string, content: string): ScriptBlock[]` — Tasks 5-6 call these

- [ ] **Step 1: Write the failing test**

Create `services/blocks.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { withTypeOverride, withEditedContent } from './blocks';
import { BlockType, ScriptBlock } from '../types';

const b = (id: string, type: BlockType, content: string, locked?: boolean): ScriptBlock => ({
  id,
  type,
  content,
  ...(locked !== undefined ? { locked } : {}),
});

describe('withTypeOverride', () => {
  it('sets the type and locks the block', () => {
    const blocks = [b('1', BlockType.ACTION, 'MONTAGE of the city')];
    const result = withTypeOverride(blocks, '1', BlockType.SHOT);
    expect(result[0].type).toBe(BlockType.SHOT);
    expect(result[0].locked).toBe(true);
  });

  it('uppercases content when the new type renders uppercase', () => {
    const blocks = [b('1', BlockType.ACTION, 'maya chen')];
    const result = withTypeOverride(blocks, '1', BlockType.CHARACTER);
    expect(result[0].content).toBe('MAYA CHEN');
  });

  it('leaves content alone when switching to dialogue', () => {
    const blocks = [b('1', BlockType.ACTION, 'some words')];
    const result = withTypeOverride(blocks, '1', BlockType.DIALOGUE);
    expect(result[0].content).toBe('some words');
  });

  it('does not mutate or affect other blocks', () => {
    const blocks = [b('1', BlockType.ACTION, 'a'), b('2', BlockType.ACTION, 'b', true)];
    const result = withTypeOverride(blocks, '1', BlockType.TRANSITION);
    expect(result[1]).toEqual(b('2', BlockType.ACTION, 'b', true));
    expect(blocks[0].type).toBe(BlockType.ACTION);
  });
});

describe('withEditedContent', () => {
  it('updates content and clears the lock', () => {
    const blocks = [b('1', BlockType.SHOT, 'ANGLE ON', true)];
    const result = withEditedContent(blocks, '1', 'ANGLE ON the room');
    expect(result[0].content).toBe('ANGLE ON the room');
    expect(result[0].locked).toBe(false);
  });

  it('clears the lock even when content is unchanged', () => {
    const blocks = [b('1', BlockType.SHOT, 'X', true)];
    const result = withEditedContent(blocks, '1', 'X');
    expect(result[0].locked).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run services/blocks.test.ts`
Expected: FAIL — cannot find module './blocks'

- [ ] **Step 3: Implement**

Add to `types.ts`, inside `ScriptBlock`:

```typescript
export interface ScriptBlock {
  id: string;
  type: BlockType;
  content: string;
  /**
   * True when the writer manually set this element type.
   * Locked blocks skip auto-detection until their content is edited again.
   */
  locked?: boolean;
}
```

Create `services/blocks.ts`:

```typescript
import { BlockType, ScriptBlock } from '../types';
import { isUppercaseType } from './screenplayRules';

/** Manually set a block's element type and lock it against auto-detection. */
export function withTypeOverride(
  blocks: ScriptBlock[],
  id: string,
  type: BlockType
): ScriptBlock[] {
  return blocks.map(b =>
    b.id === id
      ? {
          ...b,
          type,
          locked: true,
          content: isUppercaseType(type) ? b.content.toUpperCase() : b.content,
        }
      : b
  );
}

/** Record an edit to a block; editing always unlocks auto-detection again. */
export function withEditedContent(
  blocks: ScriptBlock[],
  id: string,
  content: string
): ScriptBlock[] {
  return blocks.map(b => (b.id === id ? { ...b, content, locked: false } : b));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run services/blocks.test.ts`
Expected: PASS (all cases)

- [ ] **Step 5: Commit**

```bash
git add types.ts services/blocks.ts services/blocks.test.ts
git commit -m "feat: locked flag + element override helpers"
```

---

### Task 2: Ghost completion helper

**Files:**
- Modify: `services/screenplayRules.ts` (append at end)
- Test: `services/screenplayRules.test.ts` (add describe block)

**Interfaces:**
- Produces: `computeGhostCompletion(content: string, candidates: string[]): string | null` — returns only the missing suffix of the best candidate, or null; Task 6 consumes this

- [ ] **Step 1: Write the failing test**

Append to `services/screenplayRules.test.ts` (add `computeGhostCompletion` to the existing import):

```typescript
import { detectBlockType, looksLikeCharacter, computeGhostCompletion } from './screenplayRules';

describe('computeGhostCompletion', () => {
  const candidates = ['MAYA', 'MAYA CHEN', 'MOM', 'INT. COFFEE SHOP - DAY'];

  it('returns the suffix of the first matching candidate', () => {
    expect(computeGhostCompletion('MA', candidates)).toBe('YA');
  });

  it('returns null when typed text already equals a full candidate', () => {
    expect(computeGhostCompletion('MAYA', candidates)).toBeNull();
  });

  it('completes scene headings', () => {
    expect(computeGhostCompletion('INT. COF', candidates)).toBe('FEE SHOP - DAY');
  });

  it('is case-insensitive on the typed content', () => {
    expect(computeGhostCompletion('ma', candidates)).toBe('YA');
  });

  it('returns null for empty input or no match', () => {
    expect(computeGhostCompletion('', candidates)).toBeNull();
    expect(computeGhostCompletion('ZZZ', candidates)).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run services/screenplayRules.test.ts`
Expected: FAIL — no export named computeGhostCompletion

- [ ] **Step 3: Implement**

Append to `services/screenplayRules.ts`:

```typescript
/**
 * Best inline completion for the typed content, or null.
 * Candidates are tried in order; the first one that starts with the typed
 * text (and is longer than it) wins. Returns only the missing suffix.
 */
export function computeGhostCompletion(
  content: string,
  candidates: string[]
): string | null {
  if (!content.trim()) return null;
  const upper = content.toUpperCase();
  const match = candidates.find(c => {
    const cUpper = c.toUpperCase();
    return cUpper.startsWith(upper) && cUpper !== upper;
  });
  return match ? match.toUpperCase().slice(upper.length) : null;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run services/screenplayRules.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add services/screenplayRules.ts services/screenplayRules.test.ts
git commit -m "feat: ghost completion computation"
```

---

### Task 3: Micro-lesson tracker service

**Files:**
- Create: `services/lessons.ts`
- Test: `services/lessons.test.ts`

**Interfaces:**
- Produces: `BLOCK_TYPE_LESSONS: Record<BlockType, string>`; `hasSeenLesson(storage: MinimalStorage, type: BlockType): boolean`; `markLessonSeen(storage: MinimalStorage, type: BlockType): void`; `type MinimalStorage = Pick<Storage, 'getItem' | 'setItem'>` — callers pass `window.localStorage`; tests pass a fake. Task 7 consumes these.

- [ ] **Step 1: Write the failing test**

Create `services/lessons.test.ts`:

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import {
  BLOCK_TYPE_LESSONS,
  hasSeenLesson,
  markLessonSeen,
  MinimalStorage,
} from './lessons';
import { BlockType } from '../types';

function fakeStorage(): MinimalStorage {
  let data: Record<string, string> = {};
  return {
    getItem: key => data[key] ?? null,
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run services/lessons.test.ts`
Expected: FAIL — cannot find module './lessons'

- [ ] **Step 3: Implement**

Create `services/lessons.ts`:

```typescript
import { BlockType } from '../types';

export type MinimalStorage = Pick<Storage, 'getItem' | 'setItem'>;

const KEY = 'nikkowrite_lessons_seen';

/** One-line format explanations shown once per element type, per browser. */
export const BLOCK_TYPE_LESSONS: Record<BlockType, string> = {
  [BlockType.SCENE_HEADING]:
    'Scene headings start a new location: INT. or EXT., the place, then time of day.',
  [BlockType.ACTION]:
    'Action lines describe what we see and hear, written in present tense.',
  [BlockType.CHARACTER]: 'A name in ALL CAPS introduces who is speaking.',
  [BlockType.DIALOGUE]: 'Dialogue is what the character says, out loud.',
  [BlockType.PARENTHETICAL]:
    'Parentheticals are short acting directions under a character cue.',
  [BlockType.TRANSITION]:
    'Transitions like CUT TO: move us between scenes or moments.',
  [BlockType.SHOT]: 'Shots are camera directions like ANGLE ON or CLOSE UP.',
};

function readSeen(storage: MinimalStorage): Set<string> {
  try {
    const raw = storage.getItem(KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return new Set(parsed.filter((x): x is string => typeof x === 'string'));
      }
    }
  } catch {
    // corrupted data: treat as empty and repair on next write
  }
  return new Set();
}

export function hasSeenLesson(storage: MinimalStorage, type: BlockType): boolean {
  return readSeen(storage).has(type);
}

export function markLessonSeen(storage: MinimalStorage, type: BlockType): void {
  const seen = readSeen(storage);
  seen.add(type);
  storage.setItem(KEY, JSON.stringify(Array.from(seen)));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run services/lessons.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add services/lessons.ts services/lessons.test.ts
git commit -m "feat: micro-lesson tracker service"
```

---

### Task 4: Element type labels + picker component

**Files:**
- Modify: `services/screenplayRules.ts` (append `BLOCK_TYPE_LABELS`)
- Create: `components/ElementTypePicker.tsx`

**Interfaces:**
- Consumes: `BlockType`
- Produces: `BLOCK_TYPE_LABELS: Record<BlockType, string>`; `ElementTypePicker({ currentType: BlockType; onSelect: (type: BlockType) => void; onClose: () => void })` — Task 5 consumes both

- [ ] **Step 1: Add labels to screenplayRules.ts**

Append:

```typescript
/** Human-readable names for each element type. */
export const BLOCK_TYPE_LABELS: Record<BlockType, string> = {
  [BlockType.SCENE_HEADING]: 'Scene Heading',
  [BlockType.ACTION]: 'Action',
  [BlockType.CHARACTER]: 'Character',
  [BlockType.DIALOGUE]: 'Dialogue',
  [BlockType.PARENTHETICAL]: 'Parenthetical',
  [BlockType.TRANSITION]: 'Transition',
  [BlockType.SHOT]: 'Shot',
};
```

- [ ] **Step 2: Create components/ElementTypePicker.tsx**

```tsx
import React, { useEffect } from 'react';
import { BlockType } from '../types';
import { BLOCK_TYPE_LABELS } from '../services/screenplayRules';

const EXAMPLES: Partial<Record<BlockType, string>> = {
  [BlockType.SCENE_HEADING]: 'INT. HOME - NIGHT',
  [BlockType.ACTION]: 'The door creaks open.',
  [BlockType.CHARACTER]: 'MAYA',
  [BlockType.DIALOGUE]: "I'm right behind you.",
  [BlockType.PARENTHETICAL]: '(quietly)',
  [BlockType.TRANSITION]: 'CUT TO:',
  [BlockType.SHOT]: 'CLOSE UP',
};

interface ElementTypePickerProps {
  currentType: BlockType;
  onSelect: (type: BlockType) => void;
  onClose: () => void;
}

/**
 * Popover letting the writer manually set the current block's element type.
 * Rendered inside the block container, anchored to its top-left corner.
 */
const ElementTypePicker: React.FC<ElementTypePickerProps> = ({
  currentType,
  onSelect,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const types = Object.values(BlockType);

  return (
    <>
      {/* Invisible backdrop closes the picker on any outside tap */}
      <button
        type="button"
        aria-label="Close element type picker"
        onClick={onClose}
        className="fixed inset-0 z-30 cursor-default bg-transparent"
        tabIndex={-1}
      />
      <div
        role="menu"
        aria-label="Element type"
        className="absolute left-0 top-6 z-40 w-64 max-w-[85vw] bg-neutral-800 border border-neutral-700 rounded-xl shadow-xl overflow-hidden"
      >
        <div className="px-3 py-2 text-[10px] uppercase font-bold text-neutral-500 border-b border-neutral-700">
          Element type
        </div>
        {types.map(type => (
          <button
            key={type}
            role="menuitemradio"
            aria-checked={type === currentType}
            onClick={() => onSelect(type)}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors border-b border-neutral-700/50 last:border-b-0 ${
              type === currentType
                ? 'bg-purple-900/40'
                : 'hover:bg-neutral-700 active:bg-neutral-600'
            }`}
          >
            <span
              className={`text-sm ${type === currentType ? 'text-purple-200 font-medium' : 'text-neutral-200'}`}
            >
              {BLOCK_TYPE_LABELS[type]}
              {EXAMPLES[type] && (
                <span className="block text-[11px] text-neutral-500 font-mono truncate">
                  {EXAMPLES[type]}
                </span>
              )}
            </span>
            {type === currentType && (
              <span className="text-[10px] uppercase text-purple-400 flex-shrink-0">
                Current
              </span>
            )}
          </button>
        ))}
      </div>
    </>
  );
};

export default ElementTypePicker;
```

- [ ] **Step 3: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: both pass

- [ ] **Step 4: Commit**

```bash
git add services/screenplayRules.ts components/ElementTypePicker.tsx
git commit -m "feat: element type picker component"
```

---

### Task 5: Wire override into BlockInput and Editor

**Files:**
- Modify: `components/BlockInput.tsx`
- Modify: `components/Editor.tsx`

**Interfaces:**
- Consumes: `withTypeOverride`, `withEditedContent` (Task 1), `BLOCK_TYPE_LABELS` + `ElementTypePicker` (Task 4)
- Produces: `BlockInputProps.onTypeOverride?: (id: string, type: BlockType) => void`; `Editor.handleTypeOverride` — history-committed override

- [ ] **Step 1: Update BlockInput.tsx**

Change the React import to include `useState`:

```typescript
import React, { useEffect, useRef, useState } from 'react';
```

Add imports:

```typescript
import { BLOCK_TYPE_LABELS } from '../services/screenplayRules';
import ElementTypePicker from './ElementTypePicker';
```

Extend props interface (after `onPasteLines?: ...`):

```typescript
  onTypeOverride?: (id: string, type: BlockType) => void;
```

Destructure `onTypeOverride` in the component signature and add local state next to `textareaRef`:

```typescript
  const [pickerOpen, setPickerOpen] = useState(false);
```

Close the picker when the block loses active status (add after the focus effect):

```typescript
  useEffect(() => {
    if (!isActive) setPickerOpen(false);
  }, [isActive]);
```

Replace the gutter indicator `<div>` at the bottom of the JSX with:

```tsx
      {/* Visual Gutter/Type Indicator - tap to change element type */}
      <button
        type="button"
        onClick={() => onTypeOverride && setPickerOpen(v => !v)}
        disabled={!onTypeOverride}
        aria-label={
          onTypeOverride
            ? `Change element type, currently ${BLOCK_TYPE_LABELS[block.type]}${block.locked ? ', manually set' : ''}`
            : `Element type: ${BLOCK_TYPE_LABELS[block.type]}`
        }
        title={
          block.locked
            ? `${BLOCK_TYPE_LABELS[block.type]} (set manually)`
            : `${BLOCK_TYPE_LABELS[block.type]} - tap to change`
        }
        className={`absolute left-1 top-2 text-[10px] uppercase font-sans font-medium tracking-tight select-none transition-opacity ${
          pickerOpen ? 'opacity-100' : 'opacity-0 group-focus-within:opacity-60'
        } ${block.locked ? 'text-amber-500 dark:text-amber-400' : 'text-purple-500 dark:text-purple-400'}`}
      >
        {block.type.substring(0, 3)}
        {block.locked ? '*' : ''}
      </button>

      {pickerOpen && onTypeOverride && (
        <ElementTypePicker
          currentType={block.type}
          onSelect={type => {
            setPickerOpen(false);
            onTypeOverride(block.id, type);
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
```

- [ ] **Step 2: Update Editor.tsx**

Add import:

```typescript
import { withTypeOverride, withEditedContent } from '../services/blocks';
```

Route edits through the unlock helper - replace the body of `updateBlock`:

```typescript
  const updateBlock = useCallback(
    (id: string, content: string) => {
      const updated = withEditedContent(blocks, id, content);
      setBlocks(updated);
      commitHistory(updated, id);
    },
    [blocks, setBlocks, commitHistory]
  );
```

Skip re-detection for locked blocks - in `handleKeyDown`, change:

```typescript
      const detectedType = detectBlockType(currentBlock.content);
```

to:

```typescript
      const detectedType =
        currentBlock.locked ? null : detectBlockType(currentBlock.content);
```

Add the override handler (next to `handleSuggestionSelect`):

```typescript
  // Manual element override: sets the type and locks it against auto-detection.
  // The lock clears automatically the next time the block's text is edited.
  const handleTypeOverride = useCallback(
    (blockId: string, type: BlockType) => {
      const updated = withTypeOverride(blocks, blockId, type);
      commitChange(updated);
      setActiveBlockId(blockId);
    },
    [blocks, commitChange]
  );
```

Pass the prop inside the `BlockInput` render loop:

```tsx
              onTypeOverride={handleTypeOverride}
```

- [ ] **Step 3: Verify everything**

Run: `npx tsc --noEmit && npm test && npm run lint`
Expected: all clean

- [ ] **Step 4: Browser smoke test**

Serve (`npx vite preview --port 4173 &`) and use agent-browser:
1. Type `MONTAGE of the city.` into a block, press Enter - confirm it becomes a SHOT (pre-existing behavior).
2. Tap/click the `SHO` gutter badge - picker appears listing all 7 elements.
3. Choose Action - badge shows `ACT*` in amber; press Enter - block stays ACTION (no re-detection).
4. Type more text into the same block, press Enter - a new block appears and the original remains ACTION.
5. Open the picker again and press Escape - picker closes.

- [ ] **Step 5: Commit**

```bash
git add components/BlockInput.tsx components/Editor.tsx
git commit -m "feat: manual element override with lock-until-edit"
```

---

### Task 6: Ghost autocomplete in BlockInput

**Files:**
- Modify: `components/BlockInput.tsx`

**Interfaces:**
- Consumes: `computeGhostCompletion` (Task 2), existing `suggestions` prop (top candidate drives the ghost; tap chips remain for touch users)
- Produces: Tab accepts completion; Escape/Backspace/Delete/arrows dismiss; typing naturally consumes it

- [ ] **Step 1: Add ghost state and effects**

Update the screenplayRules import to:

```typescript
import { computeGhostCompletion, isUppercaseType } from '../services/screenplayRules';
```

Add state next to `pickerOpen`:

```typescript
  const [ghost, setGhost] = useState<string | null>(null);
```

Compute the ghost when content or suggestions change while active:

```typescript
  // Inline ghost completion: derived from the top suggestion candidate.
  useEffect(() => {
    if (!isActive) {
      setGhost(null);
      return;
    }
    setGhost(computeGhostCompletion(block.content, suggestions));
  }, [isActive, block.content, suggestions]);
```

Apply the ghost into the textarea as selected text (append-and-select - real text, so centered/monospace layout needs no pixel math):

```typescript
  // Reflect ghost state in the DOM. While a ghost is showing, the textarea's
  // live value is block.content + ghost with the ghost portion selected, so a
  // keystroke replaces exactly the suggestion.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (ghost && isActive) {
      el.value = block.content + ghost;
      el.setSelectionRange(block.content.length, el.value.length);
    } else if (el.value !== block.content) {
      el.value = block.content;
    }
  }, [ghost, isActive, block.content]);
```

Include `ghost` in the auto-resize effect dependency array (change `[block.content, block.type]` to):

```typescript
  }, [block.content, block.type, ghost]);
```

- [ ] **Step 2: Handle keys and cancellation**

Define the cancel helper above `handleKeyDownInternal`:

```typescript
  const cancelGhost = () => {
    const el = textareaRef.current;
    setGhost(null);
    if (el) {
      el.value = block.content;
      el.setSelectionRange(el.value.length, el.value.length);
    }
  };
```

At the TOP of `handleKeyDownInternal`, before the Enter branch:

```typescript
    // Ghost completion keyboard behavior
    if (ghost && isActive) {
      if (e.key === 'Tab') {
        e.preventDefault();
        const accepted = block.content + ghost;
        setGhost(null);
        onChange(block.id, accepted);
        return;
      }
      if (
        e.key === 'Escape' ||
        e.key === 'Backspace' ||
        e.key === 'Delete' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown'
      ) {
        e.preventDefault();
        cancelGhost();
        return;
      }
    }
```

On the `<textarea>`, add composition safety, blur cleanup, and aria state:

```tsx
        onCompositionStart={() => {
          if (ghost) cancelGhost();
        }}
        onBlur={() => {
          if (ghost) cancelGhost();
        }}
        aria-autocomplete={ghost ? 'inline' : undefined}
```

- [ ] **Step 3: Verify everything**

Run: `npx tsc --noEmit && npm test && npm run lint && npm run build`
Expected: all clean

- [ ] **Step 4: Browser smoke test**

Setup: create two characters by typing `MAYA` then Enter then dialogue, and later `MAYA CHEN` as another cue.

1. In a fresh CHARACTER block type `MAY` - a selected completion appears appended (verify via `agent-browser eval`: active element selectionStart=3, value="MAYA").
2. Press Tab - block reads `MAYA`, cursor at end, no selection remains.
3. Type `MAYA ` (trailing space) - no ghost offered (space breaks prefix).
4. In a SCENE_HEADING block type `INT. COFF` - ghost offers the rest of the heading if previously used.
5. Press Escape while a ghost shows - ghost disappears, content unchanged.

- [ ] **Step 5: Commit**

```bash
git add components/BlockInput.tsx
git commit -m "feat: inline ghost autocomplete for character and scene names"
```

---

### Task 7: Micro-lesson tooltip in BlockInput

**Files:**
- Modify: `components/BlockInput.tsx`

**Interfaces:**
- Consumes: `BLOCK_TYPE_LESSONS`, `hasSeenLesson`, `markLessonSeen` (Task 3) with `window.localStorage`
- Produces: one-time lesson tooltip per block type; dismissed with the X button; never shown again for that type in that browser

- [ ] **Step 1: Add lesson state and effect**

Consolidate the screenplayRules import into ONE statement (it already imports
`computeGhostCompletion, isUppercaseType` from Task 6 - the final form is):

```typescript
import { X, Lightbulb } from 'lucide-react';
import {
  BLOCK_TYPE_LABELS,
  computeGhostCompletion,
  isUppercaseType,
} from '../services/screenplayRules';
import {
  BLOCK_TYPE_LESSONS,
  hasSeenLesson,
  markLessonSeen,
} from '../services/lessons';
```

Add state next to `ghost`:

```typescript
  const [showLesson, setShowLesson] = useState(false);
```

Add the show-once effect (after the picker-close effect):

```typescript
  // First-time micro-lesson: shown once per element type, per browser.
  useEffect(() => {
    if (!isActive) return;
    if (!hasSeenLesson(window.localStorage, block.type)) {
      markLessonSeen(window.localStorage, block.type);
      setShowLesson(true);
    }
  }, [isActive, block.type]);
```

Note: lessons only render inside `BlockInput`, which exists only on the editor canvas - modals can never trigger them (spec requirement).

- [ ] **Step 2: Render the tooltip**

Add to the JSX, immediately after the opening container `<div ... data-block-id={block.id}>` and before the Autocomplete Overlay:

```tsx
      {/* First-time format lesson */}
      {showLesson && (
        <div className="absolute left-0 top-6 z-40 max-w-sm flex items-start gap-2 bg-purple-900/90 backdrop-blur-sm text-purple-50 text-xs rounded-lg px-3 py-2 shadow-lg border border-purple-700">
          <Lightbulb size={14} className="mt-0.5 flex-shrink-0 text-purple-300" />
          <p className="flex-1">{BLOCK_TYPE_LESSONS[block.type]}</p>
          <button
            type="button"
            onClick={() => setShowLesson(false)}
            aria-label="Dismiss tip"
            className="p-0.5 text-purple-300 hover:text-white flex-shrink-0 transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      )}
```

- [ ] **Step 3: Verify everything**

Run: `npx tsc --noEmit && npm test && npm run lint && npm run build`
Expected: all clean

- [ ] **Step 4: Browser smoke test**

1. Clear localStorage key `nikkowrite_lessons_seen`, reload.
2. Focus a block typed as ACTION - purple tooltip appears with the action-line explanation.
3. Dismiss it with X, focus another ACTION block - no tooltip.
4. Create a CHARACTER block and focus it - its own tooltip appears once.
5. Reload the page, focus any block - no tooltips anywhere.

- [ ] **Step 5: Commit**

```bash
git add components/BlockInput.tsx
git commit -m "feat: first-time micro-lessons for element types"
```

---

### Task 8: Final verification pass

**Files:** none (verification only)

**Interfaces:** n/a

- [ ] **Step 1: Full check suite**

Run:
```bash
npx tsc --noEmit && npm test && npm run lint && npm run build
```
Expected: everything green; new tests included (`services/blocks.test.ts`, ghost + lessons additions)

- [ ] **Step 2: Cross-feature interaction smoke test**

With agent-browser, verify the three features do not fight each other:
1. Ghost visible on a CHARACTER block -> open the element picker via badge -> picker opens, ghost dismissed cleanly; choose a different type; content uppercases if needed.
2. Lesson tooltip showing -> start typing -> typing works normally, tooltip stays until dismissed.
3. Override a block to CHARACTER (locked), then use ghost Tab-accept on it -> accepted value persists, block remains locked until next edit.
4. Undo (Cmd/Ctrl+Z) after an override reverts both type and lock state (overrides go through `commitChange`).

- [ ] **Step 3: Update help modal copy**

In `components/HelpModal.tsx`, extend the Tips list with two lines:

```tsx
              <li>Tap the small element label at the left edge of a line to change its type manually.</li>
              <li>Press <span className="font-mono bg-purple-900/50 px-1 rounded">Tab</span> to accept a grey name suggestion while typing.</li>
```

- [ ] **Step 4: Final commit**

```bash
git add components/HelpModal.tsx
git commit -m "docs: mention element override and Tab completion in help"
```
