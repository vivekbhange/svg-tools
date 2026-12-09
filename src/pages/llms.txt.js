// /llms.txt: a plain summary for AI search and answer engines.
import { SITE, TOOL_PAGES } from '../data/site.js';

export function GET() {
  const lines = [
    `# ${SITE.name}`,
    '',
    `> ${SITE.name} (${SITE.origin}) is a free, open-source SVG optimizer and live editor that runs entirely in the browser. It optimizes SVG files with SVGO (keeping the viewBox), previews them safely as images, compares before and after, and exports to optimized SVG, PNG at any size, a React JSX component or a CSS data URL. Nothing is uploaded.`,
    '',
    'Key facts:',
    `- Price: free, no sign-up. Licence: MIT. Source: ${SITE.repo}`,
    '- Privacy: all processing happens on the device; the current SVG is kept in local storage; the page may only connect to its own origin and makes no network requests.',
    '- Safety: the preview is an <img>, so scripts in an SVG never run; exports are cleaned with DOMPurify (scripts, event handlers and javascript: links removed) unless the user turns that off.',
    `- Made by ${SITE.author} (${SITE.authorUrl}).`,
    '',
    '## Pages',
    '',
    ...TOOL_PAGES.map((p) => `- [${p.h1}](${SITE.origin}/${p.slug ? p.slug + '/' : ''}): ${p.description}`),
    '',
    '## Related',
    '',
    '- [Image Tools](https://img.vivekbhange.tech/): compress, resize and convert images in the browser, by the same author.',
    `- [More free tools](${SITE.hub})`,
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
