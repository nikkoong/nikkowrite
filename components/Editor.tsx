import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { BlockType, ScriptBlock, SavedScript, ScriptInfo } from '../types';
import { BlockInput } from './BlockInput';
import { Header } from './Toolbar';
import { StatsModal } from './StatsModal';
import { ScriptMenu } from './ScriptMenu';
import { parseFountain, extractTitleFromFountain, extractAuthorFromFountain, extractDraftDateFromFountain } from '../services/fountainParser';
import { detectBlockType, isUppercaseType } from '../services/screenplayRules';
import { withTypeOverride, withEditedContent } from '../services/blocks';
import {
  downloadFountainFile,
  buildPrintableHtml,
  printHtml,
  downloadHtmlBackup,
} from '../services/exporters';
import { loadLibrary, saveLibrary } from '../services/storage';

const MAX_HISTORY = 100;
const AUTOSAVE_DELAY_MS = 500;
const TYPE_COALESCE_MS = 700;
const DEFAULT_TITLE = 'Untitled Screenplay';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

// Generate unique title (avoid conflicts)
const generateUniqueTitle = (baseTitle: string, existingTitles: string[]): string => {
  const lowerTitles = existingTitles.map(t => t.toLowerCase());

  if (!lowerTitles.includes(baseTitle.toLowerCase())) {
    return baseTitle;
  }

  let counter = 2;
  while (lowerTitles.includes(`${baseTitle.toLowerCase()} ${counter}`)) {
    counter++;
  }
  return `${baseTitle} ${counter}`;
};

// Create default starting blocks
const createDefaultBlocks = (): ScriptBlock[] => [
  { id: uuidv4(), type: BlockType.ACTION, content: '' }
];

// Create default script info
const createDefaultScriptInfo = (title: string = DEFAULT_TITLE): ScriptInfo => ({
  title,
  author: '',
  draftDate: ''
});

const createScript = (title?: string): SavedScript => ({
  id: uuidv4(),
  info: createDefaultScriptInfo(title),
  blocks: createDefaultBlocks(),
  lastModified: Date.now()
});

interface HistoryState {
  stack: ScriptBlock[][];
  index: number;
}

