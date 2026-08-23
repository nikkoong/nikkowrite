import React, { useEffect, useRef, useState } from 'react';
import { X, Lightbulb } from 'lucide-react';
import { BlockType, ScriptBlock } from '../types';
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
  // When the gutter badge activates an unfocused block, the focus effect on
  // the textarea fires synchronously; this flag lets that one programmatic
  // focus skip the picker-close so a single badge tap ends with the picker
  // visible.
  const keepPickerOnFocusRef = useRef(false);
  // Content snapshot for which the ghost was last dismissed (Escape/arrows/etc.).
  // The ghost returns automatically once content moves past that snapshot.
  const [ghostDismissedAt, setGhostDismissedAt] = useState<string | null>(null);
  // First-time micro-lesson: the single block+type a lesson is showing for.
  // Scoped to one block id AND type so exactly one block per type ever shows
  // it; clearing it on dismiss (or any other focus) ends that showing for
  // good, since the type is marked seen in storage at show time. Visibility
  // is derived at render time (no setState in effects); marking seen happens
  // in the focus/picker event path.
  const [lessonShown, setLessonShown] = useState<{ id: string; type: BlockType } | null>(null);

  const showLesson =
    isActive &&
    lessonShown !== null &&
    lessonShown.id === block.id &&
    lessonShown.type === block.type;

  // Event path for showing a lesson: called on focus (and type override) of a
  // block whose lesson has not been seen yet. Marks it seen immediately and
  // pins the tooltip to this exact block, so it renders at most once per type
  // per browser - on this one block only.
  const maybeShowLesson = (type: BlockType) => {
    if (!hasSeenLesson(window.localStorage, type)) {
      markLessonSeen(window.localStorage, type);
      setLessonShown({ id: block.id, type });
    }
  };

  // Inline ghost completion: derived from the top suggestion candidate.
  const ghost =
    isActive && ghostDismissedAt !== block.content
      ? computeGhostCompletion(block.content, suggestions)
      : null;

  // Auto-resize textarea
  const adjustHeight = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  };

  useEffect(() => {
    adjustHeight();
  }, [block.content, block.type, ghost]);

  // Reflect ghost state in the DOM. While a ghost is showing, the textarea's
  // live value is block.content + ghost with the ghost portion selected, so a
  // keystroke replaces exactly the suggestion. Applied in a zero-timeout
  // task because React's post-change-event controlled-value restoration
  // re-enforces block.content after effects run and would wipe a synchronous
  // write; by timeout time the DOM settles and the suffix sticks.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    const t = window.setTimeout(() => {
      if (ghost && isActive) {
        const target = block.content + ghost;
        const start = block.content.length;
        if (el.value !== target || el.selectionStart !== start || el.selectionEnd !== target.length) {
          el.value = target;
          el.setSelectionRange(start, target.length);
        }
      } else if (el.value !== block.content) {
        el.value = block.content;
      }
    }, 0);
    return () => window.clearTimeout(t);
  });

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

  const cancelGhost = () => {
    const el = textareaRef.current;
    setGhostDismissedAt(block.content);
    if (el) {
      el.value = block.content;
      el.setSelectionRange(el.value.length, el.value.length);
    }
  };

  // Intercept Enter key at the lowest level to ensure it never creates newlines in textarea
  const handleKeyDownInternal = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Ghost completion keyboard behavior
    if (ghost && isActive) {
      if (e.key === 'Tab') {
        e.preventDefault();
        const accepted = block.content + ghost;
        onChange(block.id, accepted);
        // Collapse the caret to the end immediately; the committed content
        // now equals the live DOM value so no further reconciliation is due.
        const el = textareaRef.current;
        if (el) {
          el.value = accepted;
          el.setSelectionRange(accepted.length, accepted.length);
        }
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

      {/* First-time format lesson */}
      {showLesson && (
        <div className="absolute left-0 top-6 z-40 max-w-sm flex items-start gap-2 bg-purple-900/90 backdrop-blur-sm text-purple-50 text-xs rounded-lg px-3 py-2 shadow-lg border border-purple-700">
          <Lightbulb size={14} className="mt-0.5 flex-shrink-0 text-purple-300" />
          <p className="flex-1">{BLOCK_TYPE_LESSONS[block.type]}</p>
          <button
            type="button"
            onClick={() => setLessonShown(null)}
            aria-label="Dismiss tip"
            className="p-0.5 text-purple-300 hover:text-white flex-shrink-0 transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      )}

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
        onCompositionStart={() => {
          if (ghost) cancelGhost();
        }}
        onBlur={() => {
          if (ghost) cancelGhost();
        }}
        aria-autocomplete={ghost ? 'inline' : undefined}
        onFocus={() => {
          if (keepPickerOnFocusRef.current) {
            keepPickerOnFocusRef.current = false;
          } else {
            setPickerOpen(false);
          }
          maybeShowLesson(block.type);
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
        onClick={() => {
          if (!onTypeOverride) return;
          if (!isActive) {
            // One gesture: activate the block, then open the picker. The
            // textarea's focus effect (from becoming active) must not close
            // the picker we are about to open.
            keepPickerOnFocusRef.current = true;
            onFocus(block.id);
            setPickerOpen(true);
          } else {
            setPickerOpen(v => !v);
          }
        }}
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
            if (type !== block.type) {
              // Type override on the active block: its own lesson may be
              // unseen. State lands before/with the block.type prop update.
              maybeShowLesson(type);
            }
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
};
