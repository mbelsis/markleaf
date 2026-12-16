import { EditorState, Compartment, EditorSelection } from '@codemirror/state';
import {
  EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter,
  drawSelection, dropCursor, placeholder, highlightSpecialChars, rectangularSelection,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab, undo, redo, selectAll } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { syntaxHighlighting, HighlightStyle, indentOnInput, bracketMatching, indentUnit } from '@codemirror/language';
import { search, searchKeymap, highlightSelectionMatches, openSearchPanel, findNext, findPrevious } from '@codemirror/search';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { tags as t } from '@lezer/highlight';

import MarkdownIt from 'markdown-it';
import footnote from 'markdown-it-footnote';
import taskLists from 'markdown-it-task-lists';
import { full as emoji } from 'markdown-it-emoji';
import anchor from 'markdown-it-anchor';
import sub from 'markdown-it-sub';
import sup from 'markdown-it-sup';
import mark from 'markdown-it-mark';
import deflist from 'markdown-it-deflist';
import frontMatter from 'markdown-it-front-matter';
import githubAlerts from 'markdown-it-github-alerts';
import katexPlugin from '@vscode/markdown-it-katex';
import hljs from 'highlight.js/lib/common';
import DOMPurify from 'dompurify';
import morphdom from 'morphdom';
import 'katex/dist/katex.min.css';

// ---------------------------------------------------------------- bridge ---

window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
window.addEventListener('unhandledrejection', (e) => window.__errors.push(String(e.reason)));

const bridge = window.webkit?.messageHandlers?.bridge;
const post = (type, data) => { if (bridge) bridge.postMessage({ type, ...(data || {}) }); };

const $ = (s) => document.querySelector(s);
const root = document.documentElement;
const preview = $('#preview');
const previewPane = $('#preview-pane');
const darkMQ = window.matchMedia('(prefers-color-scheme: dark)');
const unwrap = (m) => (m && m.default) || m;
const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const prefs = {
  viewMode: 'split', theme: 'system', fontSize: 15, lineNumbers: false, wordWrap: true,
  outline: false, syncScroll: true, spellcheck: true, split: 0.5,
  ...(window.__PREFS__ || {}),
};
let baseDir = null;   // folder of the open document, for resolving relative images
let docName = 'Untitled';

// -------------------------------------------------------------- markdown ---

const md = new MarkdownIt({ html: true, linkify: true, typographer: false, breaks: false });
md.use(unwrap(footnote))
  .use(unwrap(taskLists), { enabled: true })
  .use(emoji)
  .use(unwrap(anchor), { tabIndex: false })
  .use(unwrap(sub))
  .use(unwrap(sup))
  .use(unwrap(mark))
  .use(unwrap(deflist))
  .use(unwrap(frontMatter), () => {})
  .use(unwrap(githubAlerts))
  .use(unwrap(katexPlugin), { throwOnError: false, output: 'html' });

// Tag block elements with their source line so the two panes can be kept in sync.
md.core.ruler.push('source_lines', (state) => {
  for (const tok of state.tokens) {
    if (tok.map && (tok.nesting === 1 || tok.type === 'hr' || tok.type === 'code_block')) {
      tok.attrSet('data-line', String(tok.map[0]));
    }
  }
});

md.renderer.rules.fence = (tokens, idx) => {
  const tok = tokens[idx];
  const lang = tok.info.trim().split(/\s+/)[0] || '';
  const line = tok.map ? ` data-line="${tok.map[0]}"` : '';
  if (lang === 'mermaid') {
    return `<div class="mermaid-block"${line} data-src="${encodeURIComponent(tok.content)}"></div>\n`;
  }
  let body;
  if (lang && hljs.getLanguage(lang)) {
    try { body = hljs.highlight(tok.content, { language: lang, ignoreIllegals: true }).value; } catch { body = null; }
  }
  if (body == null) body = escapeHtml(tok.content);
  const cls = lang ? ` class="hljs language-${escapeHtml(lang)}"` : ' class="hljs"';
  return `<div class="code-wrap"${line}><button class="copy-btn" type="button">Copy</button><pre><code${cls}>${body}</code></pre></div>\n`;
};

md.renderer.rules.front_matter = (tokens, idx) => {
  const tok = tokens[idx];
  const line = tok.map ? ` data-line="${tok.map[0]}"` : '';
  return `<pre class="front-matter"${line}><code>${escapeHtml(tok.meta || '')}</code></pre>\n`;
};

