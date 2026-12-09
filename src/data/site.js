// Site facts and the text for each page. The tool is the same on every page;
// `focus` decides which action is shown first and what the intro talks about.

export const SITE = {
  name: 'SVG Tools',
  origin: 'https://svg.vivekbhange.tech',
  repo: 'https://github.com/vivekbhange/svg-tools',
  author: 'Vivek Bhange',
  authorUrl: 'https://vivekbhange.tech',
  hub: 'https://vivekbhange.tech/tools/',
  updated: '2026-12-09',
};

const PRIVATE = {
  q: 'Is my SVG uploaded anywhere?',
  a: 'No. Everything happens in your browser: optimising, previewing and every export. The page is not allowed to connect to any other site, and it sends nothing back to this one. Your current SVG is kept in this browser only, so it is still there if you close the tab.',
};
const SAFE = {
  q: 'Is it safe to open an SVG from someone else?',
  a: 'Yes. SVG files can hold scripts and links to other sites, so the preview shows the file as an image, and browsers never run scripts inside images. With "Remove scripts" on (the default), scripts, event handlers such as onclick, javascript: links and references to outside files are also stripped from everything you export.',
};
const FREE = { q: 'Is it free?', a: 'Yes. No sign-up, no ads and no limits. It is open source under the MIT licence.' };
const OPTIMIZE = {
  q: 'What does optimising change, and will my SVG look different?',
  a: 'It uses SVGO, the standard SVG optimiser, to remove editor leftovers, comments and metadata, shorten numbers and path data, and merge what can be merged. The viewBox is always kept, so the image scales the same way. Compare before and after side by side; if something changes, lower the precision setting from its default of 3 or switch off multipass.',
};

