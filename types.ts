export enum BlockType {
  SCENE_HEADING = 'SCENE_HEADING',
  ACTION = 'ACTION',
  CHARACTER = 'CHARACTER',
  DIALOGUE = 'DIALOGUE',
  PARENTHETICAL = 'PARENTHETICAL',
  TRANSITION = 'TRANSITION',
  SHOT = 'SHOT',
}

export interface ScriptBlock {
  id: string;
  type: BlockType;
  content: string;
  /**
   * True when the writer picked this element type by hand. Auto-detection
   * leaves a locked line alone until its text is cleared.
   */
  locked?: boolean;
}

export interface ScriptInfo {
  title: string;
  author: string;
  draftDate: string;
  /** Contact lines for the bottom corner of the title page. */
  contact?: string;
}

export interface SavedScript {
  id: string;
  info: ScriptInfo;
  blocks: ScriptBlock[];
  lastModified: number; // timestamp
  /** Set while the script sits in Recently deleted. */
  deletedAt?: number;
  /** Writer's notes per character, keyed by upper-case name. */
  characterNotes?: Record<string, string>;
}
