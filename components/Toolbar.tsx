import React, { useState } from 'react';
import { Download, Undo2, Redo2, HelpCircle, X, FileText, FileDown, ChartPie, Edit3 } from 'lucide-react';

export interface ScriptInfo {
  title: string;
  author: string;
  draftDate: string;
}

interface HeaderProps {
  onExportFountain: () => void;
  onExportPDF: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onStats: () => void;
  scriptInfo: ScriptInfo;
  onScriptInfoChange: (info: ScriptInfo) => void;
  canUndo: boolean;
  canRedo: boolean;
}

// Help Modal with formatting instructions
const HelpModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-neutral-900 border border-neutral-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-800 bg-neutral-800/50">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <HelpCircle size={18} className="text-purple-400" />
            How to Format
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-neutral-700 rounded-full text-neutral-400 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto p-4 space-y-5 text-sm">
          
          <p className="text-neutral-300">
            NikkoWrite automatically detects formatting based on what you type. Just write naturally and press <span className="bg-neutral-800 px-2 py-0.5 rounded font-mono text-purple-400">Enter</span> to go to the next line.
          </p>

          <div className="space-y-4">
            
            {/* Scene Heading */}
            <div className="bg-neutral-800/50 rounded-xl p-3 border border-neutral-700">
              <div className="text-purple-400 font-bold text-xs uppercase mb-2">Scene Heading</div>
              <p className="text-neutral-400 text-xs mb-2">Start with INT. or EXT.</p>
              <div className="font-mono text-white bg-neutral-900 p-2 rounded text-xs">
                INT. COFFEE SHOP - DAY<br/>
                EXT. CITY STREET - NIGHT
              </div>
            </div>

            {/* Character */}
            <div className="bg-neutral-800/50 rounded-xl p-3 border border-neutral-700">
              <div className="text-purple-400 font-bold text-xs uppercase mb-2">Character Name</div>
              <p className="text-neutral-400 text-xs mb-2">Type in ALL CAPS</p>
              <div className="font-mono text-white bg-neutral-900 p-2 rounded text-xs text-center">
                JOHN<br/>
                DETECTIVE SMITH<br/>
                MOM
              </div>
              <p className="text-neutral-500 text-xs mt-2 italic">After a character, the next line becomes dialogue automatically.</p>
            </div>

            {/* Dialogue */}
            <div className="bg-neutral-800/50 rounded-xl p-3 border border-neutral-700">
              <div className="text-purple-400 font-bold text-xs uppercase mb-2">Dialogue</div>
              <p className="text-neutral-400 text-xs mb-2">Regular text after a character name</p>
              <div className="font-mono text-white bg-neutral-900 p-2 rounded text-xs text-center">
                I can't believe you said that.
              </div>
            </div>

            {/* Parenthetical */}
            <div className="bg-neutral-800/50 rounded-xl p-3 border border-neutral-700">
              <div className="text-purple-400 font-bold text-xs uppercase mb-2">Parenthetical</div>
              <p className="text-neutral-400 text-xs mb-2">Wrap in parentheses</p>
              <div className="font-mono text-white bg-neutral-900 p-2 rounded text-xs text-center">
                (whispering)<br/>
                (to herself)
              </div>
            </div>

            {/* Transition */}
            <div className="bg-neutral-800/50 rounded-xl p-3 border border-neutral-700">
              <div className="text-purple-400 font-bold text-xs uppercase mb-2">Transition</div>
              <p className="text-neutral-400 text-xs mb-2">End with TO:</p>
              <div className="font-mono text-white bg-neutral-900 p-2 rounded text-xs text-right">
                CUT TO:<br/>
                FADE TO:
              </div>
            </div>

            {/* Action */}
            <div className="bg-neutral-800/50 rounded-xl p-3 border border-neutral-700">
              <div className="text-purple-400 font-bold text-xs uppercase mb-2">Action</div>
              <p className="text-neutral-400 text-xs mb-2">Regular text (default)</p>
              <div className="font-mono text-white bg-neutral-900 p-2 rounded text-xs">
                The door creaks open. A shadow falls across the floor.
              </div>
            </div>

          </div>

          <div className="bg-purple-900/30 border border-purple-800/50 rounded-xl p-3">
            <div className="text-purple-300 font-bold text-xs uppercase mb-1">💡 Tips</div>
            <ul className="text-purple-200/80 text-xs space-y-1 list-disc list-inside">
              <li>Press <span className="font-mono bg-purple-900/50 px-1 rounded">Enter</span> on an empty character line to switch to action</li>
              <li>Your script is saved automatically between sessions</li>
            </ul>
          </div>

        </div>
      </div>
    </div>
  );
};

