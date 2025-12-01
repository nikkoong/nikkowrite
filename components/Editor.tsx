import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { BlockType, ScriptBlock } from '../types';
import { BlockInput } from './BlockInput';
import { Toolbar } from './Toolbar';
import { StatsModal } from './StatsModal';

export const Editor: React.FC = () => {
  const [blocks, setBlocks] = useState<ScriptBlock[]>([
    { id: uuidv4(), type: BlockType.SCENE_HEADING, content: 'INT. COFFEE SHOP - DAY' },
    { id: uuidv4(), type: BlockType.ACTION, content: 'Rain patters against the window. The espresso machine HISSES.' },
    { id: uuidv4(), type: BlockType.CHARACTER, content: 'BARISTA' },
    { id: uuidv4(), type: BlockType.DIALOGUE, content: 'Order for James?' }
  ]);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [showStats, setShowStats] = useState(false);
  
  // Undo/Redo Stacks
  const [history, setHistory] = useState<ScriptBlock[][]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);

  // --- History Management ---
  const saveToHistory = useCallback((newBlocks: ScriptBlock[]) => {
    setHistory(prev => {
        const current = prev.slice(0, historyIndex + 1);
        return [...current, newBlocks];
    });
    setHistoryIndex(prev => prev + 1);
  }, [historyIndex]);

  // Initial history save
  useEffect(() => {
    if (history.length === 0) {
        setHistory([blocks]);
        setHistoryIndex(0);
    }
  }, []);

  const handleUndo = () => {
      if (historyIndex > 0) {
          const prevBlocks = history[historyIndex - 1];
          setBlocks(prevBlocks);
          setHistoryIndex(historyIndex - 1);
      }
  };

  const handleRedo = () => {
      if (historyIndex < history.length - 1) {
          const nextBlocks = history[historyIndex + 1];
          setBlocks(nextBlocks);
          setHistoryIndex(historyIndex + 1);
      }
  };

  // --- Auto-Extraction of Metadata for Autocomplete ---
  const { knownCharacters, knownLocations } = useMemo(() => {
    const chars = new Set<string>();
    const locs = new Set<string>();

    blocks.forEach(b => {
      if (b.type === BlockType.CHARACTER && b.content.trim().length > 1) {
        chars.add(b.content.trim().toUpperCase());
      }
      if (b.type === BlockType.SCENE_HEADING) {
         // Parse INT. OFFICE - DAY
         const clean = b.content.replace(/^(INT\.|EXT\.|INT\.\/EXT\.|I\/E)\s*/i, '');
         const locName = clean.split(' - ')[0];
         if (locName && locName.trim().length > 1) {
             locs.add(locName.trim().toUpperCase());
         }
      }
    });
    return { 
        knownCharacters: Array.from(chars).sort(), 
        knownLocations: Array.from(locs).sort() 
    };
  }, [blocks]);

  // --- Autocomplete Logic (Local Only) ---
  const getSuggestions = (block: ScriptBlock): string[] => {
      const val = block.content.toUpperCase();
      
      if (block.type === BlockType.CHARACTER) {
          if (!val) return knownCharacters.slice(0, 5); // Show recently used if empty? Or nothing.
          return knownCharacters.filter(c => c.startsWith(val) && c !== val).slice(0, 4);
      }

      if (block.type === BlockType.SCENE_HEADING) {
          // 1. Prefix suggestion
          if (val.length < 4 && !val.includes('.')) {
              return ['INT. ', 'EXT. ', 'INT./EXT. '].filter(p => p.startsWith(val));
          }
          
          // 2. Location suggestion (after prefix)
          const prefixMatch = val.match(/^(INT\.|EXT\.|INT\.\/EXT\.|I\/E)\s*(.*)/);
          if (prefixMatch) {
              const [_, prefix, currentLoc] = prefixMatch;
              
              // If we are at the end typing a location
              if (!val.includes(' - ')) {
                  return knownLocations
                      .filter(l => l.startsWith(currentLoc) && l !== currentLoc)
                      .map(l => `${prefix} ${l}`)
                      .slice(0, 4);
              }
              
              // 3. Time suggestion
              if (val.includes(' - ')) {
                  const timePart = val.split(' - ').pop() || '';
                  const times = ['DAY', 'NIGHT', 'CONTINUOUS', 'MOMENTS LATER', 'MORNING', 'EVENING'];
                  return times.filter(t => t.startsWith(timePart) && t !== timePart);
              }
          }
      }
      
      return [];
  };

  // --- Core Editor Actions ---

  const updateBlock = (id: string, content: string) => {
    setBlocks(prev => {
        const next = prev.map(b => b.id === id ? { ...b, content } : b);
        return next;
    });
  };

  // Commits state to history (call on significant actions)
  const commitChange = (newBlocks: ScriptBlock[]) => {
      setBlocks(newBlocks);
      saveToHistory(newBlocks);
  };

  const changeBlockType = (type: BlockType) => {
    if (!activeBlockId) return;
    const newBlocks = blocks.map(b => b.id === activeBlockId ? { ...b, type } : b);
    commitChange(newBlocks);
  };

  const handleKeyDown = (e: React.KeyboardEvent, id: string) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      
      const idx = blocks.findIndex(b => b.id === id);
      const currentBlock = blocks[idx];
      
      // Smart Type Flow
      let nextType = BlockType.ACTION;
      let nextContent = '';

      switch (currentBlock.type) {
        case BlockType.SCENE_HEADING:
          nextType = BlockType.ACTION;
          break;
        case BlockType.ACTION:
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
        case BlockType.SHOT:
          nextType = BlockType.ACTION;
          break;
      }

      const newBlock: ScriptBlock = { id: uuidv4(), type: nextType, content: nextContent };
      const newBlocks = [...blocks];
      newBlocks.splice(idx + 1, 0, newBlock);
      
      commitChange(newBlocks);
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

  const handleExport = () => {
      // Fountain format export
      const text = blocks.map(b => {
          if (b.type === BlockType.SCENE_HEADING) return '\n' + b.content.toUpperCase() + '\n';
          if (b.type === BlockType.CHARACTER) return '\n' + b.content.toUpperCase(); 
          if (b.type === BlockType.DIALOGUE) return b.content;
          if (b.type === BlockType.PARENTHETICAL) return '(' + b.content.replace(/^\(|\)$/g, '') + ')';
          if (b.type === BlockType.TRANSITION) return '\n' + b.content.toUpperCase() + ' TO:\n';
          return '\n' + b.content;
      }).join('\n');

      const blob = new Blob([text], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `script-${new Date().toISOString().slice(0,10)}.fountain`;
      a.click();
      URL.revokeObjectURL(url);
  };

  const activeBlock = blocks.find(b => b.id === activeBlockId);
  const activeSuggestions = activeBlock ? getSuggestions(activeBlock) : [];

  return (
    <div className="flex flex-col h-full bg-[#111] text-[#ddd] font-screenplay">
      <Toolbar 
        currentType={activeBlock?.type || BlockType.ACTION}
        onSetType={changeBlockType}
        onExport={handleExport}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onStats={() => setShowStats(true)}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
      />

      <div 
        ref={containerRef}
        className="flex-1 overflow-y-auto no-scrollbar pb-[50vh] bg-[#1a1a1a]"
      >
        <div className="max-w-3xl mx-auto min-h-[90vh] bg-[#fcfcfc] dark:bg-[#111] shadow-2xl pt-8 pb-32 px-2 transition-colors duration-500">
            {blocks.map((block) => (
                <BlockInput
                    key={block.id}
                    block={block}
                    isActive={block.id === activeBlockId}
                    suggestions={block.id === activeBlockId ? activeSuggestions : []}
                    onChange={updateBlock}
                    onKeyDown={handleKeyDown}
                    onFocus={setActiveBlockId}
                    onSuggestionSelect={(text) => {
                        updateBlock(block.id, text);
                    }}
                />
            ))}
        </div>
      </div>

      <StatsModal 
        isOpen={showStats} 
        onClose={() => setShowStats(false)}
        blocks={blocks}
        knownCharacters={knownCharacters}
        knownLocations={knownLocations}
      />
    </div>
  );
};