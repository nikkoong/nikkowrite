import React, { useRef } from 'react';
import { X, FilePlus, FolderOpen, FileUp, Trash2 } from 'lucide-react';
import { SavedScript } from '../types';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface ScriptMenuProps {
  isOpen: boolean;
  onClose: () => void;
  savedScripts: SavedScript[];
  currentScriptId: string | null;
  onNewScript: () => void;
  onLoadScript: (id: string) => void;
  onDeleteScript: (id: string) => void;
  onImportFountain: (content: string, filename: string) => void;
}

export const ScriptMenu: React.FC<ScriptMenuProps> = ({
  isOpen,
  onClose,
  savedScripts,
  currentScriptId,
  onNewScript,
  onLoadScript,
  onDeleteScript,
  onImportFountain
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  useModalBehavior(onClose);

  if (!isOpen) return null;

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      onImportFountain(content, file.name);
      onClose();
    };
    reader.readAsText(file);
    
    // Reset input so same file can be selected again
    e.target.value = '';
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
      return 'Today, ' + date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else if (diffDays < 7) {
      return `${diffDays} days ago`;
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
  };

  const handleNewClick = () => {
    onNewScript();
    onClose();
  };

  const handleLoadClick = (id: string) => {
    onLoadScript(id);
    onClose();
  };

  const handleDeleteClick = (e: React.MouseEvent, id: string, title: string) => {
    e.stopPropagation();
    if (confirm(`Delete "${title}"? This cannot be undone.`)) {
      onDeleteScript(id);
    }
  };

  // Sort scripts by lastModified, newest first
  const sortedScripts = [...savedScripts].sort((a, b) => b.lastModified - a.lastModified);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Saved scripts"
        className="bg-neutral-900 w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-md sm:rounded-2xl sm:border sm:border-neutral-700 flex flex-col overflow-hidden"
      >
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-800 bg-neutral-800/50 flex-shrink-0">
          <h2 className="text-lg font-bold text-white">Scripts</h2>
          <button 
            onClick={onClose} 
            className="p-2 hover:bg-neutral-700 rounded-full text-neutral-400 hover:text-white transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Action Buttons */}
        <div className="p-4 grid grid-cols-2 gap-3 border-b border-neutral-800 flex-shrink-0">
          <button
            onClick={handleNewClick}
            className="flex flex-col items-center gap-2 p-4 bg-purple-600 hover:bg-purple-500 active:bg-purple-700 rounded-xl transition-colors"
          >
            <FilePlus size={24} className="text-white" />
            <span className="text-sm font-medium text-white">New</span>
          </button>
          <button
            onClick={handleImportClick}
            className="flex flex-col items-center gap-2 p-4 bg-neutral-800 hover:bg-neutral-700 active:bg-neutral-600 rounded-xl border border-neutral-700 transition-colors"
          >
            <FileUp size={24} className="text-neutral-300" />
            <span className="text-sm font-medium text-neutral-300">Import</span>
            <span className="text-xs text-neutral-500 -mt-1">.fountain</span>
          </button>
        </div>

        {/* Hidden file input for import */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".fountain,.txt"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Scripts List */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="flex items-center gap-2 mb-3">
            <FolderOpen size={16} className="text-neutral-500" />
            <span className="text-xs font-medium text-neutral-500 uppercase tracking-wider">Saved Scripts</span>
          </div>

          {sortedScripts.length === 0 ? (
            <div className="text-center py-8 text-neutral-500">
              <p className="text-sm">No saved scripts yet.</p>
              <p className="text-xs mt-1">Create a new script to get started.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {sortedScripts.map((script) => (
                <button
                  key={script.id}
                  onClick={() => handleLoadClick(script.id)}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl transition-colors text-left group ${
                    script.id === currentScriptId
                      ? 'bg-purple-900/30 border border-purple-700'
                      : 'bg-neutral-800/50 hover:bg-neutral-800 border border-transparent'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-white truncate">
                        {script.info.title || 'Untitled'}
                      </span>
                      {script.id === currentScriptId && (
                        <span className="text-xs bg-purple-600 text-white px-1.5 py-0.5 rounded">
                          Current
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-neutral-500">
                        {formatDate(script.lastModified)}
                      </span>
                      {script.info.author && (
                        <>
                          <span className="text-neutral-600">•</span>
                          <span className="text-xs text-neutral-500 truncate">
                            {script.info.author}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  {sortedScripts.length > 1 && (
                    <button
                      onClick={(e) => handleDeleteClick(e, script.id, script.info.title)}
                      className="p-2 text-neutral-600 hover:text-red-400 hover:bg-red-900/20 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                      title="Delete script"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Storage Info Note */}
        <details className="mx-4 mb-4 bg-neutral-800/50 rounded-xl border border-neutral-700 overflow-hidden flex-shrink-0">
          <summary className="px-3 py-2 text-xs text-neutral-400 cursor-pointer hover:bg-neutral-800 transition-colors flex items-center gap-2">
            <span>💾</span>
            <span>Saving & Backups</span>
          </summary>
          <div className="px-3 pb-3 text-xs text-neutral-500 space-y-2">
            <p>
              <strong className="text-neutral-400">Your scripts are safe</strong> — closing Safari/Chrome, switching apps, or turning off your phone won't delete them.
            </p>
            <p>
              <strong className="text-neutral-400">What will delete them:</strong> Clearing browser data/cookies for this site, or using Private/Incognito mode.
            </p>
            <p>
              <strong className="text-neutral-400">Backup tip:</strong> Export to Fountain (.fountain) to save scripts to your Files app. Fountain files work with most screenplay editors.
            </p>
          </div>
        </details>
      </div>
    </div>
  );
};
