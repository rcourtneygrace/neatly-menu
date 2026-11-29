import { describe, expect, it } from 'vitest';
import { domToRichText, richTextToDom } from './richTextDom';

function editor(html: string) {
  const el = document.createElement('div');
  el.innerHTML = html; // test input only
  return el;
}

describe('domToRichText', () => {
  it('reads paragraphs, bullets, bold, italic and links', () => {
    const rt = domToRichText(
      editor(
        'Grab:<ul><li><i>Street taco</i> size corn tortillas</li><li>Mild salsa verde, <b>not</b> the hot one</li></ul><div><a href="https://budgetbytes.com">Recipe</a></div>',
      ),
    );
    expect(rt.blocks).toEqual([
      { type: 'paragraph', spans: [{ text: 'Grab:' }] },
      { type: 'bullet', spans: [{ text: 'Street taco', italic: true }, { text: ' size corn tortillas' }] },
      { type: 'bullet', spans: [{ text: 'Mild salsa verde, ' }, { text: 'not', bold: true }, { text: ' the hot one' }] },
      { type: 'paragraph', spans: [{ text: 'Recipe', href: 'https://budgetbytes.com/' }] },
    ]);
  });

  it('drops scripts, images and unsafe links from pasted content', () => {
    const rt = domToRichText(editor('<div>Hi<img src=x onerror="alert(1)"><a href="javascript:alert(1)">there</a></div>'));
    expect(rt.blocks).toEqual([{ type: 'paragraph', spans: [{ text: 'Hithere' }] }]);
  });

  it('reads Safari line breaks as new paragraphs', () => {
    const rt = domToRichText(editor('One<div>Two</div><div><br></div><div>Three</div>'));
    expect(rt.blocks.map((b) => b.spans.map((s) => s.text).join(''))).toEqual(['One', 'Two', '', 'Three']);
  });
});

describe('round trip', () => {
  it('writes notes back into the editor unchanged', () => {
    const rt = {
      blocks: [
        { type: 'paragraph' as const, spans: [{ text: 'Use ' }, { text: 'bone-in', italic: true }, { text: ' thighs.' }] },
        { type: 'bullet' as const, spans: [{ text: 'Lemons', bold: true }] },
        { type: 'bullet' as const, spans: [{ text: 'Link', href: 'https://example.com/' }] },
      ],
    };
    const el = document.createElement('div');
    el.appendChild(richTextToDom(document, rt));
    expect(domToRichText(el)).toEqual(rt);
  });
});
