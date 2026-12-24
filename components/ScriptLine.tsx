import { memo, useId, useState } from 'react';
import { BlockType, ScriptBlock } from '../types';
import { BLOCK_TYPE_LABELS, isOpening } from '../services/screenplayRules';

export interface LineHandlers {
  onFocus: (id: string) => void;
  onChange: (id: string, value: string, field: HTMLTextAreaElement) => void;
  /** Returns true if the key was dealt with. */
  onKey: (id: string, e: React.KeyboardEvent<HTMLTextAreaElement>) => boolean;
  onPaste: (id: string, text: string, field: HTMLTextAreaElement) => boolean;
  onAccept: (id: string, text: string) => void;
}

interface ScriptLineProps {
  block: ScriptBlock;
  active: boolean;
  selected: boolean;
  /** Names or headings to offer; only passed to the active line. */
  suggestions: string[] | null;
  /** Rest of the word, shown in grey after the cursor. */
  ghost: string | null;
  /** Set when this line is the first on a new page. */
  pageStart: number | null;
  placeholder: string;
  handlers: LineHandlers;
}

export const ScriptLine = memo(function ScriptLine({
  block,
  active,
  selected,
  suggestions,
  ghost,
  pageStart,
  placeholder,
  handlers,
}: ScriptLineProps) {
  const listId = useId();
  // Which suggestion the arrow keys have reached, for the text it was built on
  const [picked, setPicked] = useState({ at: -1, text: '' });
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);

  const open = active && !!suggestions?.length && dismissed !== block.content;
  const index = open && picked.text === block.content ? picked.at : -1;
  const hint = open && !composing ? ghost : null;

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    const field = e.currentTarget;
    const plain = !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey;
    const atEnd = field.selectionStart === block.content.length;

    if (open && plain && suggestions) {
      const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (step && (step === 1 || index >= 0)) {
        e.preventDefault();
        const at = Math.min(index + step, suggestions.length - 1);
        setPicked({ at, text: block.content });
        return;
      }
      if ((e.key === 'Enter' || e.key === 'Tab') && index >= 0) {
        e.preventDefault();
        handlers.onAccept(block.id, suggestions[index]);
        return;
      }
      if (hint && atEnd && (e.key === 'Tab' || e.key === 'ArrowRight')) {
        e.preventDefault();
        handlers.onAccept(block.id, block.content.toUpperCase() + hint);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setDismissed(block.content);
        return;
      }
    }
    if (handlers.onKey(block.id, e)) e.preventDefault();
  };

  return (
    <div
      className={`line ${block.type.toLowerCase()}${active ? ' active' : ''}${pageStart ? ' breaks' : ''}${isOpening(block) ? ' opening' : ''}${selected ? ' selected' : ''}`}
      data-line={block.id}
    >
      {pageStart && (
        <div className="page-break" aria-hidden="true">
          <span>{pageStart}</span>
        </div>
      )}
      <div className="field">
        <div className="mirror" aria-hidden="true">
          {block.content}
          {hint && <span className="ghost">{hint}</span>}
          {'\u200b'}
        </div>
        <textarea
          rows={1}
          value={block.content}
          aria-label={BLOCK_TYPE_LABELS[block.type]}
          placeholder={placeholder}
          spellCheck={
            block.type === BlockType.ACTION || block.type === BlockType.DIALOGUE
          }
          autoCapitalize="sentences"
          autoComplete="off"
          enterKeyHint="enter"
          aria-autocomplete={open ? 'list' : undefined}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={index >= 0 ? `${listId}-${index}` : undefined}
          onFocus={() => handlers.onFocus(block.id)}
          onChange={(e) => handlers.onChange(block.id, e.target.value, e.target)}
          onKeyDown={onKeyDown}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text/plain');
            if (handlers.onPaste(block.id, text, e.currentTarget)) e.preventDefault();
          }}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
        />
        {open && suggestions && (
          <ul className="suggestions" id={listId} role="listbox" aria-label="Suggestions">
            {suggestions.map((s, i) => (
              <li
                key={s}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === index}
                onPointerDown={(e) => e.preventDefault()} // keep the keyboard up
                onClick={() => handlers.onAccept(block.id, s)}
              >
                {s}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
});
