// SVG to a React component: attributes camelCased (stroke-width becomes strokeWidth, xlink:href becomes
// xlinkHref), class becomes className, style strings become objects, event handlers are dropped, and the
// root <svg> passes through any props it is given.
import { parseXml, findSvg, decodeEntities } from './xml.js';

const SPECIAL = { class: 'className', for: 'htmlFor', tabindex: 'tabIndex', crossorigin: 'crossOrigin' };
const KEEP_PREFIX = new Set(['xlink', 'xml', 'xmlns']);

export function jsxAttrName(name) {
  if (SPECIAL[name]) return SPECIAL[name];
  if (/^(data|aria)-/.test(name)) return name;
  return name.replace(/[:-]+([a-zA-Z])/g, (_, c) => c.toUpperCase());
}

function cssPropName(p) {
  if (p.startsWith('--')) return p;
  if (p.startsWith('-ms-')) p = p.slice(1);
  return p.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

/** Split a style attribute on semicolons that are not inside quotes or brackets. */
export function parseStyle(style) {
  const out = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  const push = (part) => {
    const colon = part.indexOf(':');
    if (colon < 0) return;
    const prop = part.slice(0, colon).trim();
    const value = part.slice(colon + 1).trim();
    if (prop && value) out.push([cssPropName(prop.startsWith('--') ? prop : prop.toLowerCase()), value]);
  };
  for (let i = 0; i < style.length; i++) {
    const c = style[i];
    if (quote) { if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(') depth++;
    else if (c === ')') depth = Math.max(0, depth - 1);
    else if (c === ';' && depth === 0) { push(style.slice(start, i)); start = i + 1; }
  }
  push(style.slice(start));
  return out;
}

const jsString = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
const jsKey = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : jsString(k));

function attrsToJsx(attrs) {
  const parts = [];
  for (const { name, value } of attrs) {
    const prefix = name.includes(':') ? name.split(':')[0] : '';
    if (prefix && !KEEP_PREFIX.has(prefix)) continue; // editor leftovers such as inkscape:label
    if (/^on/i.test(name)) continue; // event handlers never belong in a component made from a file
    if (name === 'style') {
      const decls = parseStyle(decodeEntities(value));
      if (decls.length) parts.push(`style={{ ${decls.map(([k, v]) => `${jsKey(k)}: ${jsString(v)}`).join(', ')} }}`);
      continue;
    }
    const v = value.replace(/[\r\n\t]+/g, ' ');
    parts.push(v.includes('"') ? `${jsxAttrName(name)}='${v}'` : `${jsxAttrName(name)}="${v}"`);
  }
  return parts;
}

function textToJsx(text, raw) {
  if (raw) return `{\`${decodeEntities(text).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\`}`;
  return text.replace(/[{}]/g, (c) => `{'${c}'}`);
}

function emit(node, depth, isRoot) {
  const pad = '  '.repeat(depth);
  const attrs = attrsToJsx(node.attrs);
  if (isRoot) attrs.push('{...props}');
  const open = `<${node.name}${attrs.length ? ' ' + attrs.join(' ') : ''}`;
  const rawText = node.name === 'style' || node.name === 'script';
  const kids = node.children.filter((c) => c.name || c.text.trim());
  if (!kids.length) return `${pad}${open} />`;
  if (kids.every((c) => !c.name)) {
    const text = node.children.map((c) => c.text).join('');
    const body = rawText || kids.some((c) => c.cdata) ? textToJsx(text, true) : textToJsx(text.replace(/\s+/g, ' ').trim(), false);
    return `${pad}${open}>${body}</${node.name}>`;
  }
  const inner = kids.map((c) => (c.name ? emit(c, depth + 1, false) : `${'  '.repeat(depth + 1)}${textToJsx(c.text.replace(/\s+/g, ' ').trim(), false)}`));
  return `${pad}${open}>\n${inner.join('\n')}\n${pad}</${node.name}>`;
}

/** A component name from a file name: "arrow-left.svg" becomes ArrowLeft. */
export function componentName(fileName = '') {
  const base = String(fileName).replace(/\.[^.]*$/, '');
  const name = base.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
  if (!name) return 'SvgIcon';
  return /^[0-9]/.test(name) ? `Svg${name}` : name;
}

/** Convert an SVG string to the source of a React component (export default function). */
export function svgToJsx(svg, name = 'SvgIcon') {
  const root = findSvg(parseXml(svg));
  if (!root) throw new Error('No <svg> element found.');
  const safe = /^[A-Z][A-Za-z0-9_$]*$/.test(name) ? name : componentName(name);
  return `export default function ${safe}(props) {\n  return (\n${emit(root, 2, true)}\n  );\n}\n`;
}
