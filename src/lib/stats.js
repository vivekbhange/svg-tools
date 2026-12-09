// Settings defaults and size helpers. Kept apart from optimize.js so the page can show sizes before
// SVGO (the biggest part of the page) has finished loading.

export const DEFAULTS = {
  optimize: true,
  multipass: true,
  precision: 3,
  removeDimensions: false,
  removeComments: true,
  removeMetadata: true,
  prefixIds: false,
  pretty: false,
  sanitize: true,
};

/** Size in bytes as UTF-8, which is what a saved file weighs. */
export const bytes = (s) => new TextEncoder().encode(s).length;

export function formatBytes(n) {
  if (n < 1000) return `${n} B`;
  if (n < 1000 * 1000) return `${(n / 1000).toFixed(n < 10000 ? 2 : 1)} kB`;
  return `${(n / 1000 / 1000).toFixed(2)} MB`;
}

/** Percentage saved, rounded to one decimal; negative if the result grew. */
export function saved(before, after) {
  if (!before) return 0;
  return Math.round(((before - after) / before) * 1000) / 10;
}
