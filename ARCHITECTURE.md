# How nikkoWrite works

React 19, TypeScript and Vite, with plain CSS. No backend. `services/` holds logic with no React in it and is where the tests are; `components/` draws.

## State

`services/library.ts` is one reducer that owns every script, which one is open, and an undo history per script. All changes go through it. An earlier version kept the open script's text in separate state from the library, and creating a new script could save a blank page over the old one; keep them together.

A script is a list of blocks: `{ id, type, content, locked? }`. `locked` means the writer chose the type by hand, so detection leaves it alone until the line is cleared.

`revision` goes up with each change made here and drives saving. Changes that arrive from another tab do not raise it.

## Saving

`services/storage.ts` saves half a second after the last change, and when the page is hidden. A save merges into what is stored, inside one transaction: by script id, newest `lastModified` wins, and ids in the purged list stay gone. Tabs tell each other through a `BroadcastChannel`.

If loading fails the app stops and says so. It must never treat "could not read" as "no scripts", because the next save would replace them.

The IndexedDB keys (`nikkowrite_scripts_idb` and friends) hold people's work. Do not rename them.

## What a line is

`detectInContext` in `screenplayRules.ts` decides, when Return is pressed, from the text and from what the line already is. While typing, only the start of a scene heading changes a line. Transitions and shots have to be in capitals, since "He turns to:" is a sentence.

## Pages

`layout.ts` places every line on a 60 × 54 character page. The PDF, the print view, the page count and the page breaks in the editor all use its result, so a change there changes all of them together. Headings stay with what follows, a cue stays with at least two lines of speech, and long speeches split with (MORE) and (CONT'D).

## Files

Fountain export adds a forcing mark (`.`, `@`, `>`, `!`) only when a line would otherwise be read back as something else. The tests check that every element survives the round trip; add a case there when touching either side.

## The editor

Each line is a `<textarea>` over an invisible copy of its text (`.mirror`). The copy sets the height, shows the grey completion, and lets `caret.ts` measure where the cursor is. `ScriptLine` is memoised and its handlers never change, so typing re-renders one line however long the script is.

## Checking a change

`npm run lint && npm test && npm run build`, then try it at phone width, in light and dark, with the keyboard alone, and offline from `npm run preview`.
