import React from 'react';
import { BlockType, BLOCK_LABELS } from '../types';
import { Download, Undo2, Redo2, ChartPie } from 'lucide-react';

interface ToolbarProps {
  currentType: BlockType;
  onSetType: (type: BlockType) => void;
  onExport: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onStats: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export const Toolbar: React.FC<ToolbarProps> = ({ 
  currentType, 
  onSetType, 
  onExport,
  onUndo,
  onRedo,
  onStats,
  canUndo,
  canRedo
}) => {
  const commonTypes = [
    BlockType.SCENE_HEADING,
    BlockType.ACTION,
    BlockType.CHARACTER,
    BlockType.DIALOGUE,
    BlockType.PARENTHETICAL
  ];

  return (
    <div className="bg-neutral-900 border-b border-neutral-800 z-50 pt-[env(safe-area-inset-top)] shadow-lg flex-none">
      
      {/* Top Row: Branding, Stats, Actions */}
      <div className="flex items-center justify-between px-3 py-2 bg-neutral-950/80 backdrop-blur-md">
        
        {/* Branding */}
        <div className="flex items-center gap-3">
            <span className="font-black text-lg tracking-tight text-slate-100">
                NIKKO<span className="text-purple-500">WRITE</span>
            </span>
        </div>

        {/* Right Side Tools */}
        <div className="flex items-center gap-1">
             <button 
                onClick={onStats}
                className="p-2 text-neutral-400 hover:text-white active:bg-neutral-800 rounded-full transition-colors"
                title="Statistics"
            >
                <ChartPie size={18} />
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
            
            <button 
               onClick={onExport}
               className="p-2 text-neutral-400 hover:text-white active:bg-neutral-800 rounded-full transition-colors ml-1"
            >
                <Download size={18} />
            </button>
        </div>
      </div>

      {/* Bottom Row: Formatting (Scrollable) */}
      <div className="flex items-center gap-1 p-2 overflow-x-auto no-scrollbar bg-neutral-900/95 w-full border-t border-neutral-800">
        {commonTypes.map((type) => (
          <button
            key={type}
            onPointerDown={(e) => {
                e.preventDefault(); // Prevent keyboard dismissal
                onSetType(type);
            }}
            className={`
              flex-1 min-w-[70px] h-9 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider rounded transition-all border
              ${currentType === type 
                ? 'bg-neutral-200 text-black border-neutral-200 shadow-sm' 
                : 'bg-neutral-800 text-neutral-400 border-neutral-700 active:bg-neutral-700 hover:border-neutral-600'}
            `}
          >
            {BLOCK_LABELS[type]}
          </button>
        ))}
        <button
            onPointerDown={(e) => {
                e.preventDefault();
                onSetType(BlockType.TRANSITION);
            }}
             className={`
              min-w-[60px] h-9 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider rounded transition-all border
              ${currentType === BlockType.TRANSITION
                ? 'bg-neutral-200 text-black border-neutral-200' 
                : 'bg-neutral-800 text-neutral-400 border-neutral-700 active:bg-neutral-700 hover:border-neutral-600'}
            `}
        >
            Trans
        </button>
      </div>
    </div>
  );
};