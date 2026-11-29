/**
 * Item notes (SPEC 5.9): paragraphs and bullets of text runs with bold, italic and links.
 * Plain data — never HTML — so nothing pasted into a note can run as code.
 */

export interface RichSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  href?: string;
}

export interface RichBlock {
  type: 'paragraph' | 'bullet';
  spans: RichSpan[];
}

export interface RichText {
  blocks: RichBlock[];
}

/** Only web links are kept. Adds https:// to bare domains ("budgetbytes.com"). */
export function safeHref(raw: string | null | undefined): string | undefined {
  const value = raw?.trim();
  if (!value) return undefined;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function sameFormat(a: RichSpan, b: RichSpan) {
  return !!a.bold === !!b.bold && !!a.italic === !!b.italic && a.href === b.href;
}

/** Merges neighboring runs with the same format, drops empty runs and empty blocks at the ends. */
export function normalizeRichText(rt: RichText): RichText {
  const blocks = rt.blocks.map((block) => {
    const spans: RichSpan[] = [];
    for (const span of block.spans) {
      if (!span.text) continue;
      const clean: RichSpan = { text: span.text };
      if (span.bold) clean.bold = true;
      if (span.italic) clean.italic = true;
      const href = safeHref(span.href);
      if (href) clean.href = href;
      const prev = spans[spans.length - 1];
      if (prev && sameFormat(prev, clean)) prev.text += clean.text;
      else spans.push(clean);
    }
    return { type: block.type, spans };
  });
  const isBlank = (b: RichBlock) => b.type === 'paragraph' && b.spans.every((s) => !s.text.trim());
  while (blocks.length && isBlank(blocks[0])) blocks.shift();
  while (blocks.length && isBlank(blocks[blocks.length - 1])) blocks.pop();
  return { blocks };
}

export function isRichTextEmpty(rt: RichText | undefined): boolean {
  return !rt || rt.blocks.every((b) => b.spans.every((s) => !s.text.trim()));
}

/** Plain text (for screen readers and search). */
export function richTextToPlain(rt: RichText | undefined): string {
  if (!rt) return '';
  return rt.blocks.map((b) => (b.type === 'bullet' ? '• ' : '') + b.spans.map((s) => s.text).join('')).join('\n');
}

/** Groups neighboring bullets so they can be drawn as one list. */
export function groupBlocks(rt: RichText): ({ type: 'paragraph'; block: RichBlock } | { type: 'list'; items: RichBlock[] })[] {
  const out: ({ type: 'paragraph'; block: RichBlock } | { type: 'list'; items: RichBlock[] })[] = [];
  for (const block of rt.blocks) {
    const last = out[out.length - 1];
    if (block.type === 'bullet') {
      if (last?.type === 'list') last.items.push(block);
      else out.push({ type: 'list', items: [block] });
    } else out.push({ type: 'paragraph', block });
  }
  return out;
}
