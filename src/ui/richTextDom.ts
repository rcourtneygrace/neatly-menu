/**
 * Converts between the notes editor (a contenteditable element) and RichText data.
 * Reading keeps only text, bold, italic, links and bullets; everything else in pasted content is dropped.
 */
import { groupBlocks, normalizeRichText, safeHref, type RichBlock, type RichSpan, type RichText } from '../domain/richText';

interface Format {
  bold?: boolean;
  italic?: boolean;
  href?: string;
}

const BLOCK_TAGS = new Set(['DIV', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'SECTION', 'ARTICLE']);

export function domToRichText(root: HTMLElement): RichText {
  const blocks: RichBlock[] = [];
  let current: RichBlock | null = null;

  const startBlock = (type: RichBlock['type']) => {
    current = { type, spans: [] };
    blocks.push(current);
  };
  const ensureBlock = () => {
    if (!current) startBlock('paragraph');
    return current!;
  };

  const walk = (node: Node, fmt: Format) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? '').replace(/ /g, ' ');
      if (text) ensureBlock().spans.push({ text, ...fmt });
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    const tag = node.tagName;
    if (tag === 'BR') {
      // A <br> that ends a block (Safari's "<div><br></div>" blank line) doesn't start another one.
      if (!node.nextSibling && current) return;
      startBlock(current?.type === 'bullet' ? 'bullet' : 'paragraph');
      return;
    }
    if (tag === 'UL' || tag === 'OL') {
      for (const child of Array.from(node.childNodes)) {
        if (child instanceof HTMLElement && child.tagName === 'LI') {
          startBlock('bullet');
          child.childNodes.forEach((n) => walk(n, fmt));
        } else walk(child, fmt);
      }
      current = null;
      return;
    }
    const next: Format = { ...fmt };
    if (tag === 'B' || tag === 'STRONG') next.bold = true;
    if (tag === 'I' || tag === 'EM') next.italic = true;
    if (tag === 'A') next.href = safeHref(node.getAttribute('href'));
    if (tag === 'SPAN') {
      const weight = node.style.fontWeight;
      if (weight === 'bold' || Number(weight) >= 600) next.bold = true;
      if (node.style.fontStyle === 'italic') next.italic = true;
    }
    if (BLOCK_TAGS.has(tag) || tag === 'LI') {
      startBlock(tag === 'LI' ? 'bullet' : 'paragraph');
      node.childNodes.forEach((n) => walk(n, next));
      current = null;
      return;
    }
    node.childNodes.forEach((n) => walk(n, next));
  };

  root.childNodes.forEach((n) => walk(n, {}));
  return normalizeRichText({ blocks });
}

function spanToNode(doc: Document, span: RichSpan): Node {
  let node: Node = doc.createTextNode(span.text);
  if (span.italic) {
    const i = doc.createElement('i');
    i.appendChild(node);
    node = i;
  }
  if (span.bold) {
    const b = doc.createElement('b');
    b.appendChild(node);
    node = b;
  }
  if (span.href) {
    const a = doc.createElement('a');
    a.setAttribute('href', span.href);
    a.appendChild(node);
    node = a;
  }
  return node;
}

/** Fills the editor from saved notes (built with DOM calls, never innerHTML). */
export function richTextToDom(doc: Document, rt: RichText | undefined): DocumentFragment {
  const frag = doc.createDocumentFragment();
  if (!rt) return frag;
  for (const group of groupBlocks(rt)) {
    if (group.type === 'paragraph') {
      const div = doc.createElement('div');
      if (group.block.spans.length) group.block.spans.forEach((s) => div.appendChild(spanToNode(doc, s)));
      else div.appendChild(doc.createElement('br'));
      frag.appendChild(div);
    } else {
      const ul = doc.createElement('ul');
      for (const item of group.items) {
        const li = doc.createElement('li');
        item.spans.forEach((s) => li.appendChild(spanToNode(doc, s)));
        ul.appendChild(li);
      }
      frag.appendChild(ul);
    }
  }
  return frag;
}
