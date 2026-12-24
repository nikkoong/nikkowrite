import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  BarChart3,
  CircleHelp,
  ExternalLink,
  PanelLeft,
  Redo2,
  Search,
  Share,
  Undo2,
} from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { BlockType, SavedScript, ScriptBlock } from '../types';
import {
  EditResult,
  cycleType,
  mergeWithNext,
  mergeWithPrevious,
  pasteText,
  pressEnter,
  removeLines,
  withEditedContent,
  withTypeOverride,
  withTypedHeading,
} from '../services/blocks';
import { atEdge, caretX, placeCaretNear } from '../services/caret';
import { EXAMPLE_FOUNTAIN } from '../services/exampleScript';
import { buildBackup, buildFountain, deliverFile } from '../services/exporters';
import { Match } from '../services/find';
import { readFountain } from '../services/fountainParser';
import { importFile } from '../services/importers';
import { layoutScript } from '../services/layout';
import { BLOCK_TYPE_LESSONS, hasSeenLesson, markLessonSeen } from '../services/lessons';
import {
  LibraryAction,
  canRedo,
  canUndo,
  createScript,
  initLibrary,
  libraryReducer,
} from '../services/library';
import { computeGhostCompletion, isUppercaseType } from '../services/screenplayRules';
import { scriptStats, suggestionsFor } from '../services/stats';
import {
  StoredLibrary,
  loadLibrary,
  onOtherTabSaved,
  saveCurrentId,
  saveLibrary,
} from '../services/storage';
import { Theme, applyTheme, loadTheme } from '../services/theme';
import { ElementBar } from './ElementBar';
import { ExportDialog } from './ExportDialog';
import { FindBar } from './FindBar';
import { HelpDialog } from './HelpDialog';
import { InfoDialog } from './InfoDialog';
import { LineHandlers, ScriptLine } from './ScriptLine';
import { Sidebar } from './Sidebar';
import { StatsDialog } from './StatsDialog';

const SAVE_DELAY = 500;
const NARROW = '(max-width: 900px)';

type Panel = 'info' | 'stats' | 'export' | 'help' | null;
interface Toast {
  text: string;
  action?: { label: string; run: () => void };
}

const fieldFor = (id: string) =>
  document.querySelector<HTMLTextAreaElement>(`[data-line="${CSS.escape(id)}"] textarea`);

/** Scroll so a line is clear of the header and of the bar above the keyboard. */
function keepInView(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  const view = window.visualViewport;
  const bottom = (view ? view.offsetTop + view.height : window.innerHeight) - 110;
  const top = (view?.offsetTop ?? 0) + 90;
  if (rect.bottom > bottom)
    window.scrollBy({ top: Math.min(rect.bottom - bottom, rect.top - top) });
  else if (rect.top < top) window.scrollBy({ top: rect.top - top });
}

