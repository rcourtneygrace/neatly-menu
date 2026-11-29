import { describe, expect, it } from 'vitest';
import { groupBlocks, isRichTextEmpty, normalizeRichText, richTextToPlain, safeHref } from './richText';

describe('safeHref', () => {
  it('keeps web links and adds https to bare domains', () => {
    expect(safeHref('https://budgetbytes.com/tacos')).toBe('https://budgetbytes.com/tacos');
    expect(safeHref('budgetbytes.com')).toBe('https://budgetbytes.com/');
  });
  it('drops anything that is not a web link', () => {
    expect(safeHref('javascript:alert(1)')).toBeUndefined();
    expect(safeHref('data:text/html,hi')).toBeUndefined();
    expect(safeHref('  ')).toBeUndefined();
  });
});

describe('normalizeRichText', () => {
  it('merges runs, drops empty runs and blank edge paragraphs, strips bad links', () => {
    const rt = normalizeRichText({
      blocks: [
        { type: 'paragraph', spans: [{ text: ' ' }] },
        { type: 'paragraph', spans: [{ text: 'Use ' }, { text: 'bone-' , italic: true }, { text: 'in', italic: true }, { text: '' }] },
        { type: 'bullet', spans: [{ text: 'x', href: 'javascript:0' }] },
        { type: 'paragraph', spans: [] },
      ],
    });
    expect(rt.blocks).toEqual([
      { type: 'paragraph', spans: [{ text: 'Use ' }, { text: 'bone-in', italic: true }] },
      { type: 'bullet', spans: [{ text: 'x' }] },
    ]);
  });
});

describe('helpers', () => {
  const rt = {
    blocks: [
      { type: 'paragraph' as const, spans: [{ text: 'Grab:' }] },
      { type: 'bullet' as const, spans: [{ text: 'Tortillas' }] },
      { type: 'bullet' as const, spans: [{ text: 'Limes' }] },
    ],
  };
  it('groups bullets into one list', () => {
    expect(groupBlocks(rt).map((g) => g.type)).toEqual(['paragraph', 'list']);
  });
  it('gives plain text and emptiness', () => {
    expect(richTextToPlain(rt)).toBe('Grab:\n• Tortillas\n• Limes');
    expect(isRichTextEmpty(rt)).toBe(false);
    expect(isRichTextEmpty({ blocks: [{ type: 'paragraph', spans: [{ text: '  ' }] }] })).toBe(true);
    expect(isRichTextEmpty(undefined)).toBe(true);
  });
});