function localURL(src) {
  if (!src || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(src)) {
    if (!/^file:\/\//i.test(src || '')) return null;
    src = src.replace(/^file:\/\/(localhost)?/i, '');
  }
  let path = src.split(/[?#]/)[0];
  try { path = decodeURI(path); } catch { /* keep as typed */ }
  if (!path.startsWith('/')) {
    if (!baseDir) return null;
    path = baseDir.replace(/\/$/, '') + '/' + path;
  }
  return 'mdapp://local' + path.split('/').map(encodeURIComponent).join('/');
}

function buildTree(text, live) {
  let html;
  try { html = md.render(text); } catch (e) { html = `<pre>${escapeHtml(String(e))}</pre>`; }
  const el = document.createElement('article');
  el.innerHTML = DOMPurify.sanitize(html, { ADD_ATTR: ['target'] });
  if (live) {
    for (const media of el.querySelectorAll('img[src], video[src], audio[src], source[src]')) {
      const url = localURL(media.getAttribute('src'));
      if (url) media.setAttribute('src', url);
    }
  }
  return el;
}

// Mermaid is large, so it is loaded only when a document first uses it.
let mermaidLoading = null;
let mermaidTheme = null;
let mermaidCount = 0;
const mermaidCache = new Map();

function loadMermaid() {
  mermaidLoading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'mermaid.min.js';
    s.onload = () => resolve(window.mermaid);
    s.onerror = () => { mermaidLoading = null; reject(new Error('mermaid failed to load')); };
    document.head.appendChild(s);
  });
  return mermaidLoading;
}

async function fillMermaid(tree) {
  const blocks = tree.querySelectorAll('.mermaid-block');
  if (!blocks.length) return;
  let mermaid;
  try { mermaid = await loadMermaid(); } catch { return; }
  const theme = darkMQ.matches ? 'dark' : 'default';
  if (theme !== mermaidTheme) {
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme });
    mermaidTheme = theme;
  }
  for (const block of blocks) {
    let src = '';
    try { src = decodeURIComponent(block.dataset.src || ''); } catch { /* leave empty */ }
    const key = theme + '\n' + src;
    let out = mermaidCache.get(key);
    if (out === undefined) {
      const id = 'mmd' + (++mermaidCount);
      try {
        out = (await mermaid.render(id, src)).svg;
      } catch (e) {
        out = `<pre class="mermaid-error">${escapeHtml((e && e.message) || String(e))}</pre>`;
        document.getElementById(id)?.remove();
        document.getElementById('d' + id)?.remove();
      }
      if (mermaidCache.size > 200) mermaidCache.delete(mermaidCache.keys().next().value);
      mermaidCache.set(key, out);
    }
    block.innerHTML = out;
  }
}

let renderTimer = 0;
let renderSeq = 0;
let lastRenderMs = 0;

function scheduleRender(delay) {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(render, delay ?? clamp(lastRenderMs * 2, 50, 500));
}

async function render() {
  clearTimeout(renderTimer);
  const seq = ++renderSeq;
  const t0 = performance.now();
  const text = view.state.doc.toString();
  const tree = buildTree(text, true);
  await fillMermaid(tree);
  if (seq !== renderSeq) return;
  morphdom(preview, tree, { childrenOnly: true, onBeforeElUpdated: (from, to) => !from.isEqualNode(to) });
  preview.classList.toggle('empty', !text.trim());
  lastRenderMs = performance.now() - t0;
  updateOutline();
  updateCounts(text);
  if (view.hasFocus) syncFromEditor(true);
}

// ---------------------------------------------------------------- editor ---

const gutterComp = new Compartment();
const wrapComp = new Compartment();
const spellComp = new Compartment();

const editorTheme = EditorView.theme({
  '&': { height: '100%', color: 'var(--fg)', backgroundColor: 'var(--bg)', fontSize: 'var(--font-size)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.65', overflow: 'auto' },
  '.cm-content': { padding: '22px 0 80px', caretColor: 'var(--accent)' },
  '.cm-line': { padding: '0 26px' },
  '.cm-gutters': { backgroundColor: 'var(--bg)', color: 'var(--muted)', border: 'none', paddingLeft: '6px' },
  '.cm-lineNumbers .cm-gutterElement': { fontSize: '0.8em', opacity: '0.7', lineHeight: '2.06' },
  '.cm-activeLine': { backgroundColor: 'var(--active-line)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--fg)', opacity: '1' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--accent)', borderLeftWidth: '2px' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: 'var(--selection)' },
  '.cm-selectionMatch': { backgroundColor: 'var(--hover)' },
  '.cm-searchMatch': { backgroundColor: 'var(--mark-bg)', outline: 'none' },
  '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: 'var(--selection)', outline: '1px solid var(--accent)' },
  '.cm-placeholder': { color: 'var(--muted)' },
});