export const Editor: React.FC = () => {
  const [ready, setReady] = useState(false);
  const [savedScripts, setSavedScripts] = useState<SavedScript[]>([]);
  const [currentScriptId, setCurrentScriptId] = useState<string | null>(null);
  const [showScriptMenu, setShowScriptMenu] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryState>({ stack: [], index: -1 });
  const [saveState, setSaveState] = useState<SaveState>('idle');

  // Refs mirroring state for event listeners and cross-callback access
  const savedScriptsRef = useRef(savedScripts);
  const currentScriptIdRef = useRef(currentScriptId);
  useEffect(() => {
    savedScriptsRef.current = savedScripts;
    currentScriptIdRef.current = currentScriptId;
  }, [savedScripts, currentScriptId]);
  const lastCommitRef = useRef<{ key: string | null; time: number }>({ key: null, time: 0 });

  // Initialize: load library from IndexedDB (migrating legacy localStorage), create first script if needed
  useEffect(() => {
    let cancelled = false;
    loadLibrary()
      .then(({ scripts: loaded, currentId }) => {
        if (cancelled) return;
        let lib = loaded;
        let id: string | null =
          currentId && loaded.some(s => s.id === currentId) ? currentId : null;

        if (lib.length === 0) {
          const script = createScript();
          lib = [script];
          id = script.id;
        } else if (!id) {
          id = [...lib].sort((a, b) => b.lastModified - a.lastModified)[0].id;
        }

        setSavedScripts(lib);
        setCurrentScriptId(id);
        const current = lib.find(s => s.id === id)!;
        setHistory({ stack: [current.blocks], index: 0 });
        setActiveBlockId(null);
        setReady(true);
      })
      .catch(e => {
        console.error('Failed to initialize library:', e);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Derived single source of truth: blocks & info come straight from the library
  const currentScript = useMemo(
    () => savedScripts.find(s => s.id === currentScriptId) ?? null,
    [savedScripts, currentScriptId]
  );
  const blocks = useMemo(() => currentScript?.blocks ?? [], [currentScript]);
  const scriptInfo = useMemo(
    () => currentScript?.info ?? createDefaultScriptInfo(''),
    [currentScript]
  );

  // Patch the current script inside the library. `stamp: false` avoids bumping
  // lastModified for non-edit operations.
  const setCurrentScriptState = useCallback(
    (
      updater: (prev: SavedScript) => SavedScript,
      options?: { stamp?: boolean }
    ) => {
      const stamp = options?.stamp !== false;
      setSavedScripts(prev =>
        prev.map(s => {
          if (s.id !== currentScriptIdRef.current) return s;
          const next = updater(s);
          return stamp ? { ...next, lastModified: Date.now() } : next;
        })
      );
    },
    []
  );

  const setBlocks = useCallback(
    (
      updaterOrBlocks: ScriptBlock[] | ((prev: ScriptBlock[]) => ScriptBlock[]),
      options?: { stamp?: boolean }
    ) => {
      setCurrentScriptState(
        s => ({
          ...s,
          blocks:
            typeof updaterOrBlocks === 'function'
              ? updaterOrBlocks(s.blocks)
              : updaterOrBlocks,
        }),
        options
      );
    },
    [setCurrentScriptState]
  );

  // History Management -------------------------------------------------------

  /**
   * Push a snapshot of blocks onto undo history.
   * When coalesceKey matches a recent commit (i.e. continuous typing in the same
   * block within TYPE_COALESCE_MS), the top entry is replaced instead of pushed
   * so that typing produces one undo step rather than one per keystroke.
   */
  const commitHistory = useCallback((newBlocks: ScriptBlock[], coalesceKey?: string | null) => {
    const now = Date.now();
    const last = lastCommitRef.current;
    const coalesce =
      !!coalesceKey && last.key === coalesceKey && now - last.time < TYPE_COALESCE_MS;
    lastCommitRef.current = { key: coalesceKey ?? null, time: now };

    setHistory(h => {
      if (coalesce && h.stack.length > 0) {
        const stack = h.stack.slice(0, h.index + 1);
        stack[stack.length - 1] = newBlocks;
        return { stack, index: stack.length - 1 };
      }
      let stack = [...h.stack.slice(0, h.index + 1), newBlocks];
      const overflow = Math.max(0, stack.length - MAX_HISTORY);
      if (overflow > 0) stack = stack.slice(overflow);
      return { stack, index: stack.length - 1 };
    });
  }, []);

  const resetHistory = useCallback((initialBlocks: ScriptBlock[]) => {
    lastCommitRef.current = { key: null, time: 0 };
    setHistory({ stack: [initialBlocks], index: 0 });
  }, []);

  const handleUndo = useCallback(() => {
    const h = history;
    if (h.index <= 0) return;
    const idx = h.index - 1;
    lastCommitRef.current = { key: null, time: 0 };
    setHistory({ stack: h.stack, index: idx });
    setBlocks(h.stack[idx]);
  }, [history, setBlocks]);

  const handleRedo = useCallback(() => {
    const h = history;
    if (h.index >= h.stack.length - 1) return;
    const idx = h.index + 1;
    lastCommitRef.current = { key: null, time: 0 };
    setHistory({ stack: h.stack, index: idx });
    setBlocks(h.stack[idx]);
  }, [history, setBlocks]);

  // Global keyboard shortcuts: Cmd/Ctrl+Z undo, Cmd/Ctrl+Shift+Z / Ctrl+Y redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const target = e.target as HTMLElement | null;
      // Don't hijack native undo inside plain inputs (e.g. modal text fields)
      if (target && target.tagName === 'INPUT') return;
      const key = e.key.toLowerCase();
      if (key === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo(); else handleUndo();
      } else if (key === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  // Autosave -----------------------------------------------------------------
  // Debounced persist of the whole library to IndexedDB whenever it changes.

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      setSaveState('saving');
      saveLibrary(savedScripts, currentScriptId)
        .then(() => setSaveState('saved'))
        .catch(() => setSaveState('error'));
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [savedScripts, currentScriptId, ready]);

  // Flush pending saves immediately when the tab is hidden/closed
  useEffect(() => {
    const flush = () => {
      saveLibrary(savedScriptsRef.current, currentScriptIdRef.current).catch(() => {});
    };
    const onPageHide = () => flush();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // Script library actions ---------------------------------------------------

  // Handle script info changes with uniqueness check
  const handleScriptInfoChange = (newInfo: ScriptInfo) => {
    const existingTitles = savedScripts
      .filter(s => s.id !== currentScriptId)
      .map(s => s.info.title);

    if (existingTitles.some(t => t.toLowerCase() === newInfo.title.toLowerCase())) {
      newInfo = { ...newInfo, title: generateUniqueTitle(newInfo.title, existingTitles) };
    }

    setCurrentScriptState(s => ({ ...s, info: newInfo }));
  };

  // Handle new script
  const handleNewScript = () => {
    const title = generateUniqueTitle(DEFAULT_TITLE, savedScripts.map(s => s.info.title));
    const newScript = createScript(title);

    setSavedScripts(prev => [...prev, newScript]);
    setCurrentScriptId(newScript.id);
    // Do not patch blocks here: until React re-renders, the "current script" is
    // still the previous one, and patching it would blank that script.
    resetHistory(newScript.blocks);
    setActiveBlockId(newScript.blocks[0]?.id || null);
  };

  // Handle load script — no lastModified bump until the user actually edits
  const handleLoadScript = (id: string) => {
    const script = savedScripts.find(s => s.id === id);
    if (!script) return;

    setCurrentScriptId(id);
    setHistory({ stack: [script.blocks], index: 0 });
    setActiveBlockId(script.blocks[0]?.id || null);
  };

  // Handle delete script
  const handleDeleteScript = (id: string) => {
    const remaining = savedScripts.filter(s => s.id !== id);

    if (id === currentScriptId) {
      if (remaining.length > 0) {
        const mostRecent = [...remaining].sort((a, b) => b.lastModified - a.lastModified)[0];
        setCurrentScriptId(mostRecent.id);
        setHistory({ stack: [mostRecent.blocks], index: 0 });
        setActiveBlockId(mostRecent.blocks[0]?.id || null);
      } else {
        const existingTitles = remaining.map(s => s.info.title);
        const title = generateUniqueTitle(DEFAULT_TITLE, existingTitles);
        const newScript = createScript(title);
        remaining.push(newScript);

        setCurrentScriptId(newScript.id);
        setHistory({ stack: [newScript.blocks], index: 0 });
        setActiveBlockId(newScript.blocks[0]?.id || null);
      }
    }

    setSavedScripts(remaining);
  };

  // Handle import Fountain file
  const handleImportFountain = (content: string, filename: string) => {
    const parsedBlocks = parseFountain(content);

    // Extract title from content or use filename
    let title = extractTitleFromFountain(content);
    if (!title) {
      title = filename.replace(/\.(fountain|txt)$/i, '').replace(/[_-]/g, ' ');
    }

    title = generateUniqueTitle(title, savedScripts.map(s => s.info.title));
    const author = extractAuthorFromFountain(content) || '';
    const draftDate = extractDraftDateFromFountain(content) || '';

    const newScript: SavedScript = {
      id: uuidv4(),
      info: { title, author, draftDate },
      blocks: parsedBlocks.length > 0 ? parsedBlocks : createDefaultBlocks(),
      lastModified: Date.now()
    };

    setSavedScripts(prev => [...prev, newScript]);
    setCurrentScriptId(newScript.id);
    setHistory({ stack: [newScript.blocks], index: 0 });
    setActiveBlockId(newScript.blocks[0]?.id || null);
  };

  // Editing --------------------------------------------------------------------

  // Extract known characters and full scene headings for autocomplete
  const { knownCharacters, knownSceneHeadings } = useMemo(() => {
    const chars = new Set<string>();
    const scenes = new Set<string>();

    blocks.forEach(b => {
      if (b.type === BlockType.CHARACTER && b.content.trim().length > 1) {
        chars.add(b.content.trim().toUpperCase());
      }
      if (b.type === BlockType.SCENE_HEADING && b.content.trim().length > 5) {
        // Store the complete scene heading for suggestions
        scenes.add(b.content.trim().toUpperCase());
      }
    });

    return {
      knownCharacters: Array.from(chars).sort(),
      knownSceneHeadings: Array.from(scenes).sort()
    };
  }, [blocks]);

  // Local autocomplete suggestions
  const getSuggestions = (block: ScriptBlock): string[] => {
    const val = block.content.toUpperCase();

    if (block.type === BlockType.CHARACTER) {
      if (!val) return knownCharacters.slice(0, 5);
      return knownCharacters.filter(c => c.startsWith(val) && c !== val).slice(0, 4);
    }

    if (block.type === BlockType.SCENE_HEADING) {
      // Only suggest previously used complete scene headings
      // No suggestions for INT./EXT. prefixes or time of day - just full headings
      if (val.length >= 4) {
        return knownSceneHeadings
          .filter(s => s.startsWith(val) && s !== val)
          .slice(0, 4);
      }
    }

    return [];
  };

  // Typing: coalesced history entries so each burst of edits in a block is one undo step
  const updateBlock = useCallback(
    (id: string, content: string) => {
      const updated = withEditedContent(blocks, id, content);
      setBlocks(updated);
      commitHistory(updated, id);
    },
    [blocks, setBlocks, commitHistory]
  );

  // Structural changes (insert/delete blocks etc.) always get their own history entry
  const commitChange = useCallback(
    (newBlocks: ScriptBlock[]) => {
      setBlocks(newBlocks);
      commitHistory(newBlocks);
    },
    [setBlocks, commitHistory]
  );

  const handleKeyDown = (
    e: React.KeyboardEvent,
    id: string,
    cursorAtStart: boolean
  ) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();

      const idx = blocks.findIndex(b => b.id === id);
      const currentBlock = blocks[idx];

      // If cursor is at the start of a non-empty block, insert a new block BEFORE
      if (cursorAtStart) {
        const newBlock: ScriptBlock = { id: uuidv4(), type: BlockType.ACTION, content: '' };
        const updatedBlocks = [...blocks];
        updatedBlocks.splice(idx, 0, newBlock);
        commitChange(updatedBlocks);
        setActiveBlockId(newBlock.id);
        return;
      }

      // If current block is empty CHARACTER, convert it to ACTION instead of creating new line
      // This lets users "break out" of character mode
      if (currentBlock.content.trim() === '' && currentBlock.type === BlockType.CHARACTER) {
        const updatedBlocks = [...blocks];
        updatedBlocks[idx] = { ...currentBlock, type: BlockType.ACTION };
        commitChange(updatedBlocks);
        return;
      }

      const detectedType =
        currentBlock.locked ? null : detectBlockType(currentBlock.content);
      const updatedBlocks = [...blocks];

      if (detectedType && detectedType !== currentBlock.type) {
        updatedBlocks[idx] = { ...currentBlock, type: detectedType };
      }

      const finalCurrentType = detectedType || currentBlock.type;

      // Smart flow for next line type
      let nextType: BlockType;
      switch (finalCurrentType) {
        case BlockType.SCENE_HEADING:
          nextType = BlockType.ACTION;
          break;
        case BlockType.CHARACTER:
          nextType = BlockType.DIALOGUE;
          break;
        case BlockType.DIALOGUE:
          nextType = BlockType.CHARACTER;
          break;
        case BlockType.PARENTHETICAL:
          nextType = BlockType.DIALOGUE;
          break;
        case BlockType.TRANSITION:
          nextType = BlockType.SCENE_HEADING;
          break;
        default:
          nextType = BlockType.ACTION;
      }

      const newBlock: ScriptBlock = { id: uuidv4(), type: nextType, content: '' };
      updatedBlocks.splice(idx + 1, 0, newBlock);

      commitChange(updatedBlocks);
      setActiveBlockId(newBlock.id);
    }
    else if (e.key === 'Backspace') {
      const idx = blocks.findIndex(b => b.id === id);
      const currentBlock = blocks[idx];

      if (currentBlock.content === '' && blocks.length > 1) {
        e.preventDefault();
        const prevBlock = blocks[idx - 1];
        const newBlocks = blocks.filter(b => b.id !== id);

        commitChange(newBlocks);

        if (prevBlock) {
          setActiveBlockId(prevBlock.id);
        } else if (newBlocks.length > 0) {
          setActiveBlockId(newBlocks[0].id);
        }
      }
    }
  };

  const handleExportFountain = () => {
    downloadFountainFile(scriptInfo, blocks);
  };

  const handleExportPDF = () => {
    printHtml(buildPrintableHtml(scriptInfo, blocks));
  };

  const handleExportHtml = () => {
    downloadHtmlBackup(scriptInfo, blocks);
  };

  const handleSuggestionSelect = (blockId: string, text: string) => {
    const idx = blocks.findIndex(b => b.id === blockId);
    const currentBlock = blocks[idx];

    const updatedBlocks = withEditedContent(blocks, blockId, text);

    if (currentBlock.type === BlockType.CHARACTER) {
      const newBlock: ScriptBlock = { id: uuidv4(), type: BlockType.DIALOGUE, content: '' };
      updatedBlocks.splice(idx + 1, 0, newBlock);
    }
    commitChange(updatedBlocks);
    if (currentBlock.type === BlockType.CHARACTER) {
      const inserted = updatedBlocks[idx + 1];
      setActiveBlockId(inserted?.id || null);
    }
  };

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

  // Multi-line paste: first line fills the current block, each following line
  // becomes its own block, auto-typed with dialogue flowing after cues.
  const handlePasteLines = (blockId: string, lines: string[]) => {
    const idx = blocks.findIndex(b => b.id === blockId);
    if (idx < 0 || lines.length === 0) return;

    const updated = [...blocks];
    const firstType = detectBlockType(lines[0]) ?? updated[idx].type;
    updated[idx] = { ...updated[idx], type: firstType, content: lines[0], locked: false };

    let prevType = firstType;
    let cursor = idx + 1;
    for (const line of lines.slice(1)) {
      let type = detectBlockType(line);
      if (!type) {
        if (prevType === BlockType.CHARACTER || prevType === BlockType.PARENTHETICAL) {
          type = BlockType.DIALOGUE;
        } else if (prevType === BlockType.DIALOGUE) {
          type = BlockType.DIALOGUE;
        } else {
          type = BlockType.ACTION;
        }
      }
      const content = isUppercaseType(type) ? line.toUpperCase() : line;
      const newBlock: ScriptBlock = { id: uuidv4(), type, content };
      updated.splice(cursor++, 0, newBlock);
      prevType = type;
    }

    commitChange(updated);
    setActiveBlockId(updated[cursor - 1]?.id ?? null);
  };

  const activeBlock = blocks.find(b => b.id === activeBlockId);
  const activeSuggestions = activeBlock ? getSuggestions(activeBlock) : [];

  // Navigate to a specific block (for scene navigation)
  const handleNavigateToBlock = (blockId: string) => {
    setActiveBlockId(blockId);
    // Use setTimeout to allow the state to update before scrolling
    setTimeout(() => {
      const element = document.querySelector(`[data-block-id="${blockId}"]`);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
  };

  if (!ready) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-neutral-900 text-neutral-500 text-sm font-screenplay">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#111] text-[#ddd] font-screenplay">
      <Header
        onExportFountain={handleExportFountain}
        onExportPDF={handleExportPDF}
        onExportHtml={handleExportHtml}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onStats={() => setShowStats(true)}
        scriptInfo={scriptInfo}
        onScriptInfoChange={handleScriptInfoChange}
        canUndo={history.index > 0}
        canRedo={history.index < history.stack.length - 1}
        onOpenScriptMenu={() => setShowScriptMenu(true)}
        saveState={saveState}
      />

      <ScriptMenu
        isOpen={showScriptMenu}
        onClose={() => setShowScriptMenu(false)}
        savedScripts={savedScripts}
        currentScriptId={currentScriptId}
        onNewScript={handleNewScript}
        onLoadScript={handleLoadScript}
        onDeleteScript={handleDeleteScript}
        onImportFountain={handleImportFountain}
      />

      <StatsModal
        isOpen={showStats}
        onClose={() => setShowStats(false)}
        blocks={blocks}
        scriptId={currentScriptId ?? undefined}
        onNavigateToBlock={handleNavigateToBlock}
      />

      <div
        className="flex-1 overflow-y-auto no-scrollbar bg-[#1a1a1a]"
      >
        <div className="max-w-3xl mx-auto min-h-[90vh] bg-[#fcfcfc] dark:bg-[#111] shadow-2xl pt-8 pb-32 px-2 transition-colors duration-500 relative">
          {/* Placeholder for empty script */}
          {blocks.length === 1 && !blocks[0].content && !activeBlockId && (
            <div
              onClick={() => setActiveBlockId(blocks[0].id)}
              className="absolute top-8 left-0 right-0 px-4 md:px-16 lg:px-24 cursor-text pointer-events-auto"
            >
              <div className="text-slate-400/40 dark:text-slate-600/40 font-screenplay text-[17px] leading-relaxed uppercase font-bold">
                INT. YOUR FIRST SCENE HERE - NIGHT
              </div>
            </div>
          )}

          {blocks.map((block) => (
            <BlockInput
              key={block.id}
              block={block}
              isActive={block.id === activeBlockId}
              suggestions={block.id === activeBlockId ? activeSuggestions : []}
              onChange={updateBlock}
              onKeyDown={handleKeyDown}
              onFocus={setActiveBlockId}
              onSuggestionSelect={(text) => handleSuggestionSelect(block.id, text)}
              onPasteLines={handlePasteLines}
              onTypeOverride={handleTypeOverride}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
