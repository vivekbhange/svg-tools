# SVG Tools

**A free SVG optimizer and live editor that runs entirely in your browser.**
Paste, open or drop an SVG, make it smaller with SVGO, compare before and after, and export it as SVG, PNG, a React component or a CSS data URL. Your files never leave your device.

**Live:** https://svg.vivekbhange.tech

## What it does

- **Live preview** of the SVG as you edit, on a checkerboard, white or dark background, with fit, 100%, zoom in and out, and full screen.
- **Optimize with SVGO 4** as you edit, using `preset-default` (the viewBox is always kept), with settings for multipass, precision (0 to 5), remove width and height, remove comments, remove metadata, prefix IDs and pretty print.
- **Before and after:** sizes in bytes, the percentage saved, and the two images side by side.
- **Code editor** with line numbers, a current-line bar and XML colours. It stays a plain textarea, so undo, paste and screen readers work as usual.
- **Exports:** download the optimized `.svg`; copy the SVG; PNG at 1x, 2x, 4x or any width, transparent background; React JSX component (attributes camelCased, `class` to `className`, style strings to objects, `export default function` with props spread on the root); CSS `url("data:image/svg+xml,…")`, URL-encoded by default or base64.
- **Drafts and settings** are kept in this browser's local storage. The tool makes no network requests.

Pages: [optimizer](https://svg.vivekbhange.tech/), [SVG to PNG](https://svg.vivekbhange.tech/svg-to-png/), [SVG to JSX](https://svg.vivekbhange.tech/svg-to-jsx/), [SVG to CSS](https://svg.vivekbhange.tech/svg-to-css/) and [SVG viewer](https://svg.vivekbhange.tech/svg-viewer/).

## Security

SVG files can contain scripts, event handlers and links to other sites, and people open files they got from someone else, so:

- The preview is an **`<img>` made from a Blob URL**. Browsers never run scripts or load outside files inside an image. The user's SVG is never put into the page itself.
- With **Remove scripts** on (the default), the SVG is cleaned with **DOMPurify** (SVG profile) before it is optimized: `<script>`, `<foreignObject>`, `on*` handlers, `javascript:` links and `<use>` elements that point outside the file are removed from every export.
- The SVG is checked with `DOMParser` in an inert XML document first, so broken files show a clear error.
- `public/_headers` sends a **Content-Security-Policy** that allows scripts only from this site, images only from this site plus `blob:` and `data:`, and connections only to this site.

## Run it locally

Requires Node 22.23.4 or newer (see `.nvmrc`).

```sh
npm install
npm run dev      # http://localhost:4390
npm test         # optimizer, JSX, data URL, sanitiser, highlighter
npm run build    # static site in dist/
```

## How it works

| File | Job |
|---|---|
| `src/lib/optimize.js` | SVGO (`svgo/browser`) with the settings turned into a config. Loaded after the editor, as it is the largest part of the page. |
| `src/lib/sanitize.js` | DOMPurify SVG profile, plus a hook that keeps `<use>` only when it points inside the file. |
| `src/lib/jsx.js`, `src/lib/xml.js` | A small XML reader and the SVG to React component converter. |
| `src/lib/convert.js` | CSS data URLs (URL-encoded and base64), the SVG's own size, and a resized copy for PNG export. |
| `src/lib/highlight.js` | XML colours for the layer under the code textarea. |
| `src/scripts/editor.js` | The tool: pipeline, preview, zoom, compare, tabs, drafts, file open and drop, and exports. |
| `src/scripts/layout.js` | Full-screen layout, draggable split and preview full screen (shared with HTML Playground). |
| `src/data/site.js` | Text for each page. |

## Deploy

Static site, deployed as a Cloudflare Worker with static assets only (no worker script, no storage): `wrangler.jsonc` serves `dist/` and applies `public/_headers`. Build command `npm run build`, environment variable `NODE_VERSION=22.23.4`.

## Author

Built by [Vivek Bhange](https://vivekbhange.tech), Full-Stack AI Engineer.
See this project on my portfolio: https://vivekbhange.tech/projects/svg-tools/
More open-source skill packs: https://vivekbhange.tech/projects/

## License

MIT. Built on SVGO (MIT) and DOMPurify (Apache-2.0 or MPL-2.0). Tests use jsdom (MIT).
