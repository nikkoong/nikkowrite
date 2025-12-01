import { GoogleGenAI, Type, Schema } from "@google/genai";
import { BlockType, ScriptBlock, Suggestion } from '../types';

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.warn("Gemini API Key is missing.");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

export const suggestNextLines = async (
  contextBlocks: ScriptBlock[]
): Promise<Suggestion[]> => {
  const ai = getClient();
  if (!ai) return [];

  // Convert previous blocks to a simple text format for context
  const scriptText = contextBlocks
    .map(b => {
      if (b.type === BlockType.SCENE_HEADING) return `INT./EXT. ${b.content}`;
      if (b.type === BlockType.CHARACTER) return b.content.toUpperCase();
      if (b.type === BlockType.DIALOGUE) return b.content;
      if (b.type === BlockType.PARENTHETICAL) return `(${b.content})`;
      return b.content;
    })
    .join('\n');

  const systemInstruction = `You are a professional screenwriter assistant. 
  Your task is to suggest the next logical lines for the screenplay based on the context.
  Analyze the style, tone, and characters.
  Return suggestions for what comes next.
  Common patterns: 
  - After Character -> Dialogue
  - After Dialogue -> Character or Action
  - After Scene Heading -> Action`;

  try {
    const responseSchema: Schema = {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING, description: "The content of the line" },
          type: { 
            type: Type.STRING, 
            enum: Object.values(BlockType),
            description: "The type of screenplay element" 
          }
        },
        required: ["text", "type"]
      }
    };

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Here is the current script:\n\n${scriptText}\n\n---\nSuggest 3 potential next lines/blocks that could follow immediately.`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema
      }
    });

    const jsonText = response.text;
    if (!jsonText) return [];
    
    return JSON.parse(jsonText) as Suggestion[];

  } catch (error) {
    console.error("Gemini suggestion failed:", error);
    return [];
  }
};

export const autocompleteCharacter = async (
  contextBlocks: ScriptBlock[],
  partialName: string
): Promise<string[]> => {
    // Simple heuristic: extract characters from past blocks first
    const existingChars = new Set<string>();
    contextBlocks.forEach(b => {
        if (b.type === BlockType.CHARACTER) {
            existingChars.add(b.content.toUpperCase());
        }
    });

    const matches = Array.from(existingChars).filter(c => c.startsWith(partialName.toUpperCase()));
    return matches;
}
