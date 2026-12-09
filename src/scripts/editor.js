// The SVG tool. Everything happens in this tab: the SVG is checked, cleaned (DOMPurify), optimised (SVGO)
// and converted here, and nothing is sent anywhere. The preview is an <img> made from a Blob URL, so scripts
// inside an SVG never run, and the user's SVG is never put into the page itself.
import DOMPurify from 'dompurify';
import { DEFAULTS, bytes, formatBytes, saved } from '../lib/stats.js';
import { sanitizeSvg, hasActiveContent } from '../lib/sanitize.js';
import { svgToJsx, componentName } from '../lib/jsx.js';
import { svgToCssUrl, svgSize, withSize, baseName } from '../lib/convert.js';
import { highlight, plain } from '../lib/highlight.js';
import { fitToScreen, splitter, previewFullscreen } from './layout.js';
import SAMPLE from '../data/sample.svg?raw';

const root = document.querySelector('[data-editor]');
if (root) init(root);

function init(root) {
  const $ = (s) => root.querySelector(s);
  const $$ = (s) => root.querySelectorAll(s);
  const focus = root.dataset.focus;
  const src = $('#src');
  const out = $('#out');
  const panes = $('.panes');
  const stage = $('[data-stage]');
  const banner = $('[data-banner]');
  const msg = $('[data-msg]');
  const announcer = $('[data-announce]');
  const K = { draft: 'svg-tools:draft', name: 'svg-tools:name', opts: 'svg-tools:opts', view: 'svg-tools:view', settings: 'svg-tools:settings' };

  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } },
    del: (k) => { try { localStorage.removeItem(k); } catch {} },
  };
  const readJson = (k) => { try { return JSON.parse(store.get(k) || '{}') || {}; } catch { return {}; } };
  const announce = (text) => { announcer.textContent = ''; setTimeout(() => { announcer.textContent = text; }, 100); };
  const flash = (btn, text) => {
    if (!btn) return announce(text);
    clearTimeout(btn._t);
    btn._old ??= btn.textContent;
    btn.textContent = text;
    btn._t = setTimeout(() => { btn.textContent = btn._old; }, 1600);
    announce(text);
  };

  // ---- state ----
  const opts = { ...DEFAULTS, ...readJson(K.opts) };
  const view = { show: focus === 'view' ? 'before' : 'after', bg: 'checks', zoom: 'fit', ...pick(readJson(K.view), ['bg']) };
  let fileName = store.get(K.name) || '';
  let output = ''; // the SVG every export uses: cleaned and optimised as the settings say
  let error = '';

  function pick(o, keys) { return Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]])); }

  // ---- code layers: line numbers, colours and the current line, drawn under each textarea ----
  function codeLayer(ta, colour) {
    const box = ta.closest('.code');
    const hl = box.querySelector('[data-hl]');
    let cur = -1;
    const draw = () => {
      const v = ta.value;
      hl.innerHTML = colour() && v.length <= 300_000 ? highlight(v) : plain(v);
      cur = -1;
      mark();
      hl.style.transform = `translateY(${-ta.scrollTop}px)`;
    };
    const mark = () => {
      if (document.activeElement !== ta) { hl.children[cur]?.classList.remove('cur'); cur = -1; return; }
      const n = ta.value.slice(0, ta.selectionStart).split('\n').length - 1;
      if (n === cur) return;
      hl.children[cur]?.classList.remove('cur');
      hl.children[n]?.classList.add('cur');
      cur = n;
    };
    // The layer must be exactly as wide as the textarea's text area, which a scrollbar narrows.
    const fit = () => box.style.setProperty('--sbw', `${ta.offsetWidth - ta.clientWidth}px`);
    new ResizeObserver(() => { fit(); }).observe(ta);
    ta.addEventListener('scroll', () => { hl.style.transform = `translateY(${-ta.scrollTop}px)`; fit(); }, { passive: true });
    document.addEventListener('selectionchange', () => { if (document.activeElement === ta) mark(); });
    ta.addEventListener('focus', mark);
    ta.addEventListener('blur', mark);
    return { draw };
  }
  let outKind = 'src';
  const srcLayer = codeLayer(src, () => true);
  const outLayer = codeLayer(out, () => outKind !== 'css');

  // ---- settings ----
  const settings = $('#settings');
  const setToggle = $('[data-settings-toggle]');
  const showSettings = (on) => {
    settings.hidden = !on;
    setToggle.setAttribute('aria-expanded', String(on));
  };
  {
    const saved = store.get(K.settings);
    showSettings(saved ? saved === 'open' : !matchMedia('(max-width: 760px)').matches);
  }
  setToggle.addEventListener('click', () => {
    showSettings(settings.hidden);
    store.set(K.settings, settings.hidden ? 'closed' : 'open');
  });

  const optInputs = $$('[data-opt]');
  const showOpts = () => {
    for (const el of optInputs) {
      const k = el.dataset.opt;
      if (el.type === 'checkbox') el.checked = !!opts[k];
      else el.value = String(opts[k]);
    }
    // The finer settings only matter while optimising is on.
    for (const el of optInputs) if (!['optimize', 'sanitize'].includes(el.dataset.opt)) el.disabled = !opts.optimize;
  };
  showOpts();
  for (const el of optInputs) {
    el.addEventListener('change', () => {
      opts[el.dataset.opt] = el.type === 'checkbox' ? el.checked : Number(el.value);
      store.set(K.opts, JSON.stringify(opts));
      showOpts();
      compute();
    });
  }

  const pngRadios = $$('input[name=png-scale]');
  const pngWidth = $('[data-png-width]');
  const pngSize = $('[data-png-size]');
  const jsxName = $('[data-jsx-name]');
  const base64Box = $('[data-css-base64]');
  const pngTarget = () => {
    const { width, height } = svgSize(output || src.value);
    const choice = [...pngRadios].find((r) => r.checked)?.value || '1';
    let w = choice === 'custom' ? Math.round(Number(pngWidth.value)) : Math.round(width * Number(choice));
    if (!Number.isFinite(w) || w < 1) w = Math.round(width);
    w = Math.min(8192, w);
    const h = Math.max(1, Math.round((w * height) / width));
    return { w, h: Math.min(8192, h) };
  };
  const showPngSize = () => {
    const custom = [...pngRadios].find((r) => r.checked)?.value === 'custom';
    pngWidth.disabled = !custom;
    if (!custom) pngWidth.value = String(pngTarget().w);
    const { w, h } = pngTarget();
    pngSize.value = `${w} × ${h} px`;
  };
  pngRadios.forEach((r) => r.addEventListener('change', () => { showPngSize(); if (r.value === 'custom' && r.checked) pngWidth.focus(); }));
  pngWidth.addEventListener('input', showPngSize);
  jsxName.addEventListener('input', () => { if (outKind === 'jsx') showOut(); });
  base64Box.addEventListener('change', () => { if (outKind === 'css') showOut(); });

  $('[data-act=reset]').addEventListener('click', (e) => {
    Object.assign(opts, DEFAULTS);
    store.del(K.opts);
    showOpts();
    pngRadios[0].checked = true;
    base64Box.checked = false;
    jsxName.value = '';
    showPngSize();
    compute();
    flash(e.currentTarget, 'Settings reset');
  });

  // ---- the pipeline: check, clean, optimise ----
  const parser = new DOMParser();
  /** An XML parse in an inert document (nothing in it runs). Returns the browser's error text, or ''. */
  function xmlError(text) {
    const doc = parser.parseFromString(text, 'image/svg+xml');
    const err = doc.querySelector('parsererror');
    if (err) return (err.textContent || '').replace(/\s+/g, ' ').replace(/^This page contains the following errors:\s*/i, '').replace(/Below is a rendering.*$/i, '').trim() || 'The SVG is not valid XML.';
    if (doc.documentElement?.localName !== 'svg') return 'There is no <svg> element at the top of this code.';
    return '';
  }
  const idPrefix = () => {
    const b = baseName(fileName).toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
    return /^[a-z]/.test(b) && b !== 'image' ? b : 'svg';
  };

  // SVGO is most of the page's weight, so it loads after the editor is ready; until then the result is unoptimised.
  let svgo = null;
  import('../lib/optimize.js').then((m) => { svgo = m; compute(); }).catch(() => {
    showMsg('The optimizer could not be loaded. Reload the page to try again.', true);
  });

  function compute() {
    const text = src.value;
    error = '';
    output = '';
    if (text.trim()) {
      error = xmlErrorCached(text);
      if (!error) {
        try {
          let svg = text;
          if (opts.sanitize) {
            svg = sanitizeSvg(svg, DOMPurify, window);
            if (svg === null) throw new Error('No <svg> element found.');
          }
          output = opts.optimize && svgo ? svgo.optimizeSvg(svg, { ...opts, prefix: idPrefix() }) : svg;
        } catch (e) {
          error = String(e?.message || e).split('\n')[0];
        }
      }
    }
    showResult(text);
  }

  // ---- preview ----
  const imgs = { before: $('[data-img=before]'), after: $('[data-img=after]') };
  const caps = { before: $('[data-cap=before]'), after: $('[data-cap=after]') };
  const urls = { before: '', after: '' };
  const sizes = { before: null, after: null };
  function setImage(which, svg) {
    if (urls[which]) URL.revokeObjectURL(urls[which]);
    urls[which] = '';
    sizes[which] = null;
    if (!svg) { imgs[which].removeAttribute('src'); return; }
    sizes[which] = svgSize(svg);
    urls[which] = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    imgs[which].src = urls[which];
  }
  for (const which of ['before', 'after']) {
    imgs[which].addEventListener('error', () => {
      if (!imgs[which].getAttribute('src')) return;
      if (!error) showMsg('The browser could not draw this SVG. Check the code for mistakes.');
    });
  }

  let lastBefore = null;
  function showResult(text) {
    if (text !== lastBefore) { setImage('before', text.trim() && !xmlErrorCached(text) ? text : ''); lastBefore = text; }
    setImage('after', output);
    const b = bytes(text);
    const a = bytes(output);
    const sizesEl = $('[data-sizes]');
    const dims = $('[data-dims]');
    if (!text.trim()) {
      sizesEl.textContent = 'Paste, open or drop an SVG to start.';
      dims.textContent = '';
      showMsg('Paste SVG code on the left, or open or drop an .svg file.');
    } else if (error) {
      sizesEl.textContent = `Original ${formatBytes(b)}`;
      dims.textContent = '';
      showMsg(`This SVG has an error: ${error}`, true);
    } else {
      const pct = saved(b, a);
      sizesEl.textContent = opts.optimize && !svgo ? `${formatBytes(b)} (loading the optimizer…)` : opts.optimize
        ? `Original ${formatBytes(b)} → optimized ${formatBytes(a)} (${pct >= 0 ? `${pct}% smaller` : `${-pct}% bigger`})`
        : `${formatBytes(b)} (optimizing is off)`;
      const s = svgSize(output);
      dims.textContent = `${round(s.width)} × ${round(s.height)}`;
      showMsg('');
    }
    caps.before.textContent = `Original · ${formatBytes(b)}`;
    caps.after.textContent = `${opts.optimize ? 'Optimized' : 'Result'} · ${formatBytes(a)}`;
    $('[data-show=after]').textContent = opts.optimize ? 'Optimized' : 'Result';
    showBanner(text);
    showPngSize();
    layoutPreview();
    if (outKind !== 'src') showOut();
  }
  let xmlCache = ['', ''];
  function xmlErrorCached(text) {
    if (xmlCache[0] !== text) xmlCache = [text, xmlError(text)];
    return xmlCache[1];
  }
  const round = (n) => Math.round(n * 100) / 100;

  function showMsg(text, isError = false) {
    msg.hidden = !text;
    msg.textContent = text;
    msg.classList.toggle('err', isError);
    stage.classList.toggle('empty', !!text);
  }

  function showBanner(text) {
    if (!hasActiveContent(text)) { banner.hidden = true; return; }
    banner.hidden = false;
    banner.classList.toggle('warn', !opts.sanitize);
    banner.textContent = opts.sanitize
      ? 'This SVG contains scripts, event handlers or javascript: links. They never run in the preview, and Remove scripts strips them from everything you export.'
      : 'This SVG contains scripts, event handlers or javascript: links. They never run in the preview, but your exports will include them. Switch on Remove scripts in Settings to strip them.';
  }

  // Zoom: fit to the stage, or a fixed scale of the SVG's own size.
  const zoomSteps = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 12, 16];
  let scale = 1;
  function layoutPreview() {
    const shown = view.show === 'compare' ? ['before', 'after'] : [view.show];
    stage.dataset.show = view.show;
    const ref = sizes.after || sizes.before;
    if (!ref) { $('[data-zoom-val]').textContent = ''; return; }
    if (view.zoom === 'fit') {
      const cs = getComputedStyle($('[data-canvas]'));
      const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      const gap = shown.length > 1 ? parseFloat(cs.columnGap) || 0 : 0;
      const w = (stage.clientWidth - padX - gap) / shown.length;
      const h = stage.clientHeight - padY - 30; // room for the caption
      scale = Math.max(0.01, Math.min(w / ref.width, h / ref.height));
    } else scale = view.zoom;
    for (const which of ['before', 'after']) {
      const s = sizes[which] || ref;
      imgs[which].style.width = `${Math.max(1, s.width * scale)}px`;
      imgs[which].style.height = `${Math.max(1, s.height * scale)}px`;
    }
    $('[data-zoom-val]').textContent = `${Math.round(scale * 100)}%`;
    $$('[data-zoom=fit], [data-zoom="1"]').forEach((b) => b.setAttribute('aria-pressed', String(String(view.zoom) === b.dataset.zoom)));
  }
  new ResizeObserver(() => { if (view.zoom === 'fit') layoutPreview(); }).observe(stage);

  const pressed = (attr, value) => $$(`[data-${attr}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === value)));
  const setShow = (v) => { view.show = v; pressed('show', v); layoutPreview(); };
  const setBg = (v) => { view.bg = v; stage.dataset.bg = v; pressed('bg', v); store.set(K.view, JSON.stringify({ bg: v })); };
  $$('[data-show]').forEach((b) => b.addEventListener('click', () => setShow(b.dataset.show)));
  $$('[data-bg]').forEach((b) => b.addEventListener('click', () => setBg(b.dataset.bg)));
  $$('[data-zoom]').forEach((b) => b.addEventListener('click', () => {
    const z = b.dataset.zoom;
    if (z === 'fit') view.zoom = 'fit';
    else if (z === '1') view.zoom = 1;
    else {
      const now = scale;
      view.zoom = z === 'in' ? zoomSteps.find((s) => s > now + 1e-6) ?? 16 : [...zoomSteps].reverse().find((s) => s < now - 1e-6) ?? 0.1;
    }
    layoutPreview();
  }));
  // Ctrl + wheel zooms the preview.
  stage.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    root.querySelector(`[data-zoom=${e.deltaY < 0 ? 'in' : 'out'}]`).click();
  }, { passive: false });
  setShow(view.show);
  setBg(view.bg);

  // ---- code tabs: the source, and read-only views of the result ----
  const tabsEl = $$('[role=tab]');
  const useBtn = $('[data-act=use-optimized]');
  const outLabel = $('[data-out-label]');
  function selectTab(id, focusIt) {
    outKind = id;
    tabsEl.forEach((t) => {
      const on = t.dataset.tab === id;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focusIt) t.focus();
    });
    $('#code-src').hidden = id !== 'src';
    $('#code-out').hidden = id === 'src';
    $('#code-out').setAttribute('aria-labelledby', `tab-${id}`);
    useBtn.hidden = id !== 'out';
    if (id !== 'src') showOut();
  }
  function showOut() {
    let text = '';
    const labels = { out: 'Optimized SVG', jsx: 'React component (JSX)', css: 'CSS data URL' };
    outLabel.textContent = labels[outKind] || '';
    if (error) text = `This SVG has an error, so there is nothing to show yet.\n\n${error}`;
    else if (!output) text = '';
    else if (outKind === 'out') text = output;
    else if (outKind === 'jsx') text = jsx();
    else if (outKind === 'css') text = `/* Copy CSS copies the url(…) value. */\n.icon {\n  background-image: ${css()};\n}\n`;
    if (out.value !== text) { out.value = text; out.scrollTop = 0; }
    outLayer.draw();
  }
  tabsEl.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t.dataset.tab));
    t.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      selectTab(tabsEl[(i + d + tabsEl.length) % tabsEl.length].dataset.tab, true);
    });
  });

  const jsxComponent = () => jsxName.value.trim() || (fileName ? componentName(fileName) : 'SvgIcon');
  const jsx = () => svgToJsx(output, componentName(jsxComponent()) === jsxComponent() ? jsxComponent() : componentName(jsxComponent()));
  const css = () => svgToCssUrl(output, { base64: base64Box.checked });
  jsxName.placeholder = jsxComponent();

  // ---- editing, drafts ----
  let saveTimer;
  let computeTimer;
  function update() {
    srcLayer.draw(); // at once: the textarea's own text is transparent, so this layer is what people see
    clearTimeout(computeTimer);
    // Bigger files wait a little longer before optimising again, so typing stays smooth.
    computeTimer = setTimeout(compute, Math.min(800, 120 + src.value.length / 400));
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const ok = src.value.length < 2_000_000 && store.set(K.draft, src.value);
      $('[data-saved]').textContent = ok ? 'Saved on this device' : '';
    }, 400);
  }
  src.addEventListener('input', update);

  function load(text, name) {
    fileName = name || '';
    store.set(K.name, fileName);
    jsxName.placeholder = jsxComponent();
    src.value = text;
    src.scrollTop = 0;
    srcLayer.draw();
    compute();
    store.set(K.draft, text);
  }
  const draft = store.get(K.draft);
  src.value = draft ?? SAMPLE;
  if (draft === null) fileName = 'badge.svg';
  jsxName.placeholder = jsxComponent();
  srcLayer.draw();
  compute();

  /** Replace the textarea's text in a way the browser's Undo can take back. */
  function replaceText(text) {
    src.focus();
    src.select();
    let ok = false;
    try { ok = document.execCommand('insertText', false, text); } catch {}
    if (!ok || src.value !== text) src.value = text;
    src.setSelectionRange(0, 0);
    src.scrollTop = 0;
    update();
  }

  // ---- files: open, drop ----
  async function openFile(file) {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { flash(null, 'That file is larger than 20 MB.'); showMsg('That file is larger than 20 MB, which is too big to edit here.', true); return; }
    const text = await file.text();
    if (!/<svg[\s>]/i.test(text)) { showMsg(`${file.name} does not look like an SVG file.`, true); announce(`${file.name} does not look like an SVG file.`); return; }
    load(text, file.name);
    announce(`Opened ${file.name}`);
  }
  $('#open-file').addEventListener('change', (e) => { openFile(e.target.files[0]); e.target.value = ''; });
  const dz = $('[data-dropzone]');
  let depth = 0;
  root.addEventListener('dragenter', (e) => { if (e.dataTransfer?.types.includes('Files')) { depth++; dz.hidden = false; } });
  root.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) dz.hidden = true; });
  root.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
  root.addEventListener('drop', (e) => {
    depth = 0;
    dz.hidden = true;
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    e.preventDefault();
    openFile(file);
  });

  // ---- exports ----
  const ready = (btn) => {
    if (output && !error) return true;
    flash(btn, error ? 'Fix the error first' : 'Nothing to export');
    return false;
  };
  function save(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function copy(text, btn) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Older browsers: copy through a hidden textarea.
      const t = document.createElement('textarea');
      t.value = text;
      t.setAttribute('readonly', '');
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.append(t);
      t.select();
      try { document.execCommand('copy'); } catch {}
      t.remove();
    }
    flash(btn, 'Copied');
  }
  async function toPng() {
    const { w, h } = pngTarget();
    const url = URL.createObjectURL(new Blob([withSize(output, w, h)], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      if (!blob) throw new Error('canvas');
      return { blob, w, h };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const actions = {
    sample: () => { load(SAMPLE, 'badge.svg'); announce('Example loaded'); },
    clear: () => { replaceText(''); fileName = ''; store.set(K.name, ''); jsxName.placeholder = jsxComponent(); },
    download: (btn) => { if (ready(btn)) { save(new Blob([output], { type: 'image/svg+xml' }), `${baseName(fileName || 'image')}.svg`); flash(btn, 'Downloaded'); } },
    'copy-svg': (btn) => { if (ready(btn)) copy(output, btn); },
    'copy-jsx': (btn) => { if (ready(btn)) copy(jsx(), btn); },
    'copy-css': (btn) => { if (ready(btn)) copy(css(), btn); },
    'download-jsx': (btn) => { if (ready(btn)) { save(new Blob([jsx()], { type: 'text/javascript' }), `${jsxComponent()}.jsx`); flash(btn, 'Downloaded'); } },
    png: async (btn) => {
      if (!ready(btn)) return;
      try {
        const { blob, w } = await toPng();
        save(blob, `${baseName(fileName || 'image')}${w !== Math.round(svgSize(output).width) ? `-${w}w` : ''}.png`);
        flash(btn, 'Downloaded');
      } catch {
        flash(btn, 'Could not make the PNG');
        showMsg('The PNG could not be made. Very large sizes can fail; try a smaller width.', true);
      }
    },
    'use-optimized': (btn) => {
      if (!ready(btn)) return;
      const text = output;
      selectTab('src');
      replaceText(text);
      announce('The code now holds the optimized SVG. Press Ctrl+Z to undo.');
    },
  };
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (btn && actions[btn.dataset.act]) actions[btn.dataset.act](btn);
  });

  // ---- layout ----
  const setView = (v) => {
    panes.dataset.viewMode = v;
    $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
    requestAnimationFrame(layoutPreview);
  };
  $$('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  fitToScreen();
  splitter(panes, 'svg-tools');
  previewFullscreen(root);
  document.addEventListener('fullscreenchange', () => requestAnimationFrame(layoutPreview));
  if (focus === 'png') $('[data-set=png]').classList.add('focus');
}
