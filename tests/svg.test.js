import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import createDOMPurify from 'dompurify';
import { optimizeSvg, svgoConfig, bytes, saved, formatBytes } from '../src/lib/optimize.js';
import { svgToJsx, componentName, parseStyle } from '../src/lib/jsx.js';
import { svgToDataUri, svgToBase64Uri, svgToCssUrl, svgSize, withSize } from '../src/lib/convert.js';
import { sanitizeSvg, hasActiveContent } from '../src/lib/sanitize.js';
import { highlight, tokens } from '../src/lib/highlight.js';
import { parseXml, XmlError } from '../src/lib/xml.js';

const SAMPLE = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!-- Created with an editor -->
<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120" version="1.1">
  <metadata>
    <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description about="x"/></rdf:RDF>
  </metadata>
  <defs></defs>
  <g id="layer1" fill="none">
    <circle cx="60.000000" cy="60.000000" r="50.000000" stroke="#000000" stroke-width="4.000000"/>
    <path d="M 30.123456 60.000000 L 90.000000 60.000000" stroke="#ff0000" stroke-width="4.000000"/>
  </g>
</svg>
`;

test('optimize makes the sample smaller and keeps the viewBox', () => {
  const out = optimizeSvg(SAMPLE);
  assert.ok(bytes(out) < bytes(SAMPLE) * 0.7, `expected a real saving, got ${bytes(out)} of ${bytes(SAMPLE)}`);
  assert.match(out, /viewBox="0 0 120 120"/);
  assert.doesNotMatch(out, /metadata|<!--|<\?xml/);
  assert.ok(saved(bytes(SAMPLE), bytes(out)) > 30);
});

test('optimize options: precision, remove dimensions, keep comments and metadata, prefix IDs, pretty print', () => {
  assert.match(optimizeSvg(SAMPLE, { precision: 1 }), /M30\.1/);
  const noDims = optimizeSvg(SAMPLE, { removeDimensions: true });
  assert.doesNotMatch(noDims, /\swidth="120"/);
  assert.match(noDims, /viewBox="0 0 120 120"/);
  // With no viewBox, removing the size adds one so the drawing still scales.
  assert.match(optimizeSvg('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="20"><path d="M0 0h10"/></svg>', { removeDimensions: true }), /viewBox="0 0 10 20"/);
  assert.match(optimizeSvg(SAMPLE, { removeComments: false }), /<!--/);
  assert.match(optimizeSvg(SAMPLE, { removeMetadata: false }), /<metadata/);
  const ids = optimizeSvg('<svg xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g"><stop offset="0"/></linearGradient></defs><rect width="5" height="5" fill="url(#g)"/></svg>', { prefixIds: true, prefix: 'icon' });
  // SVGO also shortens IDs; the prefix is added to the ID and to every reference to it.
  const id = ids.match(/id="(icon-\w+)"/)?.[1];
  assert.ok(id, ids);
  assert.ok(ids.includes(`url(#${id})`));
  assert.match(optimizeSvg(SAMPLE, { pretty: true }), /\n {2}</);
  assert.equal(svgoConfig({ multipass: false }).multipass, false);
});

test('optimize reports broken SVG with a message', () => {
  assert.throws(() => optimizeSvg('<svg><g></svg>'), /./);
});

test('sizes are reported in bytes and kB', () => {
  assert.equal(bytes('é'), 2);
  assert.equal(formatBytes(999), '999 B');
  assert.equal(formatBytes(4200), '4.20 kB');
});

