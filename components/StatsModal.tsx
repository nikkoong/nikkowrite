import React from 'react';
import { BlockType, ScriptBlock } from '../types';
import { X, MapPin, Users, MessageSquare, FileText, Clapperboard } from 'lucide-react';

interface StatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  blocks: ScriptBlock[];
  knownCharacters: string[];
  knownLocations: string[];
}

export const StatsModal: React.FC<StatsModalProps> = ({ isOpen, onClose, blocks, knownCharacters, knownLocations }) => {
  if (!isOpen) return null;

  const sceneCount = blocks.filter(b => b.type === BlockType.SCENE_HEADING).length;
  const dialogueCount = blocks.filter(b => b.type === BlockType.DIALOGUE).length;
  const actionCount = blocks.filter(b => b.type === BlockType.ACTION).length;
  
  // Rough word count approximation
  const wordCount = blocks.reduce((acc, block) => acc + block.content.trim().split(/\s+/).length, 0);

  // Estimate pages (very rough rule of thumb: ~55 lines per page in standard format, but blocks != lines)
  // Let's just stick to raw stats for accuracy.

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-neutral-900 border border-neutral-700 w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-800 bg-neutral-800/50">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Clapperboard size={18} className="text-purple-400" />
            Script Stats
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-neutral-700 rounded-full text-neutral-400 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto p-4 space-y-6">
          
          {/* Key Metrics */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-neutral-800 p-3 rounded-xl border border-neutral-700">
              <div className="flex items-center gap-2 text-neutral-400 text-xs uppercase font-bold mb-1">
                <FileText size={12} /> Scenes
              </div>
              <div className="text-2xl font-mono text-white">{sceneCount}</div>
            </div>
            <div className="bg-neutral-800 p-3 rounded-xl border border-neutral-700">
              <div className="flex items-center gap-2 text-neutral-400 text-xs uppercase font-bold mb-1">
                <MessageSquare size={12} /> Dialogue
              </div>
              <div className="text-2xl font-mono text-white">{dialogueCount}</div>
            </div>
             <div className="bg-neutral-800 p-3 rounded-xl border border-neutral-700">
              <div className="flex items-center gap-2 text-neutral-400 text-xs uppercase font-bold mb-1">
                <Users size={12} /> Characters
              </div>
              <div className="text-2xl font-mono text-white">{knownCharacters.length}</div>
            </div>
            <div className="bg-neutral-800 p-3 rounded-xl border border-neutral-700">
              <div className="flex items-center gap-2 text-neutral-400 text-xs uppercase font-bold mb-1">
                <MapPin size={12} /> Locations
              </div>
              <div className="text-2xl font-mono text-white">{knownLocations.length}</div>
            </div>
          </div>

          <div className="bg-neutral-800/50 rounded-xl p-3 border border-neutral-800">
             <div className="text-xs text-neutral-500 font-bold uppercase mb-2">Total Words</div>
             <div className="text-xl text-neutral-300 font-mono">{wordCount}</div>
          </div>

          {/* Details Lists */}
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-bold text-neutral-300 mb-2 flex items-center gap-2">
                <Users size={14} /> Characters
              </h3>
              <div className="flex flex-wrap gap-2">
                {knownCharacters.length > 0 ? (
                  knownCharacters.map((char, i) => (
                    <span key={i} className="px-2 py-1 bg-neutral-800 border border-neutral-700 rounded text-xs font-mono text-neutral-300">
                      {char}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-neutral-600 italic">No characters yet</span>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-neutral-300 mb-2 flex items-center gap-2">
                <MapPin size={14} /> Locations
              </h3>
               <div className="flex flex-col gap-1">
                {knownLocations.length > 0 ? (
                  knownLocations.map((loc, i) => (
                    <div key={i} className="text-xs font-mono text-neutral-400 border-l-2 border-neutral-700 pl-2 py-0.5">
                      {loc}
                    </div>
                  ))
                ) : (
                  <span className="text-xs text-neutral-600 italic">No locations yet</span>
                )}
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};