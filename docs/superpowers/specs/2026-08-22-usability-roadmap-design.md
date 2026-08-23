# NIKKOWRITE Usability Roadmap

**Date:** 2026-08-22
**Status:** Approved brainstorm → implementation scoped to 2.1, 2.4, 2.9
**Scope:** All usability improvements for v1.x — local-only, no backend, no accounts, no AI APIs
**Primary user:** New/aspiring screenwriters on mobile or desktop who need the app to teach format as they write and never lose their work

## Selected Scope (2026-08-22)

First implementation batch drawn from Pillar 2:

- **2.1 Manual element override** — gutter badge becomes a tappable button opening an element picker; adds a `locked` flag on the block so auto-detection skips it until the text is edited again; exports use the set type.
- **2.4 First-time micro-lessons** — one-line tooltip per block type, shown once (per type, per browser) when a block of that type is focused; dismissed by tap/X; stored in localStorage; suppressed inside modals.
- **2.9 Inline ghost autocomplete** — character/scene completion rendered as *selected text inside the textarea* (classic append-and-select trick — works with centered monospace layout, no pixel math); Tab or tap-chip accepts, typing overwrites. Existing suggestion chips remain for touch users.

---

## Goals

1. A new writer can never permanently lose work, whatever they do.
2. The app teaches screenplay format through use, and detection is always correctable.
3. Scripts stay navigable as they grow past 10–30 pages.
4. Finished scripts can leave the app in industry-credible formats without friction.

## Non-goals

- Cloud sync, accounts, collaboration
- AI features of any kind
- Pro-writer workflow (revision colors, locked pages, dual dialogue editing UI)
- Rewriting the block-based editing model (all features below work within it)

---

## Pillar 1 — Safety Nets

| # | Feature | Tier | Notes |
|---|---------|------|-------|
| 1.1 | Trash / Recently Deleted | Quick win | Deleted scripts move to a trash list for 30 days, then auto-purge. Replaces `confirm()`-and-gone. |
| 1.2 | Daily snapshots | Big rock | Per-script restore point created at most once/day + on import; keep last 10. Restore from script menu "Version history". |
| 1.3 | Save-failure escape hatch | Quick win | Tapping the "Save failed" chip opens Retry / Download-all-as-Fountain dialog. |
| 1.4 | Two-tab protection | Quick win | BroadcastChannel watch; banner "Changed in another tab" → Reload / Keep mine. |
| 1.5 | Storage meter + backup nudge | Later | Bytes-used readout in Saving & Backups panel; one-time gentle export nudge after ~7 days since last export. |
| 1.6 | Undo survives script switching | Quick win | Per-script history stacks kept in memory for the session. |

**Edge cases:** snapshot must not fire more than once per day per script even across reloads; purge must run opportunistically (on app open), not via timers; two-tab detection must not false-positive when only one tab exists.

---

## Pillar 2 — Format Guidance While Writing

