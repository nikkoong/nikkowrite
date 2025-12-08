import React, { useState } from 'react';
import { Download, Undo2, Redo2, HelpCircle, X, FileText, FileDown, ChartPie, Edit3 } from 'lucide-react';
import { ScriptInfo } from '../types';
import { version } from '../package.json';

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
  onOpenScriptMenu: () => void;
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
            Formatting
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-neutral-700 rounded-full text-neutral-400 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto p-4 space-y-5 text-sm">
          
          <p className="text-neutral-300">
            NikkoWrite {version} is a mobile-first, offline-only screenwriting app. It automatically detects formatting based on what you type. Just write naturally and press <span className="bg-neutral-800 px-2 py-0.5 rounded font-mono text-purple-400">Enter</span> to go to the next line.
          </p>
          <p className="text-neutral-300">
            Write on the subway or plane without worry, your scripts are saved locally on your device.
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
              <p className="text-neutral-400 text-xs mb-2">End with TO: or use common transitions</p>
              <div className="font-mono text-white bg-neutral-900 p-2 rounded text-xs text-right">
                FADE IN:<br/>
                CUT TO:<br/>
                DISSOLVE TO:<br/>
                SMASH CUT TO:<br/>
                FADE TO BLACK.
              </div>
              <p className="text-neutral-500 text-xs mt-2 italic">Also: MATCH CUT TO:, JUMP CUT TO:, INTERCUT:, THE END</p>
            </div>

            {/* Shot */}
            <div className="bg-neutral-800/50 rounded-xl p-3 border border-neutral-700">
              <div className="text-purple-400 font-bold text-xs uppercase mb-2">Shot / Secondary Heading</div>
              <p className="text-neutral-400 text-xs mb-2">Camera directions &amp; special sequences</p>
              <div className="font-mono text-white bg-neutral-900 p-2 rounded text-xs">
                ANGLE ON<br/>
                CLOSE ON<br/>
                POV<br/>
                INSERT:<br/>
                FLASHBACK<br/>
                MONTAGE
              </div>
              <p className="text-neutral-500 text-xs mt-2 italic">Also: WIDE SHOT, DREAM SEQUENCE, FREEZE FRAME, END FLASHBACK</p>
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
              <li>Press <span className="font-mono bg-purple-900/50 px-1 rounded">Enter</span> on an empty character line to switch to an action block.</li>
              <li>Your script is saved automatically between sessions</li>
            </ul>
          </div>

          {/* Example Screenplay */}
          <details className="bg-neutral-800/50 rounded-xl border border-neutral-700 overflow-hidden">
            <summary className="p-3 text-purple-400 font-bold text-xs uppercase cursor-pointer hover:bg-neutral-800 transition-colors">
              Example Screenplay
            </summary>
            <div className="p-3 pt-0 font-mono text-xs text-neutral-300 space-y-3">
              {/* Scene 1 */}
              <div className="border-b border-neutral-700 pb-3">
                <div className="text-white font-bold uppercase">FADE IN:</div>
              </div>
              
              <div>
                <div className="text-white font-bold uppercase">INT. RUNDOWN APARTMENT - MORNING</div>
                <div className="mt-2">Sunlight filters through dusty blinds. Empty coffee cups litter a cluttered desk. A laptop glows in the dimness.</div>
                <div className="mt-2">MAYA CHEN (28), exhausted but determined, stares at the screen. Dark circles under her eyes. She hasn't slept.</div>
              </div>
              
              <div className="text-center">
                <div className="font-bold">MAYA</div>
                <div className="italic text-neutral-400">(muttering)</div>
                <div>Come on, come on...</div>
              </div>
              
              <div>Her phone BUZZES. She ignores it. It buzzes again. And again.</div>
              
              <div className="text-center">
                <div className="font-bold">MAYA</div>
                <div className="italic text-neutral-400">(frustrated)</div>
                <div>Not now, Mom.</div>
              </div>
              
              <div>She silences the phone. Returns to typing furiously.</div>
              
              <div>
                <div className="text-white font-bold uppercase">INT. CORPORATE OFFICE - SAME TIME</div>
                <div className="mt-2">Sleek, modern. Floor-to-ceiling windows overlook the city. DAVID PARK (45), silver-haired and impeccably dressed, reviews documents.</div>
              </div>
              
              <div>His assistant, RACHEL (30s), enters with a tablet.</div>
              
              <div className="text-center">
                <div className="font-bold">RACHEL</div>
                <div>Sir, we have a problem.</div>
              </div>
              
              <div className="text-center">
                <div className="font-bold">DAVID</div>
                <div className="italic text-neutral-400">(not looking up)</div>
                <div>We always have problems. That's what I pay people to solve.</div>
              </div>
              
              <div className="text-center">
                <div className="font-bold">RACHEL</div>
                <div>This one's different. Someone's been accessing the secure servers.</div>
              </div>
              
              <div>David's pen stops. He looks up slowly.</div>
              
              <div className="text-center">
                <div className="font-bold">DAVID</div>
                <div>Show me.</div>
              </div>
              
              <div className="text-right font-bold uppercase">CUT TO:</div>
              
              <div>
                <div className="text-white font-bold uppercase">INT. RUNDOWN APARTMENT - CONTINUOUS</div>
                <div className="mt-2">Maya's screen flashes red. WARNING: CONNECTION TERMINATED.</div>
              </div>
              
              <div className="text-center">
                <div className="font-bold">MAYA</div>
                <div>No, no, no!</div>
              </div>
              
              <div>She slams the laptop shut. Grabs her jacket. Heads for the door.</div>
              
              <div>
                <div className="text-white font-bold uppercase">EXT. CITY STREET - DAY</div>
                <div className="mt-2">Maya bursts out of the building, checking over her shoulder. She merges into the crowd of morning commuters.</div>
              </div>
              
              <div>Her phone rings. Unknown number. She answers.</div>
              
              <div className="text-center">
                <div className="font-bold">MAYA</div>
                <div className="italic text-neutral-400">(into phone)</div>
                <div>Yeah?</div>
              </div>
              
              <div className="text-center">
                <div className="font-bold">MYSTERIOUS VOICE (V.O.)</div>
                <div>You're in over your head, Ms. Chen.</div>
              </div>
              
              <div className="text-center">
                <div className="font-bold">MAYA</div>
                <div>Who is this?</div>
              </div>
              
              <div className="text-center">
                <div className="font-bold">MYSTERIOUS VOICE (V.O.)</div>
                <div className="italic text-neutral-400">(chuckling)</div>
                <div>Someone who knows what you're really looking for. Meet me at the corner of 5th and Main. One hour. Come alone.</div>
              </div>
              
              <div>The line goes dead. Maya stares at the phone.</div>
              
              <div className="text-center">
                <div className="font-bold">MAYA</div>
                <div className="italic text-neutral-400">(to herself)</div>
                <div>This is insane.</div>
              </div>
              
              <div>She looks around, paranoid. Starts walking faster.</div>
              
              <div className="text-right font-bold uppercase">SMASH CUT TO:</div>
              
              <div>
                <div className="text-white font-bold uppercase">INT. CORPORATE OFFICE - DAVID'S PRIVATE OFFICE - DAY</div>
                <div className="mt-2">David stands at his window, phone pressed to his ear. The city sprawls below him.</div>
              </div>
              
              <div className="text-center">
                <div className="font-bold">DAVID</div>
                <div className="italic text-neutral-400">(into phone)</div>
                <div>Find her. I don't care what it takes. She has something that belongs to me.</div>
              </div>
              
              <div>He ends the call. Turns to face MARCUS (40s), a hulking man in a dark suit standing in the shadows.</div>
              
              <div className="text-center">
                <div className="font-bold">DAVID (CONT'D)</div>
                <div>You know what to do.</div>
              </div>
              
              <div className="text-center">
                <div className="font-bold">MARCUS</div>
                <div className="italic text-neutral-400">(nodding)</div>
                <div>Consider it done.</div>
              </div>
              
              <div>Marcus exits. David turns back to the window, his reflection cold and calculating.</div>
              
              <div className="text-center">
                <div className="font-bold">DAVID</div>
                <div className="italic text-neutral-400">(quietly)</div>
                <div>You have no idea what you've started, little girl.</div>
              </div>
              
              <div>
                <div className="text-white font-bold uppercase">EXT. CORNER OF 5TH AND MAIN - DAY</div>
                <div className="mt-2">A busy intersection. People rushing in all directions. Maya waits nervously by a newsstand, watching everyone who passes.</div>
              </div>
              
              <div>An OLD MAN (70s) in a worn coat shuffles up beside her. He pretends to look at magazines.</div>
              
              <div className="text-center">
                <div className="font-bold">OLD MAN</div>
                <div className="italic text-neutral-400">(without looking at her)</div>
                <div>Don't turn around. They're watching.</div>
              </div>
              
              <div className="text-center">
                <div className="font-bold">MAYA</div>
                <div>You're the one who called?</div>
              </div>
              
              <div className="text-center">
                <div className="font-bold">OLD MAN</div>
                <div>Your father was my friend. Before they killed him.</div>
              </div>
              
              <div>Maya's breath catches.</div>
              
              <div className="text-center">
                <div className="font-bold">MAYA</div>
                <div className="italic text-neutral-400">(voice cracking)</div>
                <div>My father died in a car accident.</div>
              </div>
              
              <div className="text-center">
                <div className="font-bold">OLD MAN</div>
                <div>Is that what they told you?</div>
              </div>
              
              <div>He slips something into her pocket.</div>
              
              <div className="text-center">
                <div className="font-bold">OLD MAN (CONT'D)</div>
                <div>Everything you need is on that drive. Trust no one. Especially not—</div>
              </div>
              
              <div>A BLACK SUV screeches to a stop. The Old Man's eyes go wide.</div>
              
              <div className="text-center">
                <div className="font-bold">OLD MAN (CONT'D)</div>
                <div>Run.</div>
              </div>
              
              <div className="text-right font-bold uppercase">FADE TO BLACK.</div>
            </div>
          </details>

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

  // Sync local state when scriptInfo changes (e.g., switching scripts)
  React.useEffect(() => {
    setTitle(scriptInfo.title);
    setAuthor(scriptInfo.author);
    setDraftDate(scriptInfo.draftDate);
  }, [scriptInfo.title, scriptInfo.author, scriptInfo.draftDate]);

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
  canRedo,
  onOpenScriptMenu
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
              className="font-black text-xl tracking-tight text-slate-100 flex-shrink-0 w-6 h-6 flex items-center justify-center bg-purple-600 hover:bg-purple-500 active:bg-purple-700 rounded transition-colors"
              title="Scripts"
            >
              N
            </button>
            <button
              onClick={() => setShowScriptInfo(true)}
              className="flex items-center gap-1.5 min-w-0 group flex-1"
              title="Edit script details"
            >
              <span className="text-sm font-medium text-neutral-200 truncate group-hover:text-white transition-colors">
                {scriptInfo.title || 'Untitled'}
              </span>
              <Edit3 size={12} className="text-neutral-500 group-hover:text-purple-400 flex-shrink-0 transition-colors" />
            </button>
          </div>

          {/* Right Side Tools */}
          <div className="flex items-center gap-0.5 sm:gap-1">
            {/* Stats Button */}
            <button
              onClick={onStats}
              className="p-1.5 sm:p-2 text-neutral-400 hover:text-white active:bg-neutral-800 rounded-full transition-colors"
              title="Statistics"
            >
              <ChartPie size={18} />
            </button>

            {/* Help Button */}
            <button
              onClick={() => setShowHelp(true)}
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
            </div>

            {/* Download Menu - visible on all screen sizes */}
            <div className="relative">
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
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
          <div className="relative w-full sm:w-auto sm:min-w-[200px] bg-neutral-800 sm:rounded-lg rounded-t-2xl shadow-xl overflow-hidden border border-neutral-700">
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
