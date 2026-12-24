import { describe, it, expect } from 'vitest';
import { buildFdx, readFdx } from './fdx';
import { readFountain } from './fountainParser';
import { EXAMPLE_FOUNTAIN } from './exampleScript';
import { BlockType } from '../types';

describe('Final Draft files', () => {
  it('round-trips the example script', () => {
    const { blocks } = readFountain(EXAMPLE_FOUNTAIN);
    const back = readFdx(
      buildFdx({ title: 'Tom & "Jo"', author: 'Jane', draftDate: '' }, blocks)
    );
    expect(back.blocks.map((b) => [b.type, b.content])).toEqual(
      blocks.map((b) => [b.type, b.content])
    );
    expect(back.info).toEqual({ title: 'Tom & "Jo"', author: 'Jane' });
  });

  it('joins styled runs and treats unknown types as action', () => {
    const { blocks } = readFdx(
      '<FinalDraft><Content><Paragraph Type="General"><Text>A </Text><Text Style="Bold">b&#233;</Text></Paragraph><Paragraph Type="Action"/></Content></FinalDraft>'
    );
    expect(blocks.map((b) => [b.type, b.content])).toEqual([[BlockType.ACTION, 'A bé']]);
  });

  it('refuses other XML', () => {
    expect(() => readFdx('<svg/>')).toThrow(/not a Final Draft/);
  });
});
