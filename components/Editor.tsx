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

// Common screenplay transitions
const TRANSITIONS = [
  'CUT TO:',
  'FADE TO:',
  'FADE IN:',
  'FADE OUT.',
  'FADE OUT:',
  'DISSOLVE TO:',
  'SMASH CUT TO:',
  'MATCH CUT TO:',
  'JUMP CUT TO:',
  'WIPE TO:',
  'IRIS IN:',
  'IRIS OUT:',
  'FADE TO BLACK.',
  'FADE TO BLACK:',
  'FADE TO WHITE.',
  'FADE TO WHITE:',
  'CUT TO BLACK.',
  'CUT TO BLACK:',
  'TIME CUT:',
  'FLASH CUT TO:',
  'QUICK CUT TO:',
  'INTERCUT:',
  'INTERCUT WITH:',
  'BACK TO:',
  'CONTINUOUS:',
  'MOMENTS LATER:',
  'LATER:',
  'THE END',
  'THE END.',
  'END CREDITS',
  'TITLE CARD:',
  'SUPER:',
  'TITLE:',
  'CHYRON:',
  'TEXT:',
];

// Common shot types that should be detected as SHOT block type
const SHOTS = [
  'ANGLE ON',
  'CLOSE ON',
  'CLOSE UP',
  'CLOSEUP',
  'CU -',
  'ECU -',
  'EXTREME CLOSE UP',
  'WIDE SHOT',
  'WIDE ON',
  'MEDIUM SHOT',
  'MED SHOT',
  'POV',
  'POV -',
  'INSERT -',
  'INSERT:',
  'FLASHBACK',
  'FLASH BACK',
  'END FLASHBACK',
  'FLASHFORWARD',
  'FLASH FORWARD',
  'END FLASHFORWARD',
  'DREAM SEQUENCE',
  'END DREAM SEQUENCE',
  'FANTASY',
  'END FANTASY',
  'MONTAGE',
  'END MONTAGE',
  'SERIES OF SHOTS',
  'END SERIES OF SHOTS',
  'BACK TO SCENE',
  'BACK TO PRESENT',
  'RESUME:',
  'LATER',
  'MOMENTS LATER',
  'CONTINUOUS',
  'SAME TIME',
  'SPLIT SCREEN',
  'END SPLIT SCREEN',
  'FREEZE FRAME',
  'SLOW MOTION',
  'END SLOW MOTION',
  'TIME LAPSE',
  'STOCK SHOT',
  'ARCHIVAL FOOTAGE',
];