// Script Info Modal for editing title, author, date
const ScriptInfoModal: React.FC<{ 
  isOpen: boolean; 
  onClose: () => void; 
  scriptInfo: ScriptInfo;
  onSave: (info: ScriptInfo) => void;
}> = ({ isOpen, onClose, scriptInfo, onSave }) => {
  const [title, setTitle] = useState(scriptInfo.title);
  const [author, setAuthor] = useState(scriptInfo.author);
  const [draftDate, setDraftDate] = useState(scriptInfo.draftDate);

  if (!isOpen) return null;

  const handleSave = () => {
    onSave({ title, author, draftDate });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-neutral-900 border border-neutral-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-800 bg-neutral-800/50">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Edit3 size={18} className="text-purple-400" />
            Script Details
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-neutral-700 rounded-full text-neutral-400 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-neutral-400 uppercase mb-2">Screenplay Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="UNTITLED SCREENPLAY"
              className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white placeholder-neutral-500 focus:outline-none focus:border-purple-500 font-mono"
            />
          </div>
          
          <div>
            <label className="block text-xs font-bold text-neutral-400 uppercase mb-2">Written By</label>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Author Name"
              className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white placeholder-neutral-500 focus:outline-none focus:border-purple-500"
            />
          </div>
          
          <div>
            <label className="block text-xs font-bold text-neutral-400 uppercase mb-2">Draft Date</label>
            <input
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

export const Header: React.FC<HeaderProps> = ({ 
  onExportFountain,
  onExportPDF,
  onUndo, 
  onRedo,
  onStats,
  scriptInfo,
  onScriptInfoChange,
  canUndo, 
  canRedo 
}) => {
  const [showHelp, setShowHelp] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showScriptInfo, setShowScriptInfo] = useState(false);

  return (
    <>
      <div className="bg-neutral-950/80 backdrop-blur-md border-b border-neutral-800 pt-[env(safe-area-inset-top)] flex-none">
        <div className="flex items-center justify-between px-3 py-2">
          {/* Branding & Title */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span className="font-black text-lg tracking-tight text-slate-100 flex-shrink-0">
              NIKKO<span className="text-purple-500">WRITE</span>
            </span>
            <div className="h-4 w-px bg-neutral-700 flex-shrink-0"></div>
            <button
              onClick={() => setShowScriptInfo(true)}
              className="flex items-center gap-2 min-w-0 group"
              title="Edit script details"
            >
              <span className="text-sm text-neutral-300 truncate max-w-[150px] group-hover:text-white transition-colors">
                {scriptInfo.title || 'Untitled'}
              </span>
              <Edit3 size={14} className="text-neutral-500 group-hover:text-purple-400 flex-shrink-0 transition-colors" />
            </button>
          </div>

          {/* Right Side Tools */}
          <div className="flex items-center gap-1">
            {/* Stats Button */}
            <button
              onClick={onStats}
              className="p-2 text-neutral-400 hover:text-white active:bg-neutral-800 rounded-full transition-colors"
              title="Statistics"
            >
              <ChartPie size={18} />
            </button>

            {/* Help Button */}
            <button
              onClick={() => setShowHelp(true)}
              className="p-2 text-neutral-400 hover:text-white active:bg-neutral-800 rounded-full transition-colors"
              title="Help"
            >
              <HelpCircle size={18} />
            </button>

            <div className="w-px h-4 bg-neutral-800 mx-1"></div>

            <button
              onClick={onUndo}
              disabled={!canUndo}
              className={`p-2 rounded-full transition-colors ${canUndo ? 'text-neutral-300 hover:bg-neutral-800' : 'text-neutral-700'}`}
            >
              <Undo2 size={18} />
            </button>
            <button
              onClick={onRedo}
              disabled={!canRedo}
              className={`p-2 rounded-full transition-colors ${canRedo ? 'text-neutral-300 hover:bg-neutral-800' : 'text-neutral-700'}`}
            >
              <Redo2 size={18} />
            </button>

            {/* Download Menu */}
            <div className="relative">
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="p-2 text-neutral-400 hover:text-white active:bg-neutral-800 rounded-full transition-colors ml-1"
                title="Download Script"
              >
                <Download size={18} />
              </button>

              {showExportMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowExportMenu(false)} />
                  <div className="absolute right-0 top-full mt-2 z-50 bg-neutral-800 border border-neutral-700 rounded-lg shadow-xl overflow-hidden min-w-[180px]">
                    <button
                      onClick={() => {
                        onExportFountain();
                        setShowExportMenu(false);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left text-sm text-neutral-200 hover:bg-neutral-700 active:bg-neutral-600 transition-colors"
                    >
                      <FileText size={16} />
                      <span>Fountain (.fountain)</span>
                    </button>
                    <button
                      onClick={() => {
                        onExportPDF();
                        setShowExportMenu(false);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left text-sm text-neutral-200 hover:bg-neutral-700 active:bg-neutral-600 transition-colors border-t border-neutral-700"
                    >
                      <FileDown size={16} />
                      <span>PDF (Print to Save)</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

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