test('JSX: attributes camelCased, class to className, style to an object, props spread on the root', () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 24 24" class="icon" onclick="evil()">
  <path fill-rule="evenodd" clip-rule="evenodd" stroke-width="2" stroke-linecap="round" style="fill: red; stroke-opacity:0.5; -webkit-mask: url(data:x;y)" d="M0 0h24"/>
  <use xlink:href="#a" xml:space="preserve" data-name="x" aria-hidden="true"/>
  <text font-family="Arial">a {b}</text>
  <style>.a{fill:red}</style>
</svg>`;
  const jsx = svgToJsx(svg, 'ArrowLeft');
  assert.match(jsx, /^export default function ArrowLeft\(props\) \{\n {2}return \(\n {4}<svg /);
  assert.match(jsx, /className="icon"/);
  assert.match(jsx, /xmlnsXlink="http:\/\/www.w3.org\/1999\/xlink"/);
  assert.match(jsx, /viewBox="0 0 24 24" className="icon" \{\.\.\.props\}>/);
  assert.doesNotMatch(jsx, /onclick|onClick|evil/);
  assert.match(jsx, /fillRule="evenodd" clipRule="evenodd" strokeWidth="2" strokeLinecap="round"/);
  assert.match(jsx, /style=\{\{ fill: 'red', strokeOpacity: '0\.5', WebkitMask: 'url\(data:x;y\)' \}\}/);
  assert.match(jsx, /<use xlinkHref="#a" xmlSpace="preserve" data-name="x" aria-hidden="true" \/>/);
  assert.match(jsx, /<text fontFamily="Arial">a \{'\{'\}b\{'\}'\}<\/text>/);
  assert.match(jsx, /<style>\{`\.a\{fill:red\}`\}<\/style>/);
  assert.match(jsx, /\n {4}<\/svg>\n {2}\);\n\}\n$/);
});

test('JSX helpers: component names and style parsing', () => {
  assert.equal(componentName('arrow-left.svg'), 'ArrowLeft');
  assert.equal(componentName('24px icon.svg'), 'Svg24pxIcon');
  assert.equal(componentName(''), 'SvgIcon');
  assert.deepEqual(parseStyle('--brand: #f00; font-family: "a;b"'), [['--brand', '#f00'], ['fontFamily', '"a;b"']]);
});

test('data URL: URL-encoded with single quotes, or base64, wrapped for CSS', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">\n  <path fill="#f00" d="M0 0h10v10z"/>\n  <text>50% é</text>\n</svg>';
  assert.equal(
    svgToDataUri(svg),
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E %3Cpath fill='%23f00' d='M0 0h10v10z'/%3E %3Ctext%3E50%25 %C3%A9%3C/text%3E %3C/svg%3E",
  );
  // A single quote in the SVG means double quotes must be encoded instead of swapped.
  assert.equal(svgToDataUri(`<svg a="it's"/>`), "data:image/svg+xml,%3Csvg a=%22it's%22/%3E");
  assert.equal(svgToBase64Uri('<svg>é</svg>'), `data:image/svg+xml;base64,${Buffer.from('<svg>é</svg>').toString('base64')}`);
  assert.equal(svgToCssUrl('<svg/>'), 'url("data:image/svg+xml,%3Csvg/%3E")');
  assert.match(svgToCssUrl('<svg/>', { base64: true }), /^url\("data:image\/svg\+xml;base64,PHN2Zy8\+"\)$/);
});

test('size of an SVG and a resized copy for PNG export', () => {
  assert.deepEqual(svgSize('<svg width="24" height="12"/>'), { width: 24, height: 12 });
  assert.deepEqual(svgSize('<svg viewBox="0 0 200 100"/>'), { width: 200, height: 100 });
  assert.deepEqual(svgSize('<svg width="50" viewBox="0 0 200 100"/>'), { width: 50, height: 25 });
  assert.deepEqual(svgSize('<svg width="1in" height="72pt"/>'), { width: 96, height: 96 });
  assert.deepEqual(svgSize('<svg width="100%"/>'), { width: 300, height: 150 });
  const big = withSize('<!-- <svg> --><svg xmlns="http://www.w3.org/2000/svg" width="24" height="12"><path/></svg>', 96, 48);
  assert.match(big, /<svg width="96" height="48" viewBox="0 0 24 12" xmlns=/);
  assert.match(withSize('<svg viewBox="0 0 5 5" width="5"/>', 10, 10), /^<svg width="10" height="10" viewBox="0 0 5 5"\/>$/);
});

test('sanitiser strips <script>, on* handlers and javascript: links, and keeps the drawing', () => {
  const { window } = new JSDOM('');
  const purify = createDOMPurify(window);
  const dirty = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10" onload="alert(1)">
  <script>alert(2)</script>
  <defs><linearGradient id="g"><stop offset="0" stop-color="red"/></linearGradient></defs>
  <a href="javascript:alert(3)"><rect width="10" height="10" fill="url(#g)" onclick="alert(4)" onmouseover="alert(5)"/></a>
  <a xlink:href="javascript:alert(6)"><circle r="2"/></a>
  <foreignObject><div xmlns="http://www.w3.org/1999/xhtml" onclick="alert(7)">x</div></foreignObject>
  <use href="#g"/><use href="https://example.com/sprite.svg#x"/>
</svg>`;
  assert.ok(hasActiveContent(dirty));
  const clean = sanitizeSvg(dirty, purify, window);
  assert.doesNotMatch(clean, /<script|alert|onload|onclick|onmouseover|javascript:|foreignObject|example\.com/i);
  assert.match(clean, /<rect width="10" height="10" fill="url\(#g\)"/);
  assert.match(clean, /<linearGradient id="g">/);
  assert.match(clean, /viewBox="0 0 10 10"/);
  assert.match(clean, /<use href="#g"/);
  assert.ok(!hasActiveContent(clean));
  assert.equal(sanitizeSvg('<p>not an svg</p>', purify, window), null);
});

test('highlighter never changes the text and colours tags, attributes and values', () => {
  const src = '<?xml version="1.0"?>\n<svg a="1" b=\'2\'>\n  <!-- note\n  more -->\n  <path d="M0\n 0"/>text & <\n</svg>';
  const html = highlight(src);
  const text = html.replace(/<div class="ln" data-n="\d+">/g, '').replace(/<\/div>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  assert.equal(text.replace(/ \n/g, '\n').slice(0, -1), src.replace(/ \n/g, '\n'));
  assert.equal(tokens(src).map((t) => t[1]).join(''), src);
  assert.match(html, /<span class="t-attr">a<\/span>/);
  assert.match(html, /<span class="t-val">"1"<\/span>/);
  assert.equal((html.match(/class="ln"/g) || []).length, src.split('\n').length);
});

test('XML reader reports where an SVG is broken', () => {
  assert.throws(() => parseXml('<svg>\n<g>\n</svg>'), XmlError);
  assert.equal(parseXml('<!DOCTYPE svg [ <!ENTITY a "b"> ]><svg/>').children[0].name, 'svg');
});