// Auto-detect block type based on content
const detectBlockType = (content: string): BlockType | null => {
  const trimmed = content.trim();
  const upper = trimmed.toUpperCase();
  
  // Scene heading: starts with INT., EXT., INT./EXT., I/E, or EST.
  if (/^(INT\.|EXT\.|INT\.\/EXT\.|EXT\.\/INT\.|I\/E\.|E\/I\.|INT\s|EXT\s|EST\.)/i.test(trimmed)) {
    return BlockType.SCENE_HEADING;
  }
  
  // Parenthetical: wrapped in parentheses
  if (/^\(.*\)$/.test(trimmed)) {
    return BlockType.PARENTHETICAL;
  }
  
  // Transition: check against common transitions list or ends with TO: or OUT. or IN:
  if (TRANSITIONS.some(t => upper === t || upper === t.replace(/[:.]/g, ''))) {
    return BlockType.TRANSITION;
  }
  if (/TO:$/i.test(trimmed) || /^FADE (IN|OUT)/i.test(trimmed)) {
    return BlockType.TRANSITION;
  }
  
  // Shot: check against common shot types
  if (SHOTS.some(s => upper.startsWith(s))) {
    return BlockType.SHOT;
  }
  
  // Character: all caps (at least 2 chars, no lowercase), with optional (V.O.), (O.S.), (O.C.), (CONT'D)
  const charPattern = /^[A-Z][A-Z0-9\s\.'\-]+(\s*\((V\.O\.|O\.S\.|O\.C\.|CONT'D|CONT\.?|VO|OS|OC)\))?$/;
  if (trimmed.length >= 2 && charPattern.test(trimmed) && !/[a-z]/.test(trimmed)) {
    if (trimmed.length <= 40 && !trimmed.includes('. ')) {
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
      const cursorAtStart = (e as any).cursorAtStart === true;
      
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

    // Count scenes for numbering
    let sceneNumber = 0;

    // Build formatted screenplay HTML with title page
    // Standard screenplay format: 
    // - Character names: centered, about 4.2" from left edge (2.2" from margin)
    // - Dialogue: 2.9" from left edge, max 3.5" wide
    // - Parentheticals: 3.1" from left, max 2.5" wide
    let html = `
<!DOCTYPE html>
<html>
<head>
  <title>${title}</title>
  <style>
    @page { 
      size: letter; 
      margin: 1in 1in 1in 1.5in;
      @top-right {
        content: counter(page) ".";
        font-family: 'Courier New', Courier, monospace;
        font-size: 12pt;
      }
    }
    @page:first {
      @top-right {
        content: "";
      }
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { 
      font-family: 'Courier New', Courier, monospace; 
      font-size: 12pt; 
      line-height: 1.1;
      counter-reset: page;
    }
    
    /* Page number for browsers that don't support @page */
    .page-number {
      position: running(pageNumber);
      font-size: 12pt;
    }
    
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
    
    /* Script Content - Standard screenplay format */
    .script-content {
      max-width: 6in;
      margin: 0 auto;
    }
    .scene { 
      text-transform: uppercase; 
      font-weight: bold; 
      margin: 24pt 0 12pt 0;
      display: flex;
      justify-content: space-between;
    }
    .scene-text {
      flex: 1;
    }
    .scene-number {
      font-weight: bold;
      min-width: 30pt;
      text-align: right;
    }
    .scene-number-left {
      font-weight: bold;
      min-width: 30pt;
      text-align: left;
      margin-right: 12pt;
    }
    .action { 
      margin: 12pt 0; 
    }
    .character { 
      text-transform: uppercase; 
      margin: 18pt 0 0 0;
      padding-left: 2.5in;
    }
    .dialogue { 
      margin: 0;
      padding-left: 1.5in;
      padding-right: 1.5in;
    }
    .parenthetical { 
      margin: 0;
      padding-left: 2in;
      padding-right: 2in;
    }
    .transition { 
      text-transform: uppercase; 
      text-align: right; 
      margin: 24pt 0; 
    }
    .shot {
      text-transform: uppercase;
      font-weight: bold;
      margin: 18pt 0 12pt 0;
    }
    @media print { 
      body { margin: 0; }
    }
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
<div class="script-content">
`;

    blocks.forEach(block => {
      const content = block.content.trim();
      if (!content) return;
      
      const escaped = content.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      
      switch (block.type) {
        case BlockType.SCENE_HEADING:
          sceneNumber++;
          html += `<div class="scene"><span class="scene-number-left">${sceneNumber}</span><span class="scene-text">${escaped}</span><span class="scene-number">${sceneNumber}</span></div>\n`;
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
        case BlockType.SHOT:
          html += `<div class="shot">${escaped}</div>\n`;
          break;
        default:
          html += `<div class="action">${escaped}</div>\n`;
      }
    });

    html += `</div></body></html>`;

    // Create a blob and open in new tab for printing
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const printWindow = window.open(url, '_blank');
    
    if (printWindow) {
      printWindow.onload = () => {
        setTimeout(() => {
          printWindow.focus();
          printWindow.print();
          // Clean up the blob URL after a delay
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, 500);
      };
    } else {
      // Fallback: download the HTML file if popup is blocked
      const a = document.createElement('a');
      a.href = url;
      const filename = (scriptInfo.title || 'script').replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
      a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.html`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      alert('Popup blocked. HTML file downloaded instead. Open it in a browser and use Print > Save as PDF.');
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
