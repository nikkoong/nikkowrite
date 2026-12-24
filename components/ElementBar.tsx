import { useEffect, useRef } from 'react';
import { Redo2, Undo2, X } from 'lucide-react';
import { BlockType } from '../types';

const ELEMENTS: { type: BlockType; label: string; short: string }[] = [
  { type: BlockType.SCENE_HEADING, label: 'Scene heading', short: 'Scene' },
  { type: BlockType.ACTION, label: 'Action', short: 'Action' },
  { type: BlockType.CHARACTER, label: 'Character', short: 'Character' },
  { type: BlockType.DIALOGUE, label: 'Dialogue', short: 'Dialogue' },
  { type: BlockType.PARENTHETICAL, label: 'Parenthetical', short: '(Aside)' },
  { type: BlockType.TRANSITION, label: 'Transition', short: 'Transition' },
  { type: BlockType.SHOT, label: 'Shot', short: 'Shot' },
];

interface ElementBarProps {
  current: BlockType;
  onPick: (type: BlockType) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  tip: string | null;
  onDismissTip: () => void;
}

/** What the current line is, and one tap to make it something else. */
export function ElementBar(props: ElementBarProps) {
  const { current } = props;
  // Keep focus (and the phone keyboard) where it is when a button is pressed
  const keepFocus = (e: React.PointerEvent | React.MouseEvent) => e.preventDefault();
  // On a phone the row is wider than the screen; bring the current one into it
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current;
    const on = el?.querySelector<HTMLElement>(`[data-type="${current}"]`);
    if (el && on)
      el.scrollLeft =
        on.offsetLeft - el.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [current]);

  return (
    <div className="element-bar">
      {props.tip && (
        <p className="tip">
          <span>{props.tip}</span>
          <button
            className="icon-btn small"
            onMouseDown={keepFocus}
            onClick={props.onDismissTip}
            aria-label="Hide tip"
          >
            <X size={16} />
          </button>
        </p>
      )}
      <div className="element-row" role="toolbar" aria-label="Line type">
        <div className="touch-only undo-pair">
          <button
            className="icon-btn"
            onMouseDown={keepFocus}
            onClick={props.onUndo}
            disabled={!props.canUndo}
            aria-label="Undo"
          >
            <Undo2 size={19} />
          </button>
          <button
            className="icon-btn"
            onMouseDown={keepFocus}
            onClick={props.onRedo}
            disabled={!props.canRedo}
            aria-label="Redo"
          >
            <Redo2 size={19} />
          </button>
        </div>
        <div className="elements" ref={row}>
          {ELEMENTS.map(({ type, label, short }) => (
            <button
              key={type}
              className="element"
              data-type={type}
              aria-pressed={type === current}
              aria-label={label}
              title={label}
              onMouseDown={keepFocus}
              onClick={() => props.onPick(type)}
            >
              {short}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
