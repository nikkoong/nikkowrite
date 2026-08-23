import React, { useState } from 'react';
import { Download, Undo2, Redo2, HelpCircle, FileText, FileDown, ChartPie, Edit3, Code } from 'lucide-react';
import { ScriptInfo } from '../types';
import { version } from '../package.json';
import { SaveState } from './Editor';
import HelpModal from './HelpModal';
import ScriptInfoModal from './ScriptInfoModal';

interface HeaderProps {
  onExportFountain: () => void;
  onExportPDF: () => void;
  onExportHtml: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onStats: () => void;
  scriptInfo: ScriptInfo;
  onScriptInfoChange: (info: ScriptInfo) => void;
  canUndo: boolean;
  canRedo: boolean;
  onOpenScriptMenu: () => void;
  saveState?: SaveState;
}

export const Header: React.FC<HeaderProps> = ({
  onExportFountain,
  onExportPDF,
  onExportHtml,
  onUndo,
  onRedo,
  onStats,
  scriptInfo,
  onScriptInfoChange,
  canUndo,
  canRedo,
  onOpenScriptMenu,
  saveState
}) => {
  const [showHelp, setShowHelp] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showScriptInfo, setShowScriptInfo] = useState(false);

  return (
    <>
      <div className="bg-neutral-950/80 backdrop-blur-md border-b border-neutral-800 pt-[env(safe-area-inset-top)] flex-none">
        <div className="flex items-center justify-between px-2 sm:px-3 py-2">
          {/* Branding & Title */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              onClick={onOpenScriptMenu}
              aria-label="Open scripts menu"
              className="font-black text-xl tracking-tight text-slate-100 flex-shrink-0 w-6 h-6 flex items-center justify-center bg-purple-600 hover:bg-purple-500 active:bg-purple-700 rounded transition-colors"
              title="Scripts"
            >
              N
            </button>
            <button
              onClick={() => setShowScriptInfo(true)}
              aria-label={`Edit details for ${scriptInfo.title || 'Untitled'}`}
              className="flex items-center gap-1.5 min-w-0 group flex-1"
              title="Edit script details"
            >
              <span className="text-sm font-medium text-neutral-200 truncate group-hover:text-white transition-colors">
                {scriptInfo.title || 'Untitled'}
              </span>
              <Edit3 size={12} className="text-neutral-500 group-hover:text-purple-400 flex-shrink-0 transition-colors" />
            </button>
            {saveState === 'saving' && (
              <span className="hidden sm:inline text-[10px] text-neutral-500 flex-shrink-0">Saving…</span>
            )}
            {saveState === 'saved' && (
              <span className="hidden sm:inline text-[10px] text-emerald-500/70 flex-shrink-0">Saved</span>
            )}
            {saveState === 'error' && (
              <span className="text-[10px] text-red-400 flex-shrink-0" title="Changes could not be saved">
                Save failed
              </span>
            )}
          </div>

          {/* Right Side Tools */}
          <div className="flex items-center gap-0.5 sm:gap-1">
            {/* Stats Button */}
            <button
              onClick={onStats}
              aria-label="Statistics"
              className="p-1.5 sm:p-2 text-neutral-400 hover:text-white active:bg-neutral-800 rounded-full transition-colors"
              title="Statistics"
            >
              <ChartPie size={18} />
            </button>

            {/* Help Button */}
            <button
              onClick={() => setShowHelp(true)}
              aria-label="Help"
              className="p-1.5 sm:p-2 text-neutral-400 hover:text-white active:bg-neutral-800 rounded-full transition-colors"
              title="Help"
            >
              <HelpCircle size={18} />
            </button>

            {/* Desktop only: Undo/Redo buttons */}
            <div className="hidden sm:flex items-center gap-1">
              <div className="w-px h-4 bg-neutral-800 mx-1"></div>

              <button
                onClick={onUndo}
                disabled={!canUndo}
                aria-label="Undo (Cmd/Ctrl+Z)"
                className={`p-2 rounded-full transition-colors ${canUndo ? 'text-neutral-300 hover:bg-neutral-800' : 'text-neutral-700'}`}
              >
                <Undo2 size={18} />
              </button>
              <button
                onClick={onRedo}
                disabled={!canRedo}
                aria-label="Redo (Cmd/Ctrl+Shift+Z)"
                className={`p-2 rounded-full transition-colors ${canRedo ? 'text-neutral-300 hover:bg-neutral-800' : 'text-neutral-700'}`}
              >
                <Redo2 size={18} />
              </button>
            </div>

            {/* Download Menu - visible on all screen sizes */}
            <div className="relative">
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                aria-label="Download script"
                className="p-1.5 sm:p-2 text-neutral-400 hover:text-white active:bg-neutral-800 rounded-full transition-colors"
                title="Download Script"
              >
                <Download size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Export Menu - rendered as modal/bottom sheet for reliability */}
      {showExportMenu && (
        <div className="fixed inset-0 z-[9999] flex items-end sm:items-start sm:justify-end sm:pt-14 sm:pr-4">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setShowExportMenu(false)}
          />
          <div role="dialog" aria-label="Export options" className="relative w-full sm:w-auto sm:min-w-[220px] bg-neutral-800 sm:rounded-lg rounded-t-2xl shadow-xl overflow-hidden border border-neutral-700">
            <div className="sm:hidden w-12 h-1 bg-neutral-600 rounded-full mx-auto mt-3 mb-2" />
            <button
              onClick={() => {
                onExportFountain();
                setShowExportMenu(false);
              }}
              className="w-full flex items-center gap-3 px-5 py-4 sm:py-3 text-left text-base sm:text-sm text-neutral-200 hover:bg-neutral-700 active:bg-neutral-600 transition-colors"
            >
              <FileText size={20} className="sm:w-4 sm:h-4" />
              <span>Fountain (.fountain)</span>
            </button>
            <button
              onClick={() => {
                onExportPDF();
                setShowExportMenu(false);
              }}
              className="w-full flex items-center gap-3 px-5 py-4 sm:py-3 text-left text-base sm:text-sm text-neutral-200 hover:bg-neutral-700 active:bg-neutral-600 transition-colors border-t border-neutral-700"
            >
              <FileDown size={20} className="sm:w-4 sm:h-4" />
              <span>PDF (Print to Save)</span>
            </button>
            <button
              onClick={() => {
                onExportHtml();
                setShowExportMenu(false);
              }}
              className="w-full flex items-center gap-3 px-5 py-4 sm:py-3 text-left text-base sm:text-sm text-neutral-200 hover:bg-neutral-700 active:bg-neutral-600 transition-colors border-t border-neutral-700"
            >
              <Code size={20} className="sm:w-4 sm:h-4" />
              <span>HTML file (backup)</span>
            </button>
            <button
              onClick={() => setShowExportMenu(false)}
              className="sm:hidden w-full flex items-center justify-center gap-3 px-5 py-4 text-left text-base text-neutral-400 hover:bg-neutral-700 active:bg-neutral-600 transition-colors border-t border-neutral-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <HelpModal isOpen={showHelp} onClose={() => setShowHelp(false)} />
      <ScriptInfoModal
        isOpen={showScriptInfo}
        onClose={() => setShowScriptInfo(false)}
        scriptInfo={scriptInfo}
        onSave={onScriptInfoChange}
      />
    </>
  );
};

// Re-export version for consumers that display it elsewhere
export { version };
