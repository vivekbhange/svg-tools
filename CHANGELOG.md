# Changelog

## 0.1.0 (2026-12-09)

First release at https://svg.vivekbhange.tech.

- Paste, open or drop an SVG and see it straight away, with line numbers and XML colours in the code.
- Optimisation with SVGO 4 as you edit: multipass, precision 0 to 5, remove width and height, remove comments and metadata, prefix IDs and pretty print. The viewBox is always kept.
- Size before and after, and a side-by-side before and after compare.
- Preview on a checkerboard, white or dark background, with fit, 100% and zoom in and out, and full screen.
- Safe by design: the preview is an image, so scripts never run; exports are cleaned with DOMPurify (scripts, event handlers, javascript: links and outside references removed).
- Exports: optimised .svg, copy SVG, PNG at 1x, 2x, 4x or any width with a transparent background, React JSX component, and CSS data URL (URL-encoded or base64).
- Drafts and settings kept in the browser's local storage; no network requests.
- Pages: SVG optimizer, SVG to PNG, SVG to JSX, SVG to CSS, SVG viewer, and privacy.