const highlightStyle = HighlightStyle.define([
  { tag: t.heading1, fontWeight: '700', fontSize: '1.35em' },
  { tag: t.heading2, fontWeight: '700', fontSize: '1.2em' },
  { tag: t.heading3, fontWeight: '700', fontSize: '1.08em' },
  { tag: [t.heading4, t.heading5, t.heading6], fontWeight: '700' },
  { tag: t.strong, fontWeight: '700' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through', color: 'var(--muted)' },
  { tag: t.link, color: 'var(--link)' },
  { tag: t.url, color: 'var(--muted)' },
  { tag: t.monospace, color: 'var(--hl-built)' },
  { tag: t.quote, color: 'var(--muted)', fontStyle: 'italic' },
  { tag: t.labelName, color: 'var(--hl-title)' },
  { tag: t.string, color: 'var(--hl-string)' },
  { tag: [t.processingInstruction, t.meta, t.contentSeparator], color: 'var(--muted)' },
  { tag: [t.comment, t.blockComment], color: 'var(--hl-comment)' },
  { tag: [t.tagName, t.angleBracket], color: 'var(--hl-attr)' },
  { tag: t.attributeName, color: 'var(--hl-number)' },
]);

// YAML front matter at the very top of the document, so the editor does not style it as a heading.
const frontMatterSyntax = {
  defineNodes: [{ name: 'FrontMatter', block: true, style: t.meta }],
  parseBlock: [{
    name: 'FrontMatter',
    before: 'HorizontalRule',
    parse(cx, line) {
      if (cx.lineStart !== 0 || !/^---\s*$/.test(line.text)) return false;
      if (!/^(?:[\w.-]+\s*:|#|---\s*$)/.test(cx.peekLine() || '')) return false;
      while (cx.nextLine()) {
        if (/^(?:---|\.\.\.)\s*$/.test(line.text)) {
          const end = cx.lineStart + line.text.length;
          cx.nextLine();
          cx.addElement(cx.elt('FrontMatter', 0, end));
          return true;
        }
      }
      cx.addElement(cx.elt('FrontMatter', 0, cx.prevLineEnd()));
      return true;
    },
  }],
};

function gutterExt() { return prefs.lineNumbers ? [lineNumbers(), highlightActiveLineGutter()] : []; }
function wrapExt() { return prefs.wordWrap ? EditorView.lineWrapping : []; }
function spellExt() {
  return EditorView.contentAttributes.of({ spellcheck: String(!!prefs.spellcheck), autocorrect: 'off', autocapitalize: 'off' });
}

let suppressChange = false;

function createState(text) {
  return EditorState.create({
    doc: text,
    extensions: [
      keymap.of([
        { key: 'Mod-b', run: () => runCommand('bold') },
        { key: 'Mod-i', run: () => runCommand('italic') },
        { key: 'Mod-e', run: () => runCommand('code') },
        { key: 'Mod-k', run: () => runCommand('link') },
        { key: 'Mod-Shift-x', run: () => runCommand('strike') },
      ]),
      highlightSpecialChars(),
      history(),
      drawSelection(),
      dropCursor(),
      EditorState.allowMultipleSelections.of(true),
      indentUnit.of('    '),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      rectangularSelection(),
      highlightActiveLine(),
      highlightSelectionMatches(),
      search({ top: true }),
      markdown({ base: markdownLanguage, extensions: [frontMatterSyntax] }),
      syntaxHighlighting(highlightStyle),
      editorTheme,
      placeholder('Start writing Markdown…'),
      keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, indentWithTab]),
      gutterComp.of(gutterExt()),
      wrapComp.of(wrapExt()),
      spellComp.of(spellExt()),
      EditorView.updateListener.of(onUpdate),
      EditorView.domEventHandlers({
        paste: (event) => {
          const files = [...(event.clipboardData?.files || [])];
          if (files.some((f) => f.type.startsWith('image/'))) {
            event.preventDefault();
            post('pasteImage');
            return true;
          }
          return false;
        },
      }),
    ],
  });
}

function onUpdate(update) {
  if (update.docChanged) {
    if (!suppressChange) post('change', { text: update.state.doc.toString() });
    scheduleRender();
  }
  if (update.docChanged || update.selectionSet) updatePosition(update.state);
}

const view = new EditorView({ state: createState(''), parent: $('#editor-pane') });
view.scrollDOM.addEventListener('scroll', () => queueSync('editor'), { passive: true });

// ------------------------------------------------------- format commands ---

function runLength(state, pos, ch, dir) {
  let n = 0;
  while (true) {
    const at = dir < 0 ? pos - n - 1 : pos + n;
    if (at < 0 || at >= state.doc.length || state.sliceDoc(at, at + 1) !== ch) return n;
    n++;
  }
}

function isWrapped(state, from, to, mark) {
  const len = mark.length;
  if (state.sliceDoc(from - len, from) !== mark || state.sliceDoc(to, to + len) !== mark) return false;
  if (mark === '*' || mark === '**') {
    // `*` runs can mean italic (1), bold (2) or both (3).
    const before = runLength(state, from, '*', -1);
    const after = runLength(state, to, '*', 1);
    const n = Math.min(before, after);
    return mark === '*' ? n % 2 === 1 : n >= 2;
  }
  return true;
}

// Shrink a range so it does not start or end on whitespace (markers must hug the text).
function trimRange(state, from, to) {
  while (from < to && /\s/.test(state.sliceDoc(from, from + 1))) from++;
  while (to > from && /\s/.test(state.sliceDoc(to - 1, to))) to--;
  return { from, to };
}

function toggleInline(mark) {
  const { state } = view;
  const len = mark.length;
  const tr = state.changeByRange((range) => {
    let { from, to } = range;
    if (from === to) {
      const word = state.wordAt(from);
      if (word) ({ from, to } = word);
    } else {
      ({ from, to } = trimRange(state, from, to));
    }
    if (isWrapped(state, from, to, mark)) {
      return {
        changes: [{ from: from - len, to: from }, { from: to, to: to + len }],
        range: EditorSelection.range(from - len, to - len),
      };
    }
    const inner = state.sliceDoc(from, to);
    if (inner.length > 2 * len && inner.startsWith(mark) && inner.endsWith(mark)) {
      return {
        changes: [{ from, to: from + len }, { from: to - len, to }],
        range: EditorSelection.range(from, to - 2 * len),
      };
    }
    return {
      changes: [{ from, insert: mark }, { from: to, insert: mark }],
      range: EditorSelection.range(from + len, to + len),
    };
  });
  view.dispatch(state.update(tr, { scrollIntoView: true, userEvent: 'input' }));
}

const PREFIX = /^(\s*)(#{1,6}[ \t]+|[-*+][ \t]+\[[ xX]\][ \t]+|[-*+][ \t]+|\d+[.)][ \t]+)?/;

function selectedLines(state) {
  const lines = [];
  const seen = new Set();
  for (const range of state.selection.ranges) {
    let last = state.doc.lineAt(range.to).number;
    // A selection that ends at the start of a line does not include that line.
    if (!range.empty && range.to === state.doc.line(last).from && last > state.doc.lineAt(range.from).number) last--;
    for (let n = state.doc.lineAt(range.from).number; n <= last; n++) {
      if (!seen.has(n)) { seen.add(n); lines.push(state.doc.line(n)); }
    }
  }
  return lines;
}

function setLinePrefix(kind) {
  const { state } = view;
  let lines = selectedLines(state);
  if (lines.length > 1) lines = lines.filter((l) => l.text.trim());
  if (!lines.length) return;
  const make = (i) => {
    if (kind === 'ul') return '- ';
    if (kind === 'ol') return `${i + 1}. `;
    if (kind === 'task') return '- [ ] ';
    if (kind === 'p') return '';
    return '#'.repeat(Number(kind.slice(1))) + ' ';
  };
  const kindOf = (prefix) => {
    if (!prefix) return 'p';
    if (prefix[0] === '#') return 'h' + prefix.trim().length;
    if (/\[[ xX]\]/.test(prefix)) return 'task';
    return /^\d/.test(prefix) ? 'ol' : 'ul';
  };
  const allSame = lines.every((l) => kindOf(PREFIX.exec(l.text)[2]) === kind);
  const changes = lines.map((line, i) => {
    const m = PREFIX.exec(line.text);
    const from = line.from + m[1].length;
    return { from, to: from + (m[2] || '').length, insert: allSame ? '' : make(i) };
  });
  view.dispatch({ changes, scrollIntoView: true, userEvent: 'input' });
}

function toggleQuote() {
  const { state } = view;
  const lines = selectedLines(state);
  const all = lines.every((l) => /^\s*>/.test(l.text));
  const changes = lines.map((line) => {
    if (!all) return { from: line.from, insert: '> ' };
    const m = /^\s*> ?/.exec(line.text);
    return { from: line.from, to: line.from + m[0].length };
  });
  view.dispatch({ changes, scrollIntoView: true, userEvent: 'input' });
}

// Insert `text` as its own block; `selFrom`/`selTo` select a range inside it.
function insertBlock(text, selFrom, selTo) {
  const { state } = view;
  const range = state.selection.main;
  const line = state.doc.lineAt(range.to);
  let from;
  let to;
  let lead = '';
  if (line.text.trim() === '') {
    from = line.from; to = line.to;
    if (line.number > 1 && state.doc.line(line.number - 1).text.trim() !== '') lead = '\n';
  } else {
    from = to = line.to;
    lead = '\n\n';
  }
  const next = line.number < state.doc.lines ? state.doc.line(line.number + 1).text : null;
  const trail = next === null ? '\n' : next.trim() === '' ? '' : '\n';
  const start = from + lead.length;
  view.dispatch({
    changes: { from, to, insert: lead + text + trail },
    selection: EditorSelection.range(start + (selFrom ?? text.length), start + (selTo ?? selFrom ?? text.length)),
    scrollIntoView: true,
    userEvent: 'input',
  });
}

function insertCodeBlock() {
  const { state } = view;
  const range = state.selection.main;
  if (range.empty) return insertBlock('```\n\n```', 3);
  const trimmed = trimRange(state, range.from, range.to);
  const from = state.doc.lineAt(trimmed.from).from;
  const to = state.doc.lineAt(trimmed.to).to;
  view.dispatch({
    changes: [{ from, insert: '```\n' }, { from: to, insert: '\n```' }],
    selection: EditorSelection.cursor(from + 3),
    scrollIntoView: true,
    userEvent: 'input',
  });
}

function insertLink() {
  const { state } = view;
  const tr = state.changeByRange((selected) => {
    const range = selected.empty ? selected : trimRange(state, selected.from, selected.to);
    const sel = state.sliceDoc(range.from, range.to);
    if (/^(https?:\/\/|mailto:)\S+$/.test(sel)) {
      return {
        changes: { from: range.from, to: range.to, insert: `[text](${sel})` },
        range: EditorSelection.range(range.from + 1, range.from + 5),
      };
    }
    const label = sel || 'text';
    const urlAt = range.from + label.length + 3;
    return {
      changes: { from: range.from, to: range.to, insert: `[${label}](url)` },
      range: sel ? EditorSelection.range(urlAt, urlAt + 3) : EditorSelection.range(range.from + 1, range.from + 5),
    };
  });
  view.dispatch(state.update(tr, { scrollIntoView: true, userEvent: 'input' }));
}

function insertText(text) {
  view.dispatch(view.state.replaceSelection(text), { scrollIntoView: true, userEvent: 'input' });
}

const TABLE = '| Column 1 | Column 2 | Column 3 |\n| -------- | -------- | -------- |\n| Cell     | Cell     | Cell     |\n| Cell     | Cell     | Cell     |';

function setPref(key, value) {
  prefs[key] = value;
  applyPrefs();
  post('prefs', { prefs });
}

const commands = {
  bold: () => toggleInline('**'),
  italic: () => toggleInline('*'),
  strike: () => toggleInline('~~'),
  code: () => toggleInline('`'),
  highlight: () => toggleInline('=='),
  h1: () => setLinePrefix('h1'), h2: () => setLinePrefix('h2'), h3: () => setLinePrefix('h3'),
  h4: () => setLinePrefix('h4'), h5: () => setLinePrefix('h5'), h6: () => setLinePrefix('h6'),
  paragraph: () => setLinePrefix('p'),
  ul: () => setLinePrefix('ul'),
  ol: () => setLinePrefix('ol'),
  task: () => setLinePrefix('task'),
  quote: toggleQuote,
  codeblock: insertCodeBlock,
  mathblock: () => insertBlock('$$\n\n$$', 3),
  table: () => insertBlock(TABLE, 2, 10),
  hr: () => insertBlock('---'),
  link: insertLink,
  image: () => post('pickImage'),
  footnote: () => {
    const used = new Set([...view.state.doc.toString().matchAll(/\[\^(\d+)\]/g)].map((m) => Number(m[1])));
    let n = 1;
    while (used.has(n)) n++;
    insertText(`[^${n}]`);
    const end = view.state.doc.length;
    const tail = view.state.doc.toString().endsWith('\n') ? '\n' : '\n\n';
    view.dispatch({ changes: { from: end, insert: `${tail}[^${n}]: ` } });
  },
  undo: () => undo(view),
  redo: () => redo(view),
  selectAll: () => selectAll(view),
  find: () => { if (prefs.viewMode === 'preview') setPref('viewMode', 'split'); openSearchPanel(view); },
  findNext: () => findNext(view),
  findPrevious: () => findPrevious(view),
  'zoom:in': () => setPref('fontSize', clamp(prefs.fontSize + 1, 10, 32)),
  'zoom:out': () => setPref('fontSize', clamp(prefs.fontSize - 1, 10, 32)),
  'zoom:reset': () => setPref('fontSize', 15),
};

function runCommand(name) {
  const [group, arg] = name.split(':');
  if (group === 'view') setPref('viewMode', arg);
  else if (group === 'theme') setPref('theme', arg);
  else if (group === 'toggle') setPref(arg, !prefs[arg]);
  else if (commands[name]) commands[name]();
  else return false;
  if (!['find', 'findNext', 'findPrevious'].includes(name) && prefs.viewMode !== 'preview') view.focus();
  return true;
}

// --------------------------------------------------------------- toolbar ---

const svg = (body) => `<svg viewBox="0 0 24 24">${body}</svg>`;
const TOOLS = [
  ['bold', 'Bold (⌘B)', '<b>B</b>'],
  ['italic', 'Italic (⌘I)', '<i style="font-family:Georgia,serif">I</i>'],
  ['strike', 'Strikethrough (⇧⌘X)', '<s>S</s>'],
  ['code', 'Inline code (⌘E)', svg('<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>')],
  null,
  ['h1', 'Heading 1 (⌥⌘1)', 'H1'],
  ['h2', 'Heading 2 (⌥⌘2)', 'H2'],
  ['h3', 'Heading 3 (⌥⌘3)', 'H3'],
  null,
  ['ul', 'Bulleted list (⇧⌘8)', svg('<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>')],
  ['ol', 'Numbered list (⇧⌘7)', svg('<path d="M10 6h11M10 12h11M10 18h11"/><text x="2" y="9">1</text><text x="2" y="15">2</text><text x="2" y="21">3</text>')],
  ['task', 'Task list (⇧⌘L)', svg('<path d="M3 6l2 2 4-4M13 6h8M13 17h8"/><rect x="3" y="14" width="6" height="6" rx="1"/>')],
  ['quote', 'Quote (⇧⌘.)', svg('<path d="M5 7h5v6l-2 4H5.5l2-4H5zM14 7h5v6l-2 4h-2.5l2-4H14z"/>')],
  null,
  ['link', 'Link (⌘K)', svg('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>')],
  ['image', 'Image (⇧⌘I)', svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 15l-5-5L6 20"/>')],
  ['codeblock', 'Code block (⌥⌘C)', svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 9l-3 3 3 3M14 9l3 3-3 3"/>')],
  ['table', 'Table (⌥⌘T)', svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18M3 14.5h18M9 4v16M15 4v16"/>')],
  ['hr', 'Horizontal rule', svg('<path d="M4 12h16"/>')],
];

function buildToolbar() {
  const bar = $('#toolbar');
  let html = `<button data-cmd="toggle:outline" title="Outline (⇧⌘O)">${svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>')}</button><span class="sep"></span>`;
  for (const tool of TOOLS) {
    html += tool ? `<button data-cmd="${tool[0]}" title="${tool[1]}">${tool[2]}</button>` : '<span class="sep"></span>';
  }
  html += '<span class="spacer"></span><span class="seg">'
    + '<button data-cmd="view:editor" title="Editor only (⌘1)">Editor</button>'
    + '<button data-cmd="view:split" title="Editor and preview (⌘2)">Split</button>'
    + '<button data-cmd="view:preview" title="Preview only (⌘3)">Preview</button></span>';
  bar.innerHTML = html;
  bar.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in the editor
  bar.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-cmd]');
    if (btn) runCommand(btn.dataset.cmd);
  });
}

function applyPrefs() {
  root.dataset.view = prefs.viewMode;
  root.dataset.outline = prefs.outline ? 'on' : 'off';
  root.style.setProperty('--font-size', prefs.fontSize + 'px');
  root.style.setProperty('--split', String(prefs.split));
  for (const btn of document.querySelectorAll('#toolbar [data-cmd^="view:"]')) {
    btn.classList.toggle('on', btn.dataset.cmd === 'view:' + prefs.viewMode);
  }
  $('#toolbar [data-cmd="toggle:outline"]')?.classList.toggle('on', !!prefs.outline);
  view.dispatch({
    effects: [gutterComp.reconfigure(gutterExt()), wrapComp.reconfigure(wrapExt()), spellComp.reconfigure(spellExt())],
  });
}

// Draggable divider between editor and preview.
(() => {
  const divider = $('#divider');
  let dragging = false;
  divider.addEventListener('pointerdown', (e) => {
    dragging = true;
    divider.setPointerCapture(e.pointerId);
    divider.classList.add('dragging');
    e.preventDefault();
  });
  divider.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const left = $('#editor-pane').getBoundingClientRect().left;
    const right = previewPane.getBoundingClientRect().right;
    prefs.split = Math.round(clamp((e.clientX - left) / (right - left), 0.15, 0.85) * 1000) / 1000;
    root.style.setProperty('--split', String(prefs.split));
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    divider.classList.remove('dragging');
    post('prefs', { prefs });
  };
  divider.addEventListener('pointerup', end);
  divider.addEventListener('pointercancel', end);
  divider.addEventListener('dblclick', () => setPref('split', 0.5));
})();

// ------------------------------------------------------ outline + status ---

let outlineKey = '';

function updateOutline() {
  const items = [...preview.querySelectorAll('h1, h2, h3, h4, h5, h6')]
    .filter((h) => h.dataset.line !== undefined)
    .map((h) => ({ level: Number(h.tagName[1]), line: Number(h.dataset.line), text: h.textContent.trim() }));
  const key = JSON.stringify(items);
  if (key === outlineKey) return;
  outlineKey = key;
  $('#outline').innerHTML = '<div class="title">Outline</div>' + (items.length
    ? items.map((i) => `<div class="item l${i.level}" data-line="${i.line}" title="${escapeHtml(i.text)}">${escapeHtml(i.text) || '&nbsp;'}</div>`).join('')
    : '<div class="none">No headings yet</div>');
}

function jumpToLine(line0) {
  const line = view.state.doc.line(clamp(line0 + 1, 1, view.state.doc.lines));
  view.dispatch({
    selection: EditorSelection.cursor(line.from),
    effects: EditorView.scrollIntoView(line.from, { y: 'start', yMargin: 24 }),
  });
  const target = preview.querySelector(`[data-line="${line0}"]`);
  if (target) {
    lockPreviewUntil = performance.now() + 200;
    previewPane.scrollTop += target.getBoundingClientRect().top - previewPane.getBoundingClientRect().top - 16;
  }
  if (prefs.viewMode !== 'preview') view.focus();
}

$('#outline').addEventListener('click', (e) => {
  const item = e.target.closest('.item');
  if (item) jumpToLine(Number(item.dataset.line));
});

function updatePosition(state) {
  const sel = state.selection.main;
  const line = state.doc.lineAt(sel.head);
  let text = `Ln ${line.number}, Col ${sel.head - line.from + 1}`;
  const selected = state.selection.ranges.reduce((n, r) => n + (r.to - r.from), 0);
  if (selected) text += `  ·  ${selected.toLocaleString()} selected`;
  $('#stat-pos').textContent = text;
}

function updateCounts(text) {
  const words = (text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length;
  const minutes = Math.max(1, Math.round(words / 230));
  const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
  $('#stat-counts').textContent =
    `${plural(words, 'word')}  ·  ${plural(text.length, 'character')}  ·  ${plural(view.state.doc.lines, 'line')}  ·  ${words ? minutes + ' min read' : '0 min read'}`;
}

// ----------------------------------------------------------- scroll sync ---

let lockEditorUntil = 0;
let lockPreviewUntil = 0;
let syncQueued = null;

function anchors() {
  const origin = previewPane.getBoundingClientRect().top - previewPane.scrollTop;
  const out = [];
  let last = -1;
  for (const el of preview.querySelectorAll('[data-line]')) {
    const line = Number(el.dataset.line);
    if (line <= last) continue;
    last = line;
    out.push({ line, top: el.getBoundingClientRect().top - origin });
  }
  return out;
}

function queueSync(source) {
  if (!prefs.syncScroll || prefs.viewMode !== 'split') return;
  if (syncQueued) return;
  syncQueued = source;
  requestAnimationFrame(() => {
    const from = syncQueued;
    syncQueued = null;
    if (from === 'editor') syncFromEditor(false); else syncFromPreview();
  });
}

function syncFromEditor(force) {
  if (!prefs.syncScroll || prefs.viewMode !== 'split') return;
  const now = performance.now();
  if (!force && now < lockEditorUntil) return;
  const scroller = view.scrollDOM;
  const top = scroller.scrollTop;
  const max = scroller.scrollHeight - scroller.clientHeight;
  let target;
  if (top <= 0) target = 0;
  else if (top >= max - 1) target = previewPane.scrollHeight;
  else {
    const block = view.lineBlockAtHeight(top);
    const lineNo = view.state.doc.lineAt(block.from).number - 1;
    const line = lineNo + (block.height ? clamp((top - block.top) / block.height, 0, 1) : 0);
    const list = anchors();
    if (!list.length) return;
    let i = -1;
    while (i + 1 < list.length && list[i + 1].line <= line) i++;
    const a = i < 0 ? { line: 0, top: 0 } : list[i];
    const b = i + 1 < list.length ? list[i + 1] : { line: view.state.doc.lines, top: previewPane.scrollHeight };
    target = a.top + (b.top - a.top) * (b.line > a.line ? (line - a.line) / (b.line - a.line) : 0);
  }
  lockPreviewUntil = now + 150;
  previewPane.scrollTop = target;
}

function syncFromPreview() {
  const now = performance.now();
  if (now < lockPreviewUntil) return;
  const scroller = view.scrollDOM;
  const top = previewPane.scrollTop;
  const max = previewPane.scrollHeight - previewPane.clientHeight;
  let target;
  if (top <= 0) target = 0;
  else if (top >= max - 1) target = scroller.scrollHeight;
  else {
    const list = anchors();
    if (!list.length) return;
    let i = -1;
    while (i + 1 < list.length && list[i + 1].top <= top) i++;
    const a = i < 0 ? { line: 0, top: 0 } : list[i];
    const b = i + 1 < list.length ? list[i + 1] : { line: view.state.doc.lines, top: previewPane.scrollHeight };
    const line = a.line + (b.line - a.line) * (b.top > a.top ? (top - a.top) / (b.top - a.top) : 0);
    const whole = clamp(Math.floor(line), 0, view.state.doc.lines - 1);
    const block = view.lineBlockAt(view.state.doc.line(whole + 1).from);
    target = block.top + block.height * (line - whole);
  }
  lockEditorUntil = now + 150;
  scroller.scrollTop = target;
}

previewPane.addEventListener('scroll', () => queueSync('preview'), { passive: true });

// ---------------------------------------------------- preview interaction ---

preview.addEventListener('click', (e) => {
  const copy = e.target.closest('.copy-btn');
  if (copy) {
    const code = copy.parentElement.querySelector('code');
    post('copy', { text: code ? code.textContent : '' });
    copy.textContent = 'Copied';
    setTimeout(() => { copy.textContent = 'Copy'; }, 1200);
    return;
  }
  const link = e.target.closest('a');
  if (link) {
    e.preventDefault();
    const href = link.getAttribute('href') || '';
    if (href.startsWith('#')) {
      let id = href.slice(1);
      try { id = decodeURIComponent(id); } catch { /* keep */ }
      const target = id && preview.querySelector('#' + CSS.escape(id));
      if (target) previewPane.scrollTop += target.getBoundingClientRect().top - previewPane.getBoundingClientRect().top - 16;
    } else if (href) {
      post('openLink', { href });
    }
    return;
  }
  if (e.target.matches('input.task-list-item-checkbox')) {
    const item = e.target.closest('[data-line]');
    if (!item) return;
    const line = view.state.doc.line(clamp(Number(item.dataset.line) + 1, 1, view.state.doc.lines));
    const m = /^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[)([ xX])\]/.exec(line.text);
    if (!m) { e.preventDefault(); return; }
    const at = line.from + m[1].length;
    view.dispatch({ changes: { from: at, to: at + 1, insert: m[2] === ' ' ? 'x' : ' ' }, userEvent: 'input' });
  }
});

// Double-click in the preview jumps to that spot in the source.
preview.addEventListener('dblclick', (e) => {
  const el = e.target.closest('[data-line]');
  if (!el || prefs.viewMode === 'preview') return;
  const line = view.state.doc.line(clamp(Number(el.dataset.line) + 1, 1, view.state.doc.lines));
  view.dispatch({ selection: EditorSelection.cursor(line.from), effects: EditorView.scrollIntoView(line.from, { y: 'center' }) });
  view.focus();
});

// Files dropped on the window are handled natively; never let the page navigate.
for (const type of ['dragover', 'drop']) {
  window.addEventListener(type, (e) => {
    if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault();
  });
}

darkMQ.addEventListener('change', () => scheduleRender(0));

// ------------------------------------------------------------ native API ---

window.MD = {
  setDocument({ text, baseDir: dir, name }) {
    baseDir = dir || null;
    docName = name || 'Untitled';
    suppressChange = true;
    view.setState(createState(text || ''));
    suppressChange = false;
    view.scrollDOM.scrollTop = 0;
    previewPane.scrollTop = 0;
    updatePosition(view.state);
    render();
    if (prefs.viewMode !== 'preview') view.focus();
  },
  setBase({ baseDir: dir, name }) {
    baseDir = dir || null;
    docName = name || docName;
    render();
  },
  applyPrefs(next) {
    Object.assign(prefs, next || {});
    applyPrefs();
    scheduleRender(0);
  },
  command: (name) => runCommand(name),
  insertImages(list) {
    insertText(list.map((i) => `![${i.alt || ''}](${i.path})`).join('\n'));
    if (prefs.viewMode !== 'preview') view.focus();
  },
  getText: () => view.state.doc.toString(),
  // Clean HTML of the rendered document, for export and "Copy as HTML".
  getExport() {
    const tree = buildTree(view.state.doc.toString(), false);
    const live = preview.querySelectorAll('.mermaid-block');
    tree.querySelectorAll('.mermaid-block').forEach((block, i) => {
      if (live[i]) block.innerHTML = live[i].innerHTML;
    });
    tree.querySelectorAll('.copy-btn').forEach((b) => b.remove());
    tree.querySelectorAll('[data-line], [data-src]').forEach((el) => {
      el.removeAttribute('data-line');
      el.removeAttribute('data-src');
    });
    const h1 = tree.querySelector('h1');
    return {
      html: tree.innerHTML,
      title: (h1 && h1.textContent.trim()) || docName.replace(/\.[^.]+$/, ''),
      hasMath: !!tree.querySelector('.katex'),
    };
  },
};

buildToolbar();
applyPrefs();
updatePosition(view.state);
render();
post('ready');
