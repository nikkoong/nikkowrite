export enum BlockType {
  SCENE_HEADING = 'SCENE_HEADING',
  ACTION = 'ACTION',
  CHARACTER = 'CHARACTER',
  DIALOGUE = 'DIALOGUE',
  PARENTHETICAL = 'PARENTHETICAL',
  TRANSITION = 'TRANSITION',
  SHOT = 'SHOT'
}

export interface ScriptBlock {
  id: string;
  type: BlockType;
  content: string;
}

export interface Suggestion {
  text: string;
  type: BlockType;
}

export const BLOCK_LABELS: Record<BlockType, string> = {
  [BlockType.SCENE_HEADING]: 'Scene',
  [BlockType.ACTION]: 'Action',
  [BlockType.CHARACTER]: 'Char',
  [BlockType.DIALOGUE]: 'Dial',
  [BlockType.PARENTHETICAL]: '(Paren)',
  [BlockType.TRANSITION]: 'Trans',
  [BlockType.SHOT]: 'Shot'
};
