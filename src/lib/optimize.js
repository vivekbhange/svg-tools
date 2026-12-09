// SVGO, configured from the options in the settings bar. Runs the same in the browser and in Node (tests),
// because svgo/browser has no Node-only imports.
import { optimize } from 'svgo/browser';
import { DEFAULTS } from './stats.js';

/** The SVGO config for a set of options. preset-default in SVGO 4 keeps the viewBox (removeViewBox is not in it). */
export function svgoConfig(opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const overrides = {};
  if (!o.removeComments) overrides.removeComments = false;
  if (!o.removeMetadata) overrides.removeMetadata = false;
  const precision = Math.min(5, Math.max(0, Math.round(Number(o.precision))));
  const plugins = [{ name: 'preset-default', params: { floatPrecision: Number.isFinite(precision) ? precision : 3, overrides } }];
  // Replaces width and height with a viewBox (adding one from width/height if it is missing), so it scales.
  if (o.removeDimensions) plugins.push('removeDimensions');
  if (o.prefixIds) plugins.push({ name: 'prefixIds', params: { prefix: o.prefix || 'svg', delim: '-' } });
  return { multipass: !!o.multipass, plugins, js2svg: o.pretty ? { pretty: true, indent: 2 } : { pretty: false } };
}

/** Optimise an SVG string. Throws an Error with SVGO's message (line and column) if the SVG cannot be read. */
export function optimizeSvg(svg, opts = {}) {
  const { data } = optimize(svg, svgoConfig(opts));
  return data;
}

export { DEFAULTS, bytes, formatBytes, saved } from './stats.js';
