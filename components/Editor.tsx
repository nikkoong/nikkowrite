import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { BlockType, ScriptBlock } from '../types';
import { BlockInput } from './BlockInput';
import { Header, ScriptInfo } from './Toolbar';
import { StatsModal } from './StatsModal';

const STORAGE_KEY = 'nikkowrite_script';
const SCRIPT_INFO_KEY = 'nikkowrite_script_info';

// Load blocks from localStorage
const loadFromStorage = (): ScriptBlock[] | null => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Failed to load from storage:', e);
  }
  return null;
};

// Save blocks to localStorage
const saveToStorage = (blocks: ScriptBlock[]) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(blocks));
  } catch (e) {
    console.error('Failed to save to storage:', e);
  }
};

// Load script info from localStorage
const loadScriptInfo = (): ScriptInfo => {
  try {
    const saved = localStorage.getItem(SCRIPT_INFO_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.error('Failed to load script info:', e);
  }
  return {
    title: 'Untitled Screenplay',
    author: '',
    draftDate: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  };
};

// Save script info to localStorage
const saveScriptInfo = (info: ScriptInfo) => {
  try {
    localStorage.setItem(SCRIPT_INFO_KEY, JSON.stringify(info));
  } catch (e) {
    console.error('Failed to save script info:', e);
  }
};

// Auto-detect block type based on content
const detectBlockType = (content: string): BlockType | null => {
  const trimmed = content.trim();
  
  // Scene heading: starts with INT., EXT., INT./EXT., or I/E
  if (/^(INT\.|EXT\.|INT\.\/EXT\.|I\/E)/i.test(trimmed)) {
    return BlockType.SCENE_HEADING;
  }
  
  // Parenthetical: wrapped in parentheses
  if (/^\(.*\)$/.test(trimmed)) {
    return BlockType.PARENTHETICAL;
  }
  
  // Transition: ends with TO:
  if (/TO:$/i.test(trimmed)) {
    return BlockType.TRANSITION;
  }
  
  // Character: all caps (at least 2 chars, no lowercase)
  if (trimmed.length >= 2 && /^[A-Z][A-Z0-9\s\.'-]+$/.test(trimmed) && !/[a-z]/.test(trimmed)) {
    if (trimmed.length <= 30 && !trimmed.includes('. ')) {
      return BlockType.CHARACTER;
    }
  }
  
  return null;
};

export const Editor: React.FC = () => {
  const [blocks, setBlocks] = useState<ScriptBlock[]>(() => {
    const saved = loadFromStorage();
    if (saved) return saved;
    
    return [
      { id: uuidv4(), type: BlockType.SCENE_HEADING, content: 'INT. COFFEE SHOP - DAY' },
      { id: uuidv4(), type: BlockType.ACTION, content: 'Rain patters against the window. The espresso machine HISSES.' },
      { id: uuidv4(), type: BlockType.CHARACTER, content: 'BARISTA' },
      { id: uuidv4(), type: BlockType.DIALOGUE, content: 'Order for James?' }
    ];
  });
  
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [history, setHistory] = useState<ScriptBlock[][]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [showStats, setShowStats] = useState(false);
  const [scriptInfo, setScriptInfo] = useState<ScriptInfo>(loadScriptInfo);

  const containerRef = useRef<HTMLDivElement>(null);

  // Save to localStorage whenever blocks change
  useEffect(() => {
    saveToStorage(blocks);
  }, [blocks]);

  // Save script info whenever it changes
  useEffect(() => {
    saveScriptInfo(scriptInfo);
  }, [scriptInfo]);

  // History Management
  const saveToHistory = useCallback((newBlocks: ScriptBlock[]) => {
    setHistory(prev => {
      const current = prev.slice(0, historyIndex + 1);
      return [...current, newBlocks];
    });
    setHistoryIndex(prev => prev + 1);
  }, [historyIndex]);

  useEffect(() => {
    if (history.length === 0) {
      setHistory([blocks]);
      setHistoryIndex(0);
    }
  }, []);

  const handleUndo = () => {
    if (historyIndex > 0) {
      setBlocks(history[historyIndex - 1]);
      setHistoryIndex(historyIndex - 1);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      setBlocks(history[historyIndex + 1]);
      setHistoryIndex(historyIndex + 1);
    }
  };

  // Extract known characters and locations for autocomplete
  const { knownCharacters, knownLocations } = useMemo(() => {
    const chars = new Set<string>();
    const locs = new Set<string>();

    blocks.forEach(b => {
      if (b.type === BlockType.CHARACTER && b.content.trim().length > 1) {
        chars.add(b.content.trim().toUpperCase());
      }
      if (b.type === BlockType.SCENE_HEADING) {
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

  // Local autocomplete suggestions
  const getSuggestions = (block: ScriptBlock): string[] => {
    const val = block.content.toUpperCase();
    
    if (block.type === BlockType.CHARACTER) {
      if (!val) return knownCharacters.slice(0, 5);
      return knownCharacters.filter(c => c.startsWith(val) && c !== val).slice(0, 4);
    }

    if (block.type === BlockType.SCENE_HEADING) {
      if (val.length < 4 && !val.includes('.')) {
        return ['INT. ', 'EXT. ', 'INT./EXT. '].filter(p => p.startsWith(val));
      }
      
      const prefixMatch = val.match(/^(INT\.|EXT\.|INT\.\/EXT\.|I\/E)\s*(.*)/);
      if (prefixMatch) {
        const [, prefix, currentLoc] = prefixMatch;
        
        if (!val.includes(' - ')) {
          return knownLocations
            .filter(l => l.startsWith(currentLoc) && l !== currentLoc)
            .map(l => `${prefix} ${l}`)
            .slice(0, 4);
        }
        
        if (val.includes(' - ')) {
          const timePart = val.split(' - ').pop() || '';
          const times = ['DAY', 'NIGHT', 'CONTINUOUS', 'MOMENTS LATER', 'MORNING', 'EVENING'];
          return times.filter(t => t.startsWith(timePart) && t !== timePart);
        }
      }
    }
    
    return [];
  };

  const updateBlock = (id: string, content: string) => {
    setBlocks(prev => prev.map(b => b.id === id ? { ...b, content } : b));
  };

  const commitChange = (newBlocks: ScriptBlock[]) => {
    setBlocks(newBlocks);
    saveToHistory(newBlocks);
  };

  const handleKeyDown = (e: React.KeyboardEvent, id: string) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      
      const idx = blocks.findIndex(b => b.id === id);
      const currentBlock = blocks[idx];
      
      // If current block is empty CHARACTER, convert it to ACTION instead of creating new line
      // This lets users "break out" of character mode
      if (currentBlock.content.trim() === '' && currentBlock.type === BlockType.CHARACTER) {
        const updatedBlocks = [...blocks];
        updatedBlocks[idx] = { ...currentBlock, type: BlockType.ACTION };
        commitChange(updatedBlocks);
        return;
      }
      
      const detectedType = detectBlockType(currentBlock.content);
      let updatedBlocks = [...blocks];
      
      if (detectedType && detectedType !== currentBlock.type) {
        updatedBlocks[idx] = { ...currentBlock, type: detectedType };
      }
      
      const finalCurrentType = detectedType || currentBlock.type;
      
      // Smart flow for next line type
      let nextType = BlockType.ACTION;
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
    // Fountain format title page
    let titlePage = `Title: ${scriptInfo.title || 'Untitled Screenplay'}
Credit: Written by
Author: ${scriptInfo.author || 'Author Name'}
Draft date: ${scriptInfo.draftDate || new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}

`;

    const body = blocks.map(b => {
      if (b.type === BlockType.SCENE_HEADING) return '\n' + b.content.toUpperCase() + '\n';
      if (b.type === BlockType.CHARACTER) return '\n' + b.content.toUpperCase();
      if (b.type === BlockType.DIALOGUE) return b.content;
      if (b.type === BlockType.PARENTHETICAL) return '(' + b.content.replace(/^\(|\)$/g, '') + ')';
      if (b.type === BlockType.TRANSITION) return '\n' + b.content.toUpperCase() + '\n';
      return '\n' + b.content;
    }).join('\n');

    const text = titlePage + body;
    const filename = (scriptInfo.title || 'script').replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();

    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.fountain`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    const title = scriptInfo.title || 'UNTITLED SCREENPLAY';
    const author = scriptInfo.author || 'Author Name';
    const draftDate = scriptInfo.draftDate || new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    // Build formatted screenplay HTML with title page
    let html = `
<!DOCTYPE html>
<html>
<head>
  <title>${title}</title>
  <style>
    @page { size: letter; margin: 1in 1in 1in 1.5in; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Courier New', Courier, monospace; font-size: 12pt; line-height: 1; }
    
    /* Title Page */
    .title-page {
      height: 100vh;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      text-align: center;
      page-break-after: always;
    }
    .title-page .title {
      font-size: 14pt;
      font-weight: bold;
      text-transform: uppercase;
      text-decoration: underline;
      margin-bottom: 48pt;
    }
    .title-page .written-by {
      font-size: 12pt;
      margin-bottom: 12pt;
    }
    .title-page .author {
      font-size: 12pt;
      margin-bottom: 48pt;
    }
    .title-page .draft-date {
      font-size: 12pt;
    }
    
    /* Script Content */
    .scene { text-transform: uppercase; font-weight: bold; margin: 24pt 0 12pt 0; }
    .action { margin: 12pt 0; }
    .character { text-transform: uppercase; text-align: center; margin: 24pt 0 0 0; padding-left: 2in; }
    .dialogue { text-align: left; margin: 0; padding: 0 1.5in 0 1in; max-width: 4in; margin-left: auto; margin-right: auto; }
    .parenthetical { text-align: left; font-style: normal; margin: 0; padding: 0 1.75in 0 1.25in; max-width: 3in; margin-left: auto; margin-right: auto; }
    .transition { text-transform: uppercase; text-align: right; margin: 24pt 0; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>

<!-- Title Page -->
<div class="title-page">
  <div class="title">${title.toUpperCase()}</div>
  <div class="written-by">Written by</div>
  <div class="author">${author}</div>
  <div class="draft-date">${draftDate}</div>
</div>

<!-- Script Content -->
`;

    blocks.forEach(block => {
      const content = block.content.trim();
      if (!content) return;
      
      const escaped = content.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      
      switch (block.type) {
        case BlockType.SCENE_HEADING:
          html += `<div class="scene">${escaped}</div>\n`;
          break;
        case BlockType.ACTION:
          html += `<div class="action">${escaped}</div>\n`;
          break;
        case BlockType.CHARACTER:
          html += `<div class="character">${escaped}</div>\n`;
          break;
        case BlockType.DIALOGUE:
          html += `<div class="dialogue">${escaped}</div>\n`;
          break;
        case BlockType.PARENTHETICAL:
          const paren = escaped.startsWith('(') ? escaped : `(${escaped})`;
          html += `<div class="parenthetical">${paren}</div>\n`;
          break;
        case BlockType.TRANSITION:
          html += `<div class="transition">${escaped}</div>\n`;
          break;
        default:
          html += `<div class="action">${escaped}</div>\n`;
      }
    });

    html += `</body></html>`;

    // Open in new window for printing to PDF
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(html);
      printWindow.document.close();
      // Small delay to ensure content is rendered
      setTimeout(() => {
        printWindow.focus();
        printWindow.print();
      }, 300);
    } else {
      alert('Please allow popups to export PDF');
    }
  };

  const handleSuggestionSelect = (blockId: string, text: string) => {
    const idx = blocks.findIndex(b => b.id === blockId);
    const currentBlock = blocks[idx];
    
    let updatedBlocks = blocks.map(b => b.id === blockId ? { ...b, content: text } : b);
    
    if (currentBlock.type === BlockType.CHARACTER) {
      const newBlock: ScriptBlock = { id: uuidv4(), type: BlockType.DIALOGUE, content: '' };
      updatedBlocks.splice(idx + 1, 0, newBlock);
      commitChange(updatedBlocks);
      setActiveBlockId(newBlock.id);
    } else {
      setBlocks(updatedBlocks);
    }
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

  return (
    <div className="flex flex-col h-full bg-[#111] text-[#ddd] font-screenplay">
      <Header
        onExportFountain={handleExportFountain}
        onExportPDF={handleExportPDF}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onStats={() => setShowStats(true)}
        scriptInfo={scriptInfo}
        onScriptInfoChange={setScriptInfo}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
      />

      <StatsModal
        isOpen={showStats}
        onClose={() => setShowStats(false)}
        blocks={blocks}
        onNavigateToBlock={handleNavigateToBlock}
      />

      <div 
        ref={containerRef}
        className="flex-1 overflow-y-auto no-scrollbar bg-[#1a1a1a]"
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
              onSuggestionSelect={(text) => handleSuggestionSelect(block.id, text)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
