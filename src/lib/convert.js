// Exports that need no DOM: CSS data URLs, the SVG's own size, and a copy of the SVG at a chosen size
// (used to draw it sharply onto a canvas for PNG export).

/**
 * SVG as a URL-encoded data URI, the compact way: whitespace collapsed, double quotes swapped for single quotes
 * (so it fits inside url("...")), and only the characters that need it percent-encoded.
 */
export function svgToDataUri(svg) {
  let s = svg.trim().replace(/\s+/g, ' ');
  if (!s.includes("'")) s = s.replace(/"/g, "'");
  s = s.replace(/[%#<>{}"\\^`|]|[^\x20-\x7e]/gu, (c) => encodeURIComponent(c));
  return `data:image/svg+xml,${s}`;
}

/** SVG as a base64 data URI (UTF-8 safe). */
export function svgToBase64Uri(svg) {
  const utf8 = new TextEncoder().encode(svg);
  let bin = '';
  for (let i = 0; i < utf8.length; i += 0x8000) bin += String.fromCharCode(...utf8.subarray(i, i + 0x8000));
  return `data:image/svg+xml;base64,${btoa(bin)}`;
}

/** The value for CSS: url("data:image/svg+xml,..."). */
export function svgToCssUrl(svg, { base64 = false } = {}) {
  return `url("${base64 ? svgToBase64Uri(svg) : svgToDataUri(svg)}")`;
}

// ---- size ----

const ROOT = /<svg\b(?:"[^"]*"|'[^']*'|[^'">])*>/i;
const ATTR = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const UNITS = { '': 1, px: 1, pt: 4 / 3, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 };

function rootTag(svg) {
  const m = svg.replace(/<!--[\s\S]*?-->/g, (c) => ' '.repeat(c.length)).match(ROOT);
  return m ? { text: m[0], index: m.index } : null;
}

function rootAttrs(tag) {
  const out = {};
  for (const m of tag.matchAll(ATTR)) out[m[1]] = m[2] ?? m[3];
  return out;
}

function length(v) {
  const m = String(v ?? '').trim().match(/^([+]?\d*\.?\d+(?:e[-+]?\d+)?)\s*(px|pt|pc|mm|cm|in)?$/i);
  if (!m) return null;
  const n = parseFloat(m[1]) * UNITS[(m[2] || '').toLowerCase()];
  return n > 0 ? n : null;
}

function viewBox(v) {
  const p = String(v ?? '').trim().split(/[\s,]+/).map(Number);
  return p.length === 4 && p.every(Number.isFinite) && p[2] > 0 && p[3] > 0 ? p : null;
}

/** The size the SVG asks to be drawn at, in CSS pixels. Falls back to the viewBox, then to 300 × 150. */
export function svgSize(svg) {
  const tag = rootTag(svg);
  const a = tag ? rootAttrs(tag.text) : {};
  const w = length(a.width);
  const h = length(a.height);
  const vb = viewBox(a.viewBox);
  if (w && h) return { width: w, height: h };
  if (vb && w) return { width: w, height: (w * vb[3]) / vb[2] };
  if (vb && h) return { width: (h * vb[2]) / vb[3], height: h };
  if (vb) return { width: vb[2], height: vb[3] };
  return { width: w || 300, height: h || 150 };
}

/** A copy of the SVG whose root has exactly this width and height (and a viewBox, so the drawing scales). */
export function withSize(svg, width, height) {
  const tag = rootTag(svg);
  if (!tag) return svg;
  const a = rootAttrs(tag.text);
  const size = svgSize(svg);
  let t = tag.text.replace(/\s(width|height)\s*=\s*(?:"[^"]*"|'[^']*')/g, '');
  const extra = [`width="${width}"`, `height="${height}"`];
  if (!viewBox(a.viewBox)) extra.push(`viewBox="0 0 ${round(size.width)} ${round(size.height)}"`);
  t = t.replace(/^<svg\b/i, `<svg ${extra.join(' ')}`);
  return svg.slice(0, tag.index) + t + svg.slice(tag.index + tag.text.length);
}

const round = (n) => Math.round(n * 1000) / 1000;

/** A file name without its extension, safe to save with. */
export function baseName(name) {
  const b = String(name || '').replace(/\.[^.]*$/, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '');
  return b || 'image';
}
