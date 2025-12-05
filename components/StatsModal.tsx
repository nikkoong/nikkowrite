import React, { useState, useEffect, useMemo } from 'react';
import { BlockType, ScriptBlock } from '../types';
import { X, MapPin, Users, MessageSquare, FileText, Clapperboard, ChevronRight } from 'lucide-react';

const CHARACTER_DESCRIPTIONS_KEY = 'nikkowrite_character_descriptions';

// Load character descriptions from localStorage
const loadCharacterDescriptions = (): Record<string, string> => {
  try {
    const saved = localStorage.getItem(CHARACTER_DESCRIPTIONS_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.error('Failed to load character descriptions:', e);
  }
  return {};
};

// Save character descriptions to localStorage
const saveCharacterDescriptions = (descriptions: Record<string, string>) => {
  try {
    localStorage.setItem(CHARACTER_DESCRIPTIONS_KEY, JSON.stringify(descriptions));
  } catch (e) {
    console.error('Failed to save character descriptions:', e);
  }
};

interface StatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  blocks: ScriptBlock[];
  onNavigateToBlock?: (blockId: string) => void;
}

export const StatsModal: React.FC<StatsModalProps> = ({ isOpen, onClose, blocks, onNavigateToBlock }) => {
  const [characterDescriptions, setCharacterDescriptions] = useState<Record<string, string>>(loadCharacterDescriptions);
  const [expandedCharacter, setExpandedCharacter] = useState<string | null>(null);
  const [editingDescription, setEditingDescription] = useState<string>('');

  // Save descriptions whenever they change
  useEffect(() => {
    saveCharacterDescriptions(characterDescriptions);
  }, [characterDescriptions]);

  // Calculate character dialogue counts and sort by lines
  const charactersWithStats = useMemo(() => {
    const charStats: Record<string, { name: string; dialogueCount: number }> = {};
    
    let currentCharacter: string | null = null;
    blocks.forEach(b => {
      if (b.type === BlockType.CHARACTER && b.content.trim()) {
        currentCharacter = b.content.trim().toUpperCase();
        if (!charStats[currentCharacter]) {
          charStats[currentCharacter] = { name: currentCharacter, dialogueCount: 0 };
        }
      } else if (b.type === BlockType.DIALOGUE && currentCharacter) {
        charStats[currentCharacter].dialogueCount++;
      } else if (b.type !== BlockType.PARENTHETICAL) {
        currentCharacter = null;
      }
    });
    
    return Object.values(charStats).sort((a, b) => b.dialogueCount - a.dialogueCount);
  }, [blocks]);

  // Get scenes with their block IDs for navigation
  const scenes = useMemo(() => {
    return blocks
      .filter(b => b.type === BlockType.SCENE_HEADING && b.content.trim())
      .map((b, index) => ({
        id: b.id,
        content: b.content.trim().toUpperCase(),
        sceneNumber: index + 1
      }));
  }, [blocks]);

  const sceneCount = scenes.length;
  const dialogueCount = blocks.filter(b => b.type === BlockType.DIALOGUE).length;

  // Rough word count approximation
  const wordCount = blocks.reduce((acc, block) => {
    const words = block.content.trim().split(/\s+/).filter(w => w.length > 0);
    return acc + words.length;
  }, 0);

  const handleCharacterClick = (charName: string) => {
    if (expandedCharacter === charName) {
      // Save and close
      setCharacterDescriptions(prev => ({
        ...prev,
        [charName]: editingDescription
      }));
      setExpandedCharacter(null);
      setEditingDescription('');
    } else {
      // Open this character's description
      setExpandedCharacter(charName);
      setEditingDescription(characterDescriptions[charName] || '');
    }
  };

  const handleSceneClick = (blockId: string) => {
    if (onNavigateToBlock) {
      onNavigateToBlock(blockId);
      onClose();
    }
  };

  if (!isOpen) return null;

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
              <div className="text-2xl font-mono text-white">{charactersWithStats.length}</div>
            </div>
            <div className="bg-neutral-800 p-3 rounded-xl border border-neutral-700">
              <div className="flex items-center gap-2 text-neutral-400 text-xs uppercase font-bold mb-1">
                <MapPin size={12} /> Locations
              </div>
              <div className="text-2xl font-mono text-white">{scenes.length}</div>
            </div>
          </div>

          <div className="bg-neutral-800/50 rounded-xl p-3 border border-neutral-800">
             <div className="text-xs text-neutral-500 font-bold uppercase mb-2">Total Words</div>
             <div className="text-xl text-neutral-300 font-mono">{wordCount}</div>
          </div>

          {/* Characters Section */}
          <div>
            <h3 className="text-sm font-bold text-neutral-300 mb-2 flex items-center gap-2">
              <Users size={14} /> Characters
              <span className="text-xs font-normal text-neutral-500">(by dialogue lines)</span>
            </h3>
            <div className="flex flex-col gap-1">
              {charactersWithStats.length > 0 ? (
                charactersWithStats.map((char) => (
                  <div key={char.name}>
                    <button
                      onClick={() => handleCharacterClick(char.name)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-colors ${
                        expandedCharacter === char.name 
                          ? 'bg-purple-900/30 border border-purple-700' 
                          : 'bg-neutral-800 border border-neutral-700 hover:border-neutral-600'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <ChevronRight 
                          size={14} 
                          className={`text-neutral-500 transition-transform ${expandedCharacter === char.name ? 'rotate-90' : ''}`} 
                        />
                        <span className="text-xs font-mono text-neutral-300">{char.name}</span>
                      </div>
                      <span className="text-xs text-neutral-500">{char.dialogueCount} lines</span>
                    </button>
                    
                    {/* Character Description Input */}
                    {expandedCharacter === char.name && (
                      <div className="mt-1 ml-5 mr-1">
                        <textarea
                          value={editingDescription}
                          onChange={(e) => {
                            setEditingDescription(e.target.value);
                            // Auto-resize
                            e.target.style.height = 'auto';
                            e.target.style.height = `${e.target.scrollHeight}px`;
                          }}
                          onFocus={(e) => {
                            // Set initial height on focus
                            e.target.style.height = 'auto';
                            e.target.style.height = `${e.target.scrollHeight}px`;
                          }}
                          placeholder="Character description..."
                          className="w-full bg-neutral-800 border border-neutral-600 rounded-lg px-3 py-2 text-xs text-neutral-300 placeholder-neutral-500 focus:outline-none focus:border-purple-500 resize-none overflow-hidden min-h-[60px]"
                          autoFocus
                        />
                        <div className="text-xs text-neutral-500 mt-1 italic">
                          Click character name again to save
                        </div>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <span className="text-xs text-neutral-600 italic">No characters yet</span>
              )}
            </div>
          </div>

          {/* Scenes Section - Clickable Navigation */}
          <div>
            <h3 className="text-sm font-bold text-neutral-300 mb-2 flex items-center gap-2">
              <MapPin size={14} /> Scenes
              <span className="text-xs font-normal text-neutral-500">(click to navigate)</span>
            </h3>
            <div className="flex flex-col gap-1">
              {scenes.length > 0 ? (
                scenes.map((scene) => (
                  <button
                    key={scene.id}
                    onClick={() => handleSceneClick(scene.id)}
                    className="flex items-center gap-2 text-left text-xs font-mono text-neutral-400 border-l-2 border-neutral-700 pl-2 py-1.5 hover:border-purple-500 hover:text-purple-400 hover:bg-neutral-800/50 rounded-r transition-colors"
                  >
                    <span className="text-neutral-600 w-6">{scene.sceneNumber}.</span>
                    <span className="truncate">{scene.content}</span>
                  </button>
                ))
              ) : (
                <span className="text-xs text-neutral-600 italic">No scenes yet</span>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
