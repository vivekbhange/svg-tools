// Removes anything in an SVG that could run code or reach out to the network when the SVG is used inline:
// <script>, <foreignObject>, on* event handlers, javascript: and other unsafe links, and <use> elements that
// point outside the file. Built on DOMPurify's SVG profile. The caller passes a DOMPurify instance and the
// window it is bound to, so the same code runs in the browser and in tests (jsdom).

const CONFIG = {
  USE_PROFILES: { svg: true, svgFilters: true },
  // <use> is common in icons and sprites. It is kept only when it points inside the same file (see the hook).
  ADD_TAGS: ['use'],
  FORBID_TAGS: ['foreignObject', 'script', 'iframe', 'embed', 'object'],
  RETURN_DOM_FRAGMENT: true,
};

const hooked = new WeakSet();

function addHooks(purify) {
  if (hooked.has(purify)) return;
  hooked.add(purify);
  purify.addHook('afterSanitizeAttributes', (node) => {
    if (node.nodeName.toLowerCase() !== 'use') return;
    for (const name of ['href', 'xlink:href']) {
      const v = node.getAttribute(name);
      if (v !== null && !v.trim().startsWith('#')) node.removeAttribute(name);
    }
  });
}

/** Clean an SVG string. Returns the cleaned SVG as XML, or null if there is no <svg> element in it. */
export function sanitizeSvg(svg, purify, win = globalThis) {
  addHooks(purify);
  const frag = purify.sanitize(svg, CONFIG);
  const root = frag.querySelector('svg');
  if (!root) return null;
  return new win.XMLSerializer().serializeToString(root);
}

/** Quick check used to warn people: does this SVG contain scripts, event handlers or javascript: links? */
export function hasActiveContent(svg) {
  return /<script\b|<foreignObject\b|\son[a-z]+\s*=|javascript\s*:/i.test(svg);
}