| # | Feature | Tier | Notes |
|---|---------|------|-------|
| 2.1 | Manual element override | Big rock | Tap gutter badge / right-click → element picker for the current block. Detection becomes correctable. Toast confirms conversions. |
| 2.2 | Smart detection guards | Quick win | SHOT/TRANSITION/CHARACTER only when short & standalone; sentence-like lines ("Montage of...") stay ACTION. |
| 2.3 | Mobile formatting toolbar | Big rock | SCENE · ACTION · CHAR · PAREN · TRANS buttons above the mobile keyboard; converts current block, keeps focus. |
| 2.4 | First-time micro-lessons | Quick win | One-time tooltip per block type explaining it; tracked per-type in localStorage. |
| 2.5 | Parenthetical assist | Quick win | Auto-close `)`; wrap selection in parens. |
| 2.6 | CONT'D helper | Later | Autocomplete suggests `NAME (CONT'D)` when same character speaks again after intervening action. |
| 2.7 | Format Doctor | Big rock | Scan: all-caps action lines, missing opening scene heading, unclosed parens, double spaces, dialogue without cue. Results tap-through to lines. |
| 2.8 | Always-visible type dots | Quick win | Small colored dot per element type in gutter, visible unfocused. |
| 2.9 | Inline ghost autocomplete | Later | Grey inline completion for character/scene suggestions; Tab accepts. |

**Edge cases:** override must stick — a manually-set block type is only re-evaluated after the user next edits that block's text; toolbar must not obscure text on small screens (safe-area insets); micro-lesson tooltips must not appear inside modals; detection guards must be covered by unit tests in `screenplayRules`.

---

## Pillar 3 — Finding & Organizing

| # | Feature | Tier | Notes |
|---|---------|------|-------|
| 3.1 | Outline panel | Big rock | Scenes list promoted out of StatsModal: bottom sheet (mobile) / sidebar (desktop); heading + first-line preview; tap to jump. |
| 3.2 | Search & jump | Quick win | Search blocks within current script first; cross-script search in same UI. Grouped by scene. |
| 3.3 | Collapse/fold scenes | Quick win | Chevron by scene headings folds until next heading. Fold state per script, not persisted. |
| 3.4 | Drag-to-reorder scenes | Big rock | Reorder scenes via outline panel (long-press drag mobile, drag handle desktop). Moves whole scene ranges. |
| 3.5 | Word-count goal + streak | Later | Optional daily goal with header progress ring; fully local stats. |
| 3.6 | Focus mode + typewriter scroll | Later | Dim non-active paragraphs; optional centered-cursor scrolling. |
| 3.7 | Sample script template | Quick win | "New from example" creates an editable properly-formatted short sample. |
| 3.8 | Theme toggle + paper theme | Quick win | Explicit light/dark switch plus warm paper option. |

**Edge cases:** fold state must update when blocks are deleted above a folded range; drag-reorder must handle scene at document start/end; search indexing stays derived (recomputed from blocks) to avoid storage schema changes.

---

## Pillar 4 — Getting Work Out

| # | Feature | Tier | Notes |
|---|---------|------|-------|
| 4.1 | One-tap real PDF | Big rock | Client-side PDF via pdf-lib reusing the existing pagination engine in `services/exporters.ts`. True download; no print dialog. |
| 4.2 | FDX export + import | Big rock | Final Draft XML subset (title page, the 7 elements, scene numbers). Removes lock-in fear. |
| 4.3 | Share sheet integration | Quick win | Web Share API: share script as Fountain/text file to Mail/Messages/Notes on mobile. |
| 4.4 | Title page extras | Quick win | Contact info + copyright fields on title page (editor modal, exports). |
| 4.5 | Export options | Later | Toggles: scene numbers on/off, title page on/off. |
| 4.6 | Fountain round-trip fidelity | Later | Preserve sections, synopses, notes, dual dialogue markers through import→export. |

**Edge cases:** pdf-lib output must match the HTML pagination estimates (same metrics source — extract shared layout constants); FDX import of unsupported constructs degrades to ACTION rather than being dropped silently; share API unavailable (desktop Firefox) → fall back to download.

---

## Prioritized Build Order

**Batch 1 — Trust the app** (safety + correctness quick wins)
1.3 escape hatch · 1.4 two-tab protection · 1.6 undo survives switching · 1.1 trash · 2.2 detection guards · 2.8 type dots

**Batch 2 — Teach me** (guidance core)
2.1 element override · 2.3 mobile formatting toolbar · 2.4 micro-lessons · 2.5 parenthetical assist

**Batch 3 — Find my way** (organization)
3.1 outline panel · 3.2 search · 3.3 fold scenes · 3.7 sample template · 3.8 theme toggle

**Batch 4 — Graduate me** (exit ramps)
4.1 real PDF · 4.3 share sheet · 4.4 title page extras · 4.2 FDX export/import

**Batch 5 — Depth**
1.2 snapshots · 2.7 Format Doctor · 3.4 drag-reorder · plus Later-tier items (1.5 storage meter, 2.6 CONT'D, 2.9 ghost autocomplete, 3.5 goals/streak, 3.6 focus mode, 4.5 export options, 4.6 Fountain fidelity)

Rationale: Batch 1 removes data-loss fear before anything else; Batches 2–3 make daily writing pleasant; Batch 4 answers "what happens when I finish"; Batch 5 adds power once fundamentals are solid.

---

## Testing Strategy

- Detection guards and CONT'D logic → unit tests in `screenplayRules.test.ts`
- Pagination/PDF metric sharing → unit tests in `exporters.test.ts` against shared constants
- Trash/snapshots/two-tab → integration tests around `services/storage.ts`
- Each batch ends with a browser smoke test pass (agent-browser) covering the new flows on a mobile viewport

## Open Questions

- Snapshot retention count (10?) and whether snapshots count toward IDB quota warnings
- Whether the formatting toolbar also appears on desktop (as a clickable ribbon) or stays mobile-only
- FDX subset scope: dialogue-only dual support vs full feature table
