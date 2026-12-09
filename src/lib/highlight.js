// Colours SVG/XML source for the editor's under-layer: one <div class="ln"> per source line.
// It only wraps text in coloured spans, never changes it, so it lines up with the textarea above it.
// Text is escaped before any markup is added, so nothing typed can become HTML.

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/** Split the source into [class, text] tokens that together cover every character exactly once. */
export function tokens(src) {
  const out = [];
  const push = (cls, text) => { if (text) out.push([cls, text]); };
  let i = 0;
  const upto = (marker, from) => { const e = src.indexOf(marker, from); return e < 0 ? src.length : e + marker.length; };
  while (i < src.length) {
    if (src.startsWith('<!--', i)) { const e = upto('-->', i + 4); push('t-com', src.slice(i, e)); i = e; continue; }
    if (src.startsWith('<![CDATA[', i)) { const e = upto(']]>', i + 9); push('t-cd', src.slice(i, e)); i = e; continue; }
    if (src.startsWith('<?', i) || src.startsWith('<!', i)) { const e = upto('>', i + 2); push('t-com', src.slice(i, e)); i = e; continue; }
    if (src[i] === '<') {
      const name = /<\/?[^\s/>]*/y;
      name.lastIndex = i;
      const n = name.exec(src)[0];
      push('t-tag', n);
      i += n.length;
      // Inside a tag: attribute names, values and the closing bracket.
      const inner = /(\s+)|([^\s=/>"']+)|(=)|("[^"]*"?|'[^']*'?)|(\/?>)|([/])/y;
      while (i < src.length) {
        inner.lastIndex = i;
        const m = inner.exec(src);
        if (!m) break;
        if (m[1]) push('', m[1]);
        else if (m[2]) push('t-attr', m[2]);
        else if (m[3]) push('t-eq', m[3]);
        else if (m[4]) push('t-val', m[4]);
        else if (m[5]) { push('t-tag', m[5]); i += m[0].length; break; }
        else push('t-tag', m[6]);
        i += m[0].length;
        if (m[1] && src[i] === '<') break; // an unclosed tag: let the next tag start fresh
      }
      continue;
    }
    const next = src.indexOf('<', i);
    const e = next < 0 ? src.length : next;
    push('', src.slice(i, e));
    i = e;
  }
  return out;
}

/** HTML for the under-layer. Spans never cross a line, so each line is its own block. */
export function highlight(text) {
  const lines = [''];
  for (const [cls, t] of tokens(text)) {
    const parts = t.split('\n');
    parts.forEach((p, k) => {
      if (k > 0) lines.push('');
      if (p) lines[lines.length - 1] += cls ? `<span class="${cls}">${esc(p)}</span>` : esc(p);
    });
  }
  // An empty line still needs its height; a space keeps it without changing the text.
  return lines.map((l, i) => `<div class="ln" data-n="${i + 1}">${l || ' '}</div>`).join('');
}

/** Very large files skip the colouring and keep only line numbers, so typing stays instant. */
export function plain(text) {
  return text.split('\n').map((l, i) => `<div class="ln" data-n="${i + 1}">${esc(l) || ' '}</div>`).join('');
}