const lessonStore = {
  getItem: (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
};

export function Workspace({ stored }: { stored: StoredLibrary }) {
  const [state, dispatch] = useReducer(libraryReducer, stored, (s) =>
    initLibrary(s.scripts, s.currentId, s.purged, Date.now(), createScript())
  );
  const script = state.scripts.find((s) => s.id === state.currentId) as SavedScript;
  const { blocks } = script;

  const [activeId, setActiveId] = useState(blocks[0].id);
  const [selection, setSelection] = useState<{ from: number; to: number } | null>(null);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'failed'>('saved');
  const [panel, setPanel] = useState<Panel>(null);
  const [finding, setFinding] = useState(false);
  const [found, setFound] = useState<string | null>(null);
  const [sidebar, setSidebar] = useState(
    () => !window.matchMedia(NARROW).matches && window.top === window
  );
  const [tab, setTab] = useState<'scripts' | 'scenes'>('scripts');
  const [toast, setToast] = useState<Toast | null>(null);
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [tip, setTip] = useState<{ type: BlockType; text: string } | null>(null);
  const [dropping, setDropping] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const pendingFocus = useRef<{ id: string; caret: number; end?: number } | null>(null);

  // The handlers below never change, so untouched lines never re-render. They
  // read the latest values from here.
  const latest = useRef({ state, blocks, script, selection });
  useLayoutEffect(() => {
    latest.current = { state, blocks, script, selection };
  });

  const active = blocks.find((b) => b.id === activeId) ?? blocks[0];

  // -- Editing ---------------------------------------------------------------

  const commit = useCallback(
    (next: ScriptBlock[], focus?: EditResult['focus'], typingIn?: string) => {
      if (focus) {
        pendingFocus.current = focus;
        setActiveId(focus.id);
      }
      setSelection(null);
      const focusId = focus?.id ?? typingIn ?? null;
      dispatch({ type: 'edit', blocks: next, focusId, now: Date.now(), typingIn });
    },
    []
  );
  const apply = useCallback(
    (result: EditResult | null) => {
      if (result) commit(result.blocks, result.focus);
      return !!result;
    },
    [commit]
  );

  useLayoutEffect(() => {
    const want = pendingFocus.current;
    if (!want) return;
    const field = fieldFor(want.id);
    if (!field) return;
    pendingFocus.current = null;
    field.focus({ preventScroll: true });
    field.setSelectionRange(want.caret, want.end ?? want.caret);
    keepInView(field);
  });

  const step = useCallback((type: 'undo' | 'redo') => {
    const { state } = latest.current;
    const h = state.histories[state.currentId];
    const from = h.stack[h.index];
    const to = h.stack[h.index + (type === 'undo' ? -1 : 1)];
    if (!to) return;
    // Put the cursor where the text changed
    const changed =
      to.blocks.find((b) => !from.blocks.includes(b)) ??
      to.blocks.find((b) => b.id === (to.focusId ?? from.focusId)) ??
      to.blocks[0];
    pendingFocus.current = { id: changed.id, caret: changed.content.length };
    setActiveId(changed.id);
    setSelection(null);
    dispatch({ type, now: Date.now() });
  }, []);

  const handlers = useMemo<LineHandlers>(() => {
    const at = (id: string) => latest.current.blocks.findIndex((b) => b.id === id);

    const enter = (
      id: string,
      start: number,
      end: number,
      from = latest.current.blocks
    ) => apply(pressEnter(from, id, start, end, uuidv4()));

    return {
      onFocus: (id) => {
        setActiveId(id);
        setSelection(null);
        const type = latest.current.blocks[at(id)]?.type;
        if (type && !hasSeenLesson(lessonStore, type)) {
          markLessonSeen(lessonStore, type);
          setTip({ type, text: BLOCK_TYPE_LESSONS[type] });
        }
      },

      onChange: (id, value, field) => {
        const { blocks } = latest.current;
        const block = blocks[at(id)];
        const caret = field.selectionStart;

        // Some phone keyboards send Return as a typed newline, not as a key
        if (value.includes('\n')) {
          const flat = value.replace(/\n/g, '');
          const split = value.indexOf('\n');
          enter(id, split, split, withEditedContent(blocks, id, flat));
          return;
        }

        // An opening bracket straight under a cue starts a parenthetical
        const speech =
          block.type === BlockType.DIALOGUE || block.type === BlockType.CHARACTER;
        if (value === '(' && speech && !block.content) {
          const next = blocks.map((b) =>
            b.id === id ? { ...b, type: BlockType.PARENTHETICAL, content: '()' } : b
          );
          commit(next, { id, caret: 1 });
          return;
        }
        // Typing the closing bracket steps over the one already there
        if (
          block.type === BlockType.PARENTHETICAL &&
          value === block.content.slice(0, -1) + '))'
        ) {
          pendingFocus.current = { id, caret };
          commit(blocks, { id, caret: block.content.length });
          return;
        }

        const text = isUppercaseType(block.type) ? value.toUpperCase() : value;
        const next = withTypedHeading(withEditedContent(blocks, id, text), id);
        const settled = next[at(id)];
        if (isUppercaseType(settled.type) && settled.content !== value) {
          // Changing the case moves the cursor to the end; put it back
          pendingFocus.current = {
            id,
            caret: text.length === value.length ? caret : text.length,
          };
          commit(withEditedContent(next, id, text.toUpperCase()), undefined, id);
        } else {
          commit(next, undefined, id);
        }
        keepInView(field);
      },

      onKey: (id, e) => {
        const field = e.currentTarget;
        const { blocks } = latest.current;
        const { selectionStart: start, selectionEnd: end } = field;
        const command = e.metaKey || e.ctrlKey;
        const idx = at(id);
        const block = blocks[idx];

        switch (e.key) {
          case 'Enter':
            return command ? false : enter(id, start, end);

          case 'Tab': {
            if (command || e.altKey) return false;
            const blank = block.content.trim() === '' || block.content === '()';
            if (!blank) return false; // leave Tab free to move on to the buttons
            const next = cycleType(blocks, id, e.shiftKey ? -1 : 1);
            commit(next, { id, caret: next[idx].content === '()' ? 1 : 0 });
            return true;
          }

          case 'Backspace':
            if (start === 1 && end === 1 && block.content === '()') {
              commit(withTypeOverride(blocks, id, BlockType.DIALOGUE), { id, caret: 0 });
              return true;
            }
            return start === 0 && end === 0 && apply(mergeWithPrevious(blocks, id));

          case 'Delete':
            return (
              start === end &&
              start === block.content.length &&
              apply(mergeWithNext(blocks, id))
            );

          case 'ArrowUp':
          case 'ArrowDown': {
            const up = e.key === 'ArrowUp';
            if (command || e.altKey || !atEdge(field, up ? 'up' : 'down')) return false;
            const target = blocks[idx + (up ? -1 : 1)];
            if (e.shiftKey) {
              if (!target) return false;
              setSelection({ from: idx, to: idx + (up ? -1 : 1) });
              return true;
            }
            const next = target && fieldFor(target.id);
            if (!next) return false;
            placeCaretNear(next, caretX(field), up ? 'last' : 'first');
            keepInView(next);
            return true;
          }

          case 'ArrowLeft':
          case 'ArrowRight': {
            const left = e.key === 'ArrowLeft';
            const target = blocks[idx + (left ? -1 : 1)];
            const edge = left ? 0 : block.content.length;
            if (
              command ||
              e.altKey ||
              e.shiftKey ||
              !target ||
              start !== end ||
              start !== edge
            )
              return false;
            const next = fieldFor(target.id);
            next?.focus({ preventScroll: true });
            const caret = left ? target.content.length : 0;
            next?.setSelectionRange(caret, caret);
            if (next) keepInView(next);
            return true;
          }

          case 'a': {
            const whole = start === 0 && end === block.content.length;
            if (!command || e.shiftKey || !whole) return false;
            setSelection({ from: 0, to: blocks.length - 1 });
            return true;
          }
        }
        return false;
      },

      onPaste: (id, text, field) => {
        if (!/[\r\n]/.test(text.trim())) {
          if (!/[\r\n]/.test(text)) return false;
          // One line with a stray newline after it
          const { blocks } = latest.current;
          const { selectionStart: start, selectionEnd: end } = field;
          const line = blocks[at(id)];
          const one = text.trim();
          const content = line.content.slice(0, start) + one + line.content.slice(end);
          commit(withEditedContent(blocks, id, content), {
            id,
            caret: start + one.length,
          });
          return true;
        }
        return apply(
          pasteText(
            latest.current.blocks,
            id,
            field.selectionStart,
            field.selectionEnd,
            text,
            uuidv4()
          )
        );
      },

      onAccept: (id, text) => {
        const next = withEditedContent(latest.current.blocks, id, text);
        commit(next, { id, caret: text.length });
      },
    };
  }, [apply, commit]);

  const pickType = (type: BlockType) => {
    const range = selection && [
      Math.min(selection.from, selection.to),
      Math.max(selection.from, selection.to),
    ];
    if (range) {
      const ids = blocks.slice(range[0], range[1] + 1).map((b) => b.id);
      commit(ids.reduce((acc, id) => withTypeOverride(acc, id, type), blocks));
      return;
    }
    const next = withTypeOverride(blocks, active.id, type);
    const field = fieldFor(active.id);
    const content = next.find((b) => b.id === active.id)!.content;
    const caret =
      content === '()'
        ? 1
        : field
          ? Math.min(field.selectionStart, content.length)
          : content.length;
    commit(next, { id: active.id, caret });
    if (!hasSeenLesson(lessonStore, type)) {
      markLessonSeen(lessonStore, type);
      setTip({ type, text: BLOCK_TYPE_LESSONS[type] });
    }
  };

  // -- Whole-line selection --------------------------------------------------

  const hasSelection = !!selection;
  useEffect(() => {
    if (!hasSelection) return;
    (document.activeElement as HTMLElement | null)?.blur();
    const range = () => {
      const { from, to } = latest.current.selection!;
      return [Math.min(from, to), Math.max(from, to)] as const;
    };
    const cut = () => apply(removeLines(latest.current.blocks, ...range(), uuidv4()));

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input, textarea, dialog')) return;
      const { blocks, selection } = latest.current;
      if (!selection) return;
      if (e.key === 'Backspace' || e.key === 'Delete') cut();
      else if (e.key === 'Escape' || (e.key.startsWith('Arrow') && !e.shiftKey)) {
        const [first, last] = range();
        const line = blocks[e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? first : last];
        pendingFocus.current = { id: line.id, caret: line.content.length };
        setSelection(null);
      } else if (e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        const to = selection.to + (e.key === 'ArrowUp' ? -1 : 1);
        if (blocks[to]) {
          setSelection({ ...selection, to });
          document
            .querySelector(`[data-line="${CSS.escape(blocks[to].id)}"]`)
            ?.scrollIntoView({ block: 'nearest' });
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'a') {
        setSelection({ from: 0, to: blocks.length - 1 });
      } else return;
      e.preventDefault();
    };
    const onCopy = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input, textarea, dialog')) return;
      const [first, last] = range();
      const text = buildFountain(
        { title: '', author: '', draftDate: '' },
        latest.current.blocks.slice(first, last + 1)
      );
      e.clipboardData?.setData(
        'text/plain',
        text.slice(text.indexOf('\n')).trim() + '\n'
      );
      e.preventDefault();
      if (e.type === 'cut') cut();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('copy', onCopy);
    window.addEventListener('cut', onCopy);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('copy', onCopy);
      window.removeEventListener('cut', onCopy);
    };
  }, [hasSelection, apply]);

  const onPageMouseDown = (e: React.MouseEvent) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-line]')?.dataset
      .line;
    const field =
      document.activeElement?.closest<HTMLElement>('[data-line]')?.dataset.line;
    if (e.shiftKey && id && (selection || (field && field !== id))) {
      e.preventDefault();
      const from = selection ? selection.from : blocks.findIndex((b) => b.id === field);
      setSelection({ from, to: blocks.findIndex((b) => b.id === id) });
    } else if (selection) {
      setSelection(null);
    }
  };

  // -- Saving ----------------------------------------------------------------

  const savedRevision = useRef(0);
  const flush = useCallback(async () => {
    const { state } = latest.current;
    if (state.revision === savedRevision.current) return;
    const { revision } = state;
    try {
      await saveLibrary(state.scripts, state.purged);
      savedRevision.current = Math.max(savedRevision.current, revision);
      setSaveState(
        latest.current.state.revision === savedRevision.current ? 'saved' : 'saving'
      );
    } catch (e) {
      console.error('Saving failed', e);
      setSaveState('failed');
    }
  }, []);

  useEffect(() => {
    if (state.revision === savedRevision.current) return;
    setSaveState((s) => (s === 'failed' ? s : 'saving'));
    const timer = setTimeout(() => void flush(), SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [state.revision, flush]);

  useEffect(() => {
    saveCurrentId(state.currentId).catch(() => {});
  }, [state.currentId]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (latest.current.state.revision === savedRevision.current) return;
      void flush();
      e.preventDefault(); // ask before closing with unsaved work
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', onLeave);
    const stop = onOtherTabSaved(() => {
      loadLibrary().then(
        ({ scripts, purged }) =>
          dispatch({ type: 'sync', scripts, purged, blank: createScript() }),
        () => {}
      );
    });
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', onLeave);
      stop();
    };
  }, [flush]);

  const downloadBackup = () =>
    void deliverFile(
      buildBackup(state.scripts),
      'nikkoWrite backup.json',
      'application/json'
    );

  // -- Library ---------------------------------------------------------------

  const closeOnPhone = () => {
    if (window.matchMedia(NARROW).matches) setSidebar(false);
  };

  // Put the cursor at the top whenever a different script opens
  const shownId = useRef(state.currentId);
  useLayoutEffect(() => {
    if (shownId.current === state.currentId) return;
    shownId.current = state.currentId;
    const first = latest.current.blocks[0];
    setActiveId(first.id);
    setSelection(null);
    window.scrollTo(0, 0);
    if (!window.matchMedia('(pointer: coarse)').matches || first.content === '') {
      fieldFor(first.id)?.focus({ preventScroll: true });
    }
  }, [state.currentId]);

  const run = (action: LibraryAction) => {
    dispatch(action);
    closeOnPhone();
  };

  const addScript = (next: SavedScript) => run({ type: 'add', script: next });

  const openExample = () => {
    const { info, blocks: example } = readFountain(EXAMPLE_FOUNTAIN);
    addScript(createScript(info, example));
    setPanel(null);
  };

  const trash = (id: string) => {
    const title = state.scripts.find((s) => s.id === id)?.info.title;
    dispatch({ type: 'trash', id, now: Date.now(), blank: createScript() });
    setToast({
      text: `Deleted ${title}`,
      action: {
        label: 'Undo',
        run: () => {
          dispatch({ type: 'untrash', id, now: Date.now() });
          dispatch({ type: 'open', id });
        },
      },
    });
  };

  const importFiles = useCallback(async (files: File[]) => {
    const messages: string[] = [];
    for (const file of files) {
      try {
        const result = await importFile(file);
        if (result.kind === 'backup') {
          dispatch({ type: 'restore', scripts: result.scripts });
          messages.push(`Read ${result.scripts.length} from the backup.`);
        } else {
          dispatch({ type: 'add', script: createScript(result.info, result.blocks) });
          messages.push(result.note ?? `Imported ${result.info.title}.`);
        }
      } catch (e) {
        messages.push(e instanceof Error ? e.message : `${file.name} could not be read.`);
      }
    }
    if (messages.length) setToast({ text: messages.join(' ') });
    if (window.matchMedia(NARROW).matches) setSidebar(false);
  }, []);

  useEffect(() => {
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files');
    const over = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDropping(true);
    };
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) setDropping(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDropping(false);
      void importFiles([...e.dataTransfer!.files]);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [importFiles]);

  // -- App-wide keys, theme, phone keyboard ----------------------------------

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      if (document.querySelector('dialog[open]')) return;
      const key = e.key.toLowerCase();
      const target = e.target as HTMLElement;
      const elsewhere =
        target.matches?.('input, textarea') && !target.closest('[data-line]');
      if (key === 's') void flush();
      else if (key === 'f') setFinding(true);
      else if (key === 'z' && !elsewhere) step(e.shiftKey ? 'redo' : 'undo');
      else if (key === 'y' && !e.shiftKey && !elsewhere) step('redo');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flush, step]);

  useEffect(() => applyTheme(theme), [theme]);

  useEffect(() => {
    if (!sidebar) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && window.matchMedia(NARROW).matches) setSidebar(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebar]);

  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const place = () => {
      const covered = Math.max(0, window.innerHeight - view.height - view.offsetTop);
      document.documentElement.style.setProperty(
        '--keyboard',
        `${view.scale > 1.01 ? 0 : covered}px`
      );
    };
    place();
    view.addEventListener('resize', place);
    view.addEventListener('scroll', place);
    return () => {
      view.removeEventListener('resize', place);
      view.removeEventListener('scroll', place);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(timer);
  }, [toast]);

  // -- Derived ---------------------------------------------------------------

  // Page numbers and scene lists can lag a keystroke behind on long scripts
  const settled = useDeferredValue(blocks);
  const layout = useMemo(() => layoutScript(settled), [settled]);
  const pageStarts = useMemo(() => {
    const starts = new Map<string, number>();
    let last = 1;
    for (const [id, page] of layout.pageOf) {
      if (page > last) starts.set(id, page);
      last = page;
    }
    return starts;
  }, [layout]);
  const stats = useMemo(() => scriptStats(settled), [settled]);
  const suggestions = useMemo(
    () => suggestionsFor(blocks, active.id),
    [blocks, active.id]
  );
  const ghost = computeGhostCompletion(active.content, suggestions);

  const currentScene = useMemo(() => {
    let scene: string | null = null;
    for (const b of settled) {
      if (b.type === BlockType.SCENE_HEADING) scene = b.id;
      if (b.id === activeId) break;
    }
    return scene;
  }, [settled, activeId]);

  const isEmpty = blocks.length === 1 && blocks[0].content === '';
  const pages = layout.pages.length;
  const page = layout.pageOf.get(active.id);
  const [lo, hi] = selection
    ? [Math.min(selection.from, selection.to), Math.max(selection.from, selection.to)]
    : [-1, -2];

  const jump = (id: string) => {
    closeOnPhone();
    const field = fieldFor(id);
    if (!field) return;
    field.closest('.line')!.scrollIntoView({ block: 'start' });
    field.focus({ preventScroll: true });
    field.setSelectionRange(0, 0);
  };

  const showMatch = useCallback((match: Match) => {
    setFound(match.id);
    document
      .querySelector(`[data-line="${CSS.escape(match.id)}"]`)
      ?.scrollIntoView({ block: 'center' });
  }, []);

  return (
    <div className={sidebar ? 'app with-sidebar' : 'app'}>
      <a className="skip" href="#script">
        Skip to script
      </a>
      <header className="topbar">
        <button
          className="icon-btn"
          onClick={() => setSidebar(!sidebar)}
          aria-expanded={sidebar}
          aria-label="Scripts and scenes"
          title="Scripts and scenes"
        >
          <PanelLeft size={20} />
        </button>
        <button
          className="title"
          onClick={() => setPanel('info')}
          title="Edit title page"
        >
          <h1>{script.info.title}</h1>
          <span className={saveState}>
            {saveState === 'failed'
              ? 'Not saved'
              : saveState === 'saving'
                ? 'Saving…'
                : 'Saved'}
          </span>
        </button>
        <nav aria-label="Tools">
          <button
            className="icon-btn wide-only"
            onClick={() => step('undo')}
            disabled={!canUndo(state)}
            aria-label="Undo"
            title="Undo"
          >
            <Undo2 size={19} />
          </button>
          <button
            className="icon-btn wide-only"
            onClick={() => step('redo')}
            disabled={!canRedo(state)}
            aria-label="Redo"
            title="Redo"
          >
            <Redo2 size={19} />
          </button>
          <button
            className="icon-btn"
            onClick={() => setFinding(true)}
            aria-label="Find"
            title="Find"
          >
            <Search size={19} />
          </button>
          <button
            className="icon-btn"
            onClick={() => setPanel('stats')}
            aria-label="Breakdown"
            title="Breakdown"
          >
            <BarChart3 size={19} />
          </button>
          <button
            className="icon-btn"
            onClick={() => setPanel('help')}
            aria-label="Guide"
            title="Guide"
          >
            <CircleHelp size={19} />
          </button>
          <button
            className="btn primary export"
            onClick={() => setPanel('export')}
            aria-label="Export"
          >
            <Share size={17} /> <span>Export</span>
          </button>
        </nav>
        {finding && (
          <FindBar
            blocks={blocks}
            onShow={showMatch}
            onReplace={(next, n) => {
              commit(next);
              setToast({
                text: `Replaced ${n}`,
                action: { label: 'Undo', run: () => step('undo') },
              });
            }}
            onClose={(match) => {
              setFinding(false);
              setFound(null);
              if (match) {
                pendingFocus.current = {
                  id: match.id,
                  caret: match.start,
                  end: match.end,
                };
                setActiveId(match.id);
              }
            }}
          />
        )}
      </header>

      {window.top !== window && (
        <p className="notice">
          <span>
            This is a preview inside another page. Scripts you write here stay here.
          </span>
          <a href={window.location.href} target="_blank" rel="noopener">
            Open nikkoWrite <ExternalLink size={14} />
          </a>
        </p>
      )}
      {saveState === 'failed' && (
        <p className="notice bad" role="alert">
          <span>
            Your last changes are not saved. The browser&rsquo;s storage may be full or
            switched off.
          </span>
          <button className="btn" onClick={() => void flush()}>
            Try again
          </button>
          <button className="btn" onClick={downloadBackup}>
            Download a backup
          </button>
        </p>
      )}

      {sidebar && (
        <>
          <div className="scrim" onClick={() => setSidebar(false)} />
          <Sidebar
            scripts={state.scripts}
            currentId={state.currentId}
            scenes={stats.scenes}
            currentScene={currentScene}
            tab={tab}
            onTab={setTab}
            onClose={() => setSidebar(false)}
            onOpen={(id) => run({ type: 'open', id })}
            onNew={() => addScript(createScript())}
            onImport={() => fileInput.current?.click()}
            onTrash={trash}
            onRestore={(id) => dispatch({ type: 'untrash', id, now: Date.now() })}
            onPurge={(ids) => dispatch({ type: 'purge', ids })}
            onJump={jump}
            theme={theme}
            onTheme={setTheme}
          />
        </>
      )}

      <main
        id="script"
        className="desk"
        tabIndex={-1}
        onMouseDown={onPageMouseDown}
        onClick={(e) => {
          // A click below the last line goes to the end of the script
          if (
            e.target !== e.currentTarget &&
            !(e.target as HTMLElement).classList.contains('page')
          )
            return;
          const last = blocks[blocks.length - 1];
          const field = fieldFor(last.id);
          if (field && e.clientY > field.getBoundingClientRect().bottom) {
            field.focus();
            field.setSelectionRange(last.content.length, last.content.length);
          }
        }}
      >
        <div className="page">
          {blocks.map((b, i) => (
            <ScriptLine
              key={b.id}
              block={b}
              active={b.id === active.id}
              selected={(i >= lo && i <= hi) || b.id === found}
              suggestions={b.id === active.id ? suggestions : null}
              ghost={b.id === active.id ? ghost : null}
              pageStart={pageStarts.get(b.id) ?? null}
              placeholder={
                isEmpty && b.type === BlockType.ACTION
                  ? 'INT. SOMEWHERE - DAY'
                  : b.type === BlockType.SCENE_HEADING
                    ? 'INT. PLACE - DAY'
                    : b.id !== active.id
                      ? ''
                      : ({
                          CHARACTER: 'NAME',
                          DIALOGUE: 'What they say',
                          TRANSITION: 'CUT TO:',
                          SHOT: 'ANGLE ON',
                        }[b.type as string] ?? '')
              }
              handlers={handlers}
            />
          ))}
          {isEmpty && (
            <div className="welcome">
              <p>
                Start with where we are, then press Return. nikkoWrite works out what each
                line is and lays it out for you.
              </p>
              <button className="btn" onClick={openExample}>
                Open an example
              </button>
              <button className="btn" onClick={() => fileInput.current?.click()}>
                Import a script
              </button>
            </div>
          )}
        </div>
      </main>

      <footer className="bottom">
        {toast && (
          <div className="toast" role="status">
            <span>{toast.text}</span>
            {toast.action && (
              <button
                onClick={() => {
                  toast.action!.run();
                  setToast(null);
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
        <ElementBar
          current={active.type}
          onPick={pickType}
          canUndo={canUndo(state)}
          canRedo={canRedo(state)}
          onUndo={() => step('undo')}
          onRedo={() => step('redo')}
          tip={tip && tip.type === active.type ? tip.text : null}
          onDismissTip={() => setTip(null)}
        />
        <button className="page-count" onClick={() => setPanel('stats')}>
          {page
            ? `Page ${page} of ${pages}`
            : `${pages} ${pages === 1 ? 'page' : 'pages'}`}
        </button>
      </footer>

      <input
        ref={fileInput}
        type="file"
        hidden
        multiple
        accept=".fountain,.spmd,.fdx,.txt,.md,.json,text/plain"
        onChange={(e) => {
          void importFiles([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
      {dropping && <div className="drop">Drop to import</div>}

      {panel === 'info' && (
        <InfoDialog
          info={script.info}
          onSave={(info) => dispatch({ type: 'info', info, now: Date.now() })}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'stats' && (
        <StatsDialog
          stats={stats}
          pages={pages}
          notes={script.characterNotes ?? {}}
          onNote={(name, text) => dispatch({ type: 'note', name, text, now: Date.now() })}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'export' && (
        <ExportDialog
          script={script}
          scripts={state.scripts}
          onDone={(text) => setToast({ text })}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'help' && (
        <HelpDialog onExample={openExample} onClose={() => setPanel(null)} />
      )}
    </div>
  );
}
