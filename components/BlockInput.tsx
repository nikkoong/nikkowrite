import React, { useEffect, useRef, useState } from 'react';
import { BlockType, ScriptBlock } from '../types';
import { BLOCK_TYPE_LABELS, isUppercaseType } from '../services/screenplayRules';
import ElementTypePicker from './ElementTypePicker';

interface BlockInputProps {
  block: ScriptBlock;
  isActive: boolean;
  suggestions: string[];
  onChange: (id: string, content: string) => void;
  onKeyDown: (e: React.KeyboardEvent, id: string, cursorAtStart: boolean) => void;
  onFocus: (id: string) => void;
  onSuggestionSelect: (text: string) => void;
  onPasteLines?: (id: string, lines: string[]) => void;
  onTypeOverride?: (id: string, type: BlockType) => void;
}

export const BlockInput: React.FC<BlockInputProps> = ({
  block,
  isActive,
  suggestions,
  onChange,
  onKeyDown,
  onFocus,
  onSuggestionSelect,
  onPasteLines,
  onTypeOverride
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Auto-resize textarea
  const adjustHeight = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  };

  useEffect(() => {
    adjustHeight();
  }, [block.content, block.type]);

  useEffect(() => {
    if (isActive && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isActive]);

  // Determine styling based on block type
  const getStyles = () => {
    // Base styles: large enough for touch, clean text
    const base = "w-full bg-transparent outline-none resize-none overflow-hidden font-screenplay text-[17px] leading-relaxed transition-all duration-200 placeholder-neutral-700/30";
    
    switch (block.type) {
      case BlockType.SCENE_HEADING:
        return `${base} uppercase font-bold text-slate-900 dark:text-slate-100 mt-6 mb-2 border-b border-transparent`;
      case BlockType.ACTION:
        return `${base} text-slate-900 dark:text-slate-200 mb-2`;
      case BlockType.CHARACTER:
        // Center for character. Padding top to separate from action.
        return `${base} uppercase font-bold text-center w-3/4 mx-auto mt-4 pt-2 text-slate-900 dark:text-slate-100`;
      case BlockType.DIALOGUE:
        // Center for dialogue
        return `${base} text-center w-5/6 mx-auto mb-1 text-slate-900 dark:text-slate-200`;
      case BlockType.PARENTHETICAL:
        return `${base} text-center w-2/3 mx-auto mb-0 italic text-slate-600 dark:text-slate-400 text-[15px]`;
      case BlockType.TRANSITION:
        return `${base} uppercase text-right font-bold mt-4 mb-2 text-slate-900 dark:text-slate-100`;
      case BlockType.SHOT:
        return `${base} uppercase font-bold mt-4 mb-2 text-slate-900 dark:text-slate-100`;
      default:
        return base;
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    let val = e.target.value;

    // IMPORTANT: Strip any newlines - each block should be single line
    // If user somehow gets a newline in, remove it
    val = val.replace(/\n/g, '');

    // Only force uppercase for specific block types - NOT action or dialogue
    // This ensures text stays as typed when converting from character to action
    if (isUppercaseType(block.type)) {
      val = val.toUpperCase();
    }

    // Parenthetical auto-wrap visual aid logic is complex, sticking to raw text for stability

    onChange(block.id, val);
  };

  // Multi-line paste: fan each pasted line out into its own typed block
  // instead of collapsing everything into the current block.
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const text = e.clipboardData.getData('text/plain');
    if (!text || !text.includes('\n') || !onPasteLines) return;
    e.preventDefault();
    const lines = text
      .replace(/\r/g, '')
      .split('\n')
      .map(l => l.trim())
      .filter(l => l.length > 0);
    if (lines.length > 0) {
      onPasteLines(block.id, lines);
    }
  };

  // Intercept Enter key at the lowest level to ensure it never creates newlines in textarea
  const handleKeyDownInternal = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault(); // Always prevent default newline behavior

      // Pass cursor position info to parent for smart insert
      const cursorPos = textareaRef.current?.selectionStart ?? 0;
      onKeyDown(e, block.id, cursorPos === 0 && block.content.length > 0);
      return;
    }
    onKeyDown(e, block.id, false);
  };

  return (
    <div className="relative group px-4 md:px-16 lg:px-24" data-block-id={block.id}>
       
      {/* Autocomplete Overlay */}
      {isActive && suggestions.length > 0 && (
          <div className="absolute top-full left-0 right-0 z-20 flex justify-center pointer-events-none">
             <div className="flex flex-wrap gap-2 justify-center bg-neutral-800/90 backdrop-blur-md p-2 rounded-lg shadow-xl mt-1 border border-neutral-700 pointer-events-auto max-w-[90vw]">
                {suggestions.map((s, idx) => (
                    <button
                        key={idx}
                        onClick={() => onSuggestionSelect(s)}
                        className="px-3 py-1.5 bg-neutral-700 hover:bg-neutral-600 active:bg-neutral-500 text-slate-100 text-sm font-mono rounded shadow-sm transition-colors border border-neutral-600"
                    >
                        {s}
                    </button>
                ))}
             </div>
          </div>
      )}

      <textarea
        ref={textareaRef}
        value={block.content}
        onChange={handleChange}
        onKeyDown={handleKeyDownInternal}
        onPaste={handlePaste}
        onFocus={() => {
          setPickerOpen(false);
          onFocus(block.id);
        }}
        rows={1}
        aria-label={`${block.type.charAt(0)}${block.type.slice(1).toLowerCase().replace('_', ' ')} line`}
        className={getStyles()}
        placeholder={block.type === BlockType.SCENE_HEADING ? "INT. LOCATION - DAY" : ""}
        spellCheck={false}
        autoCapitalize={block.type === BlockType.ACTION || block.type === BlockType.DIALOGUE || block.type === BlockType.PARENTHETICAL ? "sentences" : "characters"}
        autoComplete="off"
        autoCorrect="off"
      />
      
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
          pickerOpen && isActive ? 'opacity-100' : 'opacity-0 group-focus-within:opacity-60'
        } ${block.locked ? 'text-amber-500 dark:text-amber-400' : 'text-purple-500 dark:text-purple-400'}`}
      >
        {block.type.substring(0, 3)}
        {block.locked ? '*' : ''}
      </button>

      {pickerOpen && isActive && onTypeOverride && (
        <ElementTypePicker
          currentType={block.type}
          onSelect={type => {
            setPickerOpen(false);
            onTypeOverride(block.id, type);
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
};
