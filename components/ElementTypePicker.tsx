import React, { useEffect } from 'react';
import { BlockType } from '../types';
import { BLOCK_TYPE_LABELS } from '../services/screenplayRules';

const EXAMPLES: Partial<Record<BlockType, string>> = {
  [BlockType.SCENE_HEADING]: 'INT. HOME - NIGHT',
  [BlockType.ACTION]: 'The door creaks open.',
  [BlockType.CHARACTER]: 'MAYA',
  [BlockType.DIALOGUE]: "I'm right behind you.",
  [BlockType.PARENTHETICAL]: '(quietly)',
  [BlockType.TRANSITION]: 'CUT TO:',
  [BlockType.SHOT]: 'CLOSE UP',
};

interface ElementTypePickerProps {
  currentType: BlockType;
  onSelect: (type: BlockType) => void;
  onClose: () => void;
}

/**
 * Popover letting the writer manually set the current block's element type.
 * Rendered inside the block container, anchored to its top-left corner.
 */
const ElementTypePicker: React.FC<ElementTypePickerProps> = ({
  currentType,
  onSelect,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const types = Object.values(BlockType);

  return (
    <>
      {/* Invisible backdrop closes the picker on any outside tap */}
      <button
        type="button"
        aria-label="Close element type picker"
        onClick={onClose}
        className="fixed inset-0 z-30 cursor-default bg-transparent"
        tabIndex={-1}
      />
      <div
        role="menu"
        aria-label="Element type"
        className="absolute left-0 top-6 z-40 w-64 max-w-[85vw] bg-neutral-800 border border-neutral-700 rounded-xl shadow-xl overflow-hidden"
      >
        <div className="px-3 py-2 text-[10px] uppercase font-bold text-neutral-500 border-b border-neutral-700">
          Element type
        </div>
        {types.map(type => (
          <button
            key={type}
            role="menuitemradio"
            aria-checked={type === currentType}
            onClick={() => onSelect(type)}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors border-b border-neutral-700/50 last:border-b-0 ${
              type === currentType
                ? 'bg-purple-900/40'
                : 'hover:bg-neutral-700 active:bg-neutral-600'
            }`}
          >
            <span
              className={`text-sm ${type === currentType ? 'text-purple-200 font-medium' : 'text-neutral-200'}`}
            >
              {BLOCK_TYPE_LABELS[type]}
              {EXAMPLES[type] && (
                <span className="block text-[11px] text-neutral-500 font-mono truncate">
                  {EXAMPLES[type]}
                </span>
              )}
            </span>
            {type === currentType && (
              <span className="text-[10px] uppercase text-purple-400 flex-shrink-0">
                Current
              </span>
            )}
          </button>
        ))}
      </div>
    </>
  );
};

export default ElementTypePicker;
