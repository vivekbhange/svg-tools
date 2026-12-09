// A small, strict-enough XML reader for SVG. It builds a plain tree ({ name, attrs, children } and text nodes)
// without a DOM, so the converters work in the browser and in Node alike. Comments, the XML declaration and
// the doctype are dropped. Attribute values and text are kept exactly as written (entities are not decoded).

const TAG = /<([^\s/>!?]+)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>/y;
const ATTR = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
const CLOSE = /<\/\s*([^\s>]+)\s*>/y;

export class XmlError extends Error {}

function lineOf(src, i) {
  return src.slice(0, i).split('\n').length;
}

export function parseXml(src) {
  const root = { name: '#root', attrs: [], children: [] };
  const stack = [root];
  let i = 0;
  const top = () => stack[stack.length - 1];
  while (i < src.length) {
    if (src.startsWith('<!--', i)) {
      const end = src.indexOf('-->', i + 4);
      if (end < 0) throw new XmlError(`Unclosed comment on line ${lineOf(src, i)}`);
      i = end + 3;
    } else if (src.startsWith('<![CDATA[', i)) {
      const end = src.indexOf(']]>', i + 9);
      if (end < 0) throw new XmlError(`Unclosed CDATA section on line ${lineOf(src, i)}`);
      top().children.push({ text: src.slice(i + 9, end), cdata: true });
      i = end + 3;
    } else if (src.startsWith('<?', i)) {
      const end = src.indexOf('?>', i + 2);
      if (end < 0) throw new XmlError(`Unclosed <? on line ${lineOf(src, i)}`);
      i = end + 2;
    } else if (src.startsWith('<!', i)) {
      // Doctype, possibly with an internal subset in [ ].
      const bracket = src.indexOf('[', i);
      const gt = src.indexOf('>', i);
      if (gt < 0) throw new XmlError(`Unclosed <! on line ${lineOf(src, i)}`);
      if (bracket >= 0 && bracket < gt) {
        const close = src.indexOf(']', bracket);
        const end = close < 0 ? -1 : src.indexOf('>', close);
        if (end < 0) throw new XmlError(`Unclosed doctype on line ${lineOf(src, i)}`);
        i = end + 1;
      } else i = gt + 1;
    } else if (src.startsWith('</', i)) {
      CLOSE.lastIndex = i;
      const m = CLOSE.exec(src);
      if (!m) throw new XmlError(`Broken closing tag on line ${lineOf(src, i)}`);
      if (top().name !== m[1]) throw new XmlError(`</${m[1]}> on line ${lineOf(src, i)} does not match <${top().name}>`);
      stack.pop();
      i = CLOSE.lastIndex;
    } else if (src[i] === '<') {
      TAG.lastIndex = i;
      const m = TAG.exec(src);
      if (!m) throw new XmlError(`Broken tag on line ${lineOf(src, i)}`);
      const attrs = [];
      for (const a of m[2].matchAll(ATTR)) attrs.push({ name: a[1], value: a[2] ?? a[3] ?? a[4] ?? '' });
      const el = { name: m[1], attrs, children: [] };
      top().children.push(el);
      if (!m[3]) stack.push(el);
      i = TAG.lastIndex;
    } else {
      const next = src.indexOf('<', i);
      const end = next < 0 ? src.length : next;
      top().children.push({ text: src.slice(i, end) });
      i = end;
    }
  }
  if (stack.length > 1) throw new XmlError(`<${top().name}> is never closed`);
  return root;
}

/** The first <svg> element in a parsed tree, or null. */
export function findSvg(node) {
  for (const c of node.children || []) {
    if (c.name === 'svg') return c;
    const inner = c.children && findSvg(c);
    if (inner) return inner;
  }
  return null;
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return ENT[e.toLowerCase()] ?? m;
  });
}
