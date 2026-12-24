import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { ScriptBlock } from '../types';
import { Match, findMatches, replaceMatches } from '../services/find';

interface FindBarProps {
  blocks: ScriptBlock[];
  onShow: (match: Match) => void;
  onReplace: (blocks: ScriptBlock[], count: number) => void;
  onClose: (match: Match | null) => void;
}

export function FindBar({ blocks, onShow, onReplace, onClose }: FindBarProps) {
  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const matches = findMatches(blocks, query);
  const index = matches.length ? Math.min(at, matches.length - 1) : -1;
  const match = index >= 0 ? matches[index] : null;

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    if (match) onShow(match);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- follow the match, not its object
  }, [match?.id, match?.start, query]);

  const go = (step: 1 | -1) => {
    if (matches.length) setAt((index + step + matches.length) % matches.length);
  };

  return (
    <div
      className="find"
      role="search"
      aria-label="Find and replace"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose(match);
        }
      }}
    >
      <div className="find-row">
        <input
          ref={input}
          type="text"
          placeholder="Find"
          aria-label="Find"
          autoComplete="off"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setAt(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              go(e.shiftKey ? -1 : 1);
            }
          }}
        />
        <span className="find-count" aria-live="polite">
          {query ? (matches.length ? `${index + 1} of ${matches.length}` : 'None') : ''}
        </span>
        <button
          className="icon-btn"
          onClick={() => go(-1)}
          disabled={!match}
          aria-label="Previous match"
        >
          <ChevronUp size={19} />
        </button>
        <button
          className="icon-btn"
          onClick={() => go(1)}
          disabled={!match}
          aria-label="Next match"
        >
          <ChevronDown size={19} />
        </button>
        <button
          className="icon-btn"
          onClick={() => onClose(match)}
          aria-label="Close find"
        >
          <X size={19} />
        </button>
      </div>
      <div className="find-row">
        <input
          type="text"
          placeholder="Replace with"
          aria-label="Replace with"
          autoComplete="off"
          value={replacement}
          onChange={(e) => setReplacement(e.target.value)}
        />
        <button
          className="btn"
          disabled={!match}
          onClick={() =>
            match && onReplace(replaceMatches(blocks, query, replacement, match), 1)
          }
        >
          Replace
        </button>
        <button
          className="btn"
          disabled={!match}
          onClick={() =>
            onReplace(replaceMatches(blocks, query, replacement), matches.length)
          }
        >
          All
        </button>
      </div>
    </div>
  );
}
