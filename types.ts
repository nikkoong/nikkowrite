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

export interface ScriptInfo {
  title: string;
  author: string;
  draftDate: string;
}

export interface SavedScript {
  id: string;
  info: ScriptInfo;
  blocks: ScriptBlock[];
  lastModified: number; // timestamp
}
