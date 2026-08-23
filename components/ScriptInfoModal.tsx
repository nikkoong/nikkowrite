import React from 'react';
import { X, Edit3 } from 'lucide-react';
import { ScriptInfo } from '../types';
import { useModalBehavior } from '../hooks/useModalBehavior';

// Script Info Modal for editing title, author, date
const ScriptInfoModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  scriptInfo: ScriptInfo;
  onSave: (info: ScriptInfo) => void;
}> = ({ isOpen, onClose, scriptInfo, onSave }) => {
  useModalBehavior(onClose);

  const [title, setTitle] = React.useState(scriptInfo.title);
  const [author, setAuthor] = React.useState(scriptInfo.author);
  const [draftDate, setDraftDate] = React.useState(scriptInfo.draftDate);

  // Reset local state during render when the underlying script changes
  // (e.g., switching scripts) — the React-recommended alternative to an effect.
  const [prevScriptInfo, setPrevScriptInfo] = React.useState(scriptInfo);
  if (prevScriptInfo !== scriptInfo) {
    setPrevScriptInfo(scriptInfo);
    setTitle(scriptInfo.title);
    setAuthor(scriptInfo.author);
    setDraftDate(scriptInfo.draftDate);
  }

  if (!isOpen) return null;

  const handleSave = () => {
    onSave({ title, author, draftDate });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Script details"
        className="bg-neutral-900 border border-neutral-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >

        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-800 bg-neutral-800/50">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Edit3 size={18} className="text-purple-400" />
            Script Details
          </h2>
          <button onClick={onClose} aria-label="Close script details" className="p-2 hover:bg-neutral-700 rounded-full text-neutral-400 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          <div>
            <label htmlFor="script-title" className="block text-xs font-bold text-neutral-400 uppercase mb-2">Screenplay Title</label>
            <input
              id="script-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="UNTITLED SCREENPLAY"
              className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white placeholder-neutral-500 focus:outline-none focus:border-purple-500 font-mono"
            />
          </div>

          <div>
            <label htmlFor="script-author" className="block text-xs font-bold text-neutral-400 uppercase mb-2">Written By</label>
            <input
              id="script-author"
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Author Name"
              className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white placeholder-neutral-500 focus:outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label htmlFor="script-draft-date" className="block text-xs font-bold text-neutral-400 uppercase mb-2">Draft Date</label>
            <input
              id="script-draft-date"
              type="text"
              value={draftDate}
              onChange={(e) => setDraftDate(e.target.value)}
              placeholder="December 2025"
              className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white placeholder-neutral-500 focus:outline-none focus:border-purple-500"
            />
          </div>

          <div className="bg-neutral-800/50 rounded-lg p-3 border border-neutral-700">
            <div className="text-xs text-neutral-500 uppercase font-bold mb-2">Title Page Preview</div>
            <div className="font-mono text-center text-sm space-y-2">
              <div className="text-white font-bold underline">{title || 'UNTITLED SCREENPLAY'}</div>
              <div className="text-neutral-400 text-xs">Written by</div>
              <div className="text-neutral-300">{author || 'Author Name'}</div>
              <div className="text-neutral-400 text-xs mt-4">{draftDate || 'Draft Date'}</div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-neutral-800 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-neutral-400 hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg transition-colors"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
};

export default ScriptInfoModal;