export const TOOL_PAGES = [
  {
    slug: '', focus: 'optimize', name: 'SVG optimizer',
    title: 'SVG Optimizer and Editor Online: Free, Private',
    description: 'Optimize SVG files with SVGO in your browser, edit the code with a live preview, compare before and after, and export to PNG, JSX or CSS. Free; nothing is uploaded.',
    h1: 'SVG optimizer and live editor',
    sub: 'Paste or drop an SVG, make it smaller, and export it as SVG, PNG, JSX or CSS.',
    lede: 'Paste, open or drop an SVG to see it straight away. It is optimised as you edit, with the size before and after, and you can compare the two side by side. Download the smaller file or copy it as code. Nothing leaves your browser.',
    steps: [
      'Paste SVG code into the editor, or open or drop an .svg file.',
      'Check the preview and the size saved. Change the settings if you need to, then select Compare to see before and after.',
      'Download the optimised .svg, or copy it as SVG, PNG, React JSX or a CSS data URL.',
    ],
    faq: [OPTIMIZE, PRIVATE, SAFE,
      { q: 'Why is the viewBox kept?', a: 'Without a viewBox an SVG cannot scale: it stays at its width and height. SVGO 4 keeps the viewBox by default, and so does this tool. If you switch on "Remove width and height", the image takes the size you give it in CSS and the viewBox handles the scaling.' },
      FREE],
  },
  {
    slug: 'svg-to-png', focus: 'png', name: 'SVG to PNG',
    title: 'SVG to PNG Converter: Any Size, Transparent',
    description: 'Convert SVG to PNG in your browser at 1x, 2x, 4x or any width, with a transparent background. Free, private and nothing is uploaded.',
    h1: 'Convert SVG to PNG',
    sub: 'Turn an SVG into a sharp PNG at any size, with a transparent background.',
    lede: 'Paste or open an SVG, pick a size and download a PNG. The SVG is drawn at the size you choose, so the PNG stays sharp even at 4x. The background stays transparent.',
    steps: [
      'Paste SVG code, or open or drop an .svg file.',
      'Under PNG, pick 1x, 2x or 4x, or type the width you need. The height follows the shape of the image.',
      'Select Download PNG.',
    ],
    faq: [
      { q: 'Will the PNG be blurry?', a: 'No. The SVG is drawn fresh at the size you choose, not stretched from a small image, so edges stay sharp. Use 2x or 4x for high-resolution screens.' },
      { q: 'Does the PNG have a transparent background?', a: 'Yes. Anything the SVG does not paint stays transparent. The checkerboard in the preview shows which parts are transparent.' },
      { q: 'Why does my PNG look different from the SVG?', a: 'SVGs that use web fonts or link to outside images can look different, because those are not loaded when the image is drawn. Convert text to outlines in your design tool first for an exact match.' },
      PRIVATE, FREE,
    ],
  },
  {
    slug: 'svg-to-jsx', focus: 'jsx', name: 'SVG to JSX',
    title: 'SVG to JSX Converter: SVG to React Component',
    description: 'Turn an SVG into a React component in your browser: camelCase attributes, className, style objects and props spread. Optimised first. Free and private.',
    h1: 'Convert SVG to JSX',
    sub: 'Turn an SVG into a ready-to-paste React component.',
    lede: 'Paste an SVG and get a React component back. Attributes are renamed for React (stroke-width becomes strokeWidth, class becomes className), style strings become objects, and any props you pass go onto the root svg. The SVG is optimised first, so the component is small.',
    steps: [
      'Paste SVG code, or open or drop an .svg file. The file name becomes the component name.',
      'Open the JSX tab above the code to check the component.',
      'Select Copy JSX, or Download .jsx, and paste it into your project.',
    ],
    faq: [
      { q: 'What does the converter change?', a: 'It renames attributes for React (stroke-width to strokeWidth, xlink:href to xlinkHref, class to className), turns style="..." into a style object, drops event handlers such as onclick, and adds {...props} to the root svg so you can pass className, width, height or aria-label.' },
      { q: 'How do I change the colour of the icon?', a: 'Set fill or stroke to currentColor in the SVG (in the editor, before copying). The icon then takes the text colour of whatever it sits in, so you can colour it with CSS.' },
      { q: 'Does it work with TypeScript?', a: 'Yes. Save it as a .tsx file; the props are typed as any. For a strict type, change (props) to (props: React.SVGProps<SVGSVGElement>).' },
      PRIVATE, FREE,
    ],
  },
  {
    slug: 'svg-to-css', focus: 'css', name: 'SVG to CSS',
    title: 'SVG to CSS Data URL: URL-encoded or Base64',
    description: 'Turn an SVG into a CSS background-image data URL, URL-encoded (smaller) or base64. Optimised first. Free, in your browser, nothing uploaded.',
    h1: 'Convert SVG to a CSS data URL',
    sub: 'Put an SVG straight into CSS as url("data:image/svg+xml,...").',
    lede: 'Paste an SVG and copy it as a CSS url() you can use for background-image, mask-image, list-style-image or content. It is optimised and URL-encoded, which is usually smaller than base64; switch on base64 if your tooling needs it.',
    steps: [
      'Paste SVG code, or open or drop an .svg file.',
      'Open the CSS tab to see the result. Tick Base64 under CSS if you need it.',
      'Select Copy CSS and use it, for example background-image: url("data:image/svg+xml,...").',
    ],
    faq: [
      { q: 'URL-encoded or base64: which should I use?', a: 'URL-encoded is usually smaller, because SVG is text and base64 makes any file about a third larger. It also stays readable. Use base64 only if a tool you depend on does not accept URL-encoded SVG.' },
      { q: 'Why are the double quotes changed to single quotes?', a: 'So the SVG can sit inside url("...") without escaping. Only the characters that must be encoded, such as #, %, < and >, are percent-encoded. If the SVG already uses single quotes, the double quotes are encoded instead.' },
      { q: 'Can I change the colour of an SVG used as a background?', a: 'Not with CSS colour on its own: a background image cannot see the page\'s styles. Either edit the fill in the SVG before copying, or use it as mask-image with a background-color.' },
      PRIVATE, FREE,
    ],
  },
  {
    slug: 'svg-viewer', focus: 'view', name: 'SVG viewer',
    title: 'SVG Viewer Online: Open and Inspect SVG Files',
    description: 'Open and view SVG files safely in your browser with zoom, checkerboard, white or dark backgrounds and full screen. See and edit the code. Free and private.',
    h1: 'SVG viewer',
    how: 'How to view an SVG file',
    sub: 'Open an SVG to see it safely, with its code beside it.',
    lede: 'Open or drop an SVG file to view it on a checkerboard, white or dark background, zoom in, or go full screen. The code is beside it with line numbers, and you can edit it and see the change at once. The file is shown as an image, so scripts inside it never run.',
    steps: [
      'Select Open, or drop an .svg file onto the page. You can also paste SVG code.',
      'Switch the background to check transparent areas, and zoom to fit, 100% or closer.',
      'Edit the code if you like, then download it, optimise it or export it as PNG.',
    ],
    faq: [
      SAFE,
      { q: 'Why does my SVG show at the wrong size?', a: 'At 100% the image is drawn at the width and height set in the file. If the file has only a viewBox, the viewBox size is used. Use Fit to see the whole image whatever its size.' },
      PRIVATE, FREE,
    ],
  },
];
