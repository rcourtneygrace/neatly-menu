import { Fragment, useEffect, useRef, useState } from 'react';
import { groupBlocks, safeHref, type RichSpan, type RichText } from '../domain/richText';
import { Icon } from './Icon';
import { domToRichText, richTextToDom } from './richTextDom';
import './rich-text.css';

function Span({ span }: { span: RichSpan }) {
  let node = <>{span.text}</>;
  if (span.italic) node = <em>{node}</em>;
  if (span.bold) node = <strong>{node}</strong>;
  if (span.href)
    node = (
      <a href={span.href} target="_blank" rel="noopener noreferrer">
        {node}
      </a>
    );
  return node;
}

/** Read-only notes (Notes view, Quick-look, Show notes). */
export function RichTextView({ value }: { value: RichText }) {
  return (
    <div className="rich-text t-body">
      {groupBlocks(value).map((group, i) =>
        group.type === 'paragraph' ? (
          <p key={i}>
            {group.block.spans.length ? group.block.spans.map((s, j) => <Span key={j} span={s} />) : <br />}
          </p>
        ) : (
          <ul key={i}>
            {group.items.map((item, j) => (
              <li key={j}>
                {item.spans.map((s, k) => (
                  <Fragment key={k}>
                    <Span span={s} />
                  </Fragment>
                ))}
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}

/**
 * Notes editor (SPEC 5.9): Bold, Italic, Bulleted list, Link.
 * Uses the browser's editing commands; on every change the content is read back into RichText data.
 */
export function RichTextEditor({
  initial,
  onChange,
  label,
}: {
  initial?: RichText;
  onChange: (value: RichText) => void;
  label: string;
}) {
  const editor = useRef<HTMLDivElement>(null);
  const savedRange = useRef<Range | null>(null);
  const [active, setActive] = useState({ bold: false, italic: false, list: false });
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');

  useEffect(() => {
    const el = editor.current;
    if (!el) return;
    el.replaceChildren(richTextToDom(document, initial));
    // Only on mount: the editor owns its content afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const update = () => {
      const sel = document.getSelection();
      if (!sel || !editor.current?.contains(sel.anchorNode)) return;
      setActive({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        list: document.queryCommandState('insertUnorderedList'),
      });
    };
    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, []);

  function emit() {
    if (editor.current) onChange(domToRichText(editor.current));
  }

  function saveSelection() {
    const sel = document.getSelection();
    if (sel && sel.rangeCount && editor.current?.contains(sel.anchorNode)) savedRange.current = sel.getRangeAt(0).cloneRange();
  }

  function restoreSelection() {
    const range = savedRange.current;
    editor.current?.focus();
    if (!range) return;
    const sel = document.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }

  function command(name: 'bold' | 'italic' | 'insertUnorderedList') {
    restoreSelection();
    document.execCommand(name);
    saveSelection();
    emit();
  }

  function addLink() {
    const href = safeHref(linkUrl);
    setLinkOpen(false);
    setLinkUrl('');
    if (!href) return;
    restoreSelection();
    const sel = document.getSelection();
    if (sel && sel.isCollapsed) document.execCommand('insertText', false, linkUrl.trim());
    // Select what was just typed so it becomes the link text.
    if (sel && sel.isCollapsed && sel.anchorNode) {
      const r = document.createRange();
      const end = sel.anchorOffset;
      r.setStart(sel.anchorNode, Math.max(0, end - linkUrl.trim().length));
      r.setEnd(sel.anchorNode, end);
      sel.removeAllRanges();
      sel.addRange(r);
    }
    document.execCommand('createLink', false, href);
    sel?.collapseToEnd();
    emit();
  }

  // Keep the editor's selection when tapping toolbar buttons.
  const keepFocus = (e: React.MouseEvent | React.PointerEvent) => e.preventDefault();

  return (
    <div className="rte">
      <div className="rte__bar" role="toolbar" aria-label="Formatting">
        <button type="button" className="rte__btn rte__btn--b" aria-pressed={active.bold} aria-label="Bold" onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => command('bold')}>
          B
        </button>
        <button type="button" className="rte__btn rte__btn--i" aria-pressed={active.italic} aria-label="Italic" onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => command('italic')}>
          I
        </button>
        <button
          type="button"
          className="rte__btn"
          aria-pressed={active.list}
          aria-label="Bulleted list"
          onPointerDown={keepFocus}
          onMouseDown={keepFocus}
          onClick={() => command('insertUnorderedList')}
        >
          <Icon name="list" size={20} />
        </button>
        <button
          type="button"
          className="rte__btn"
          aria-pressed={linkOpen}
          aria-label="Link"
          onPointerDown={keepFocus}
          onMouseDown={keepFocus}
          onClick={() => {
            saveSelection();
            setLinkOpen((o) => !o);
          }}
        >
          <Icon name="link" size={20} />
        </button>
      </div>
      {linkOpen && (
        <div className="rte__link">
          <input
            className="rte__link-input t-input"
            type="url"
            inputMode="url"
            placeholder="Paste a link"
            autoFocus
            autoCapitalize="none"
            autoCorrect="off"
            value={linkUrl}
            aria-label="Link address"
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addLink();
              }
            }}
          />
          <button type="button" className="text-button t-caption-strong" onClick={addLink}>
            Add link
          </button>
        </div>
      )}
      <div
        ref={editor}
        className="rte__content rich-text t-body"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        onInput={emit}
        onBlur={saveSelection}
        onKeyUp={saveSelection}
        onPointerUp={saveSelection}
        onPaste={(e) => {
          // Paste as plain text; formatting comes from the toolbar.
          e.preventDefault();
          document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
        }}
      />
    </div>
  );
}
