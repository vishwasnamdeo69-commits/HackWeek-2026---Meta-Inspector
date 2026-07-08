// ==========================================================================
// MetaLens — exporter.js
// Turns the rendered section data into a flat export object, and provides
// "download as JSON" and "copy all metadata" actions.
// ==========================================================================

import { downloadJSON, copyToClipboard, safeBaseName } from './utils.js';

/**
 * Flatten section/row data into a plain nested object suitable for JSON export.
 * @param {Array} sections
 * @returns {Object}
 */
export function buildExportObject(sections) {
  const output = {};
  sections.forEach((section) => {
    const bucket = {};
    section.rows.forEach((row) => {
      if (!row.empty) {
        bucket[row.key || row.label] = row.value;
      }
    });
    output[section.id] = bucket;
  });
  output.generatedBy = 'MetaLens';
  output.generatedAt = new Date().toISOString();
  return output;
}

/** Trigger a JSON file download named after the source file. */
export function exportAsJson(sections, originalFilename) {
  const data = buildExportObject(sections);
  const base = safeBaseName(originalFilename || 'file');
  downloadJSON(data, `${base}-metadata.json`);
}

/** Copy every metadata value as a readable "Label: value" block. */
export async function copyAllMetadata(sections) {
  const lines = [];
  sections.forEach((section) => {
    const filled = section.rows.filter((r) => !r.empty);
    if (filled.length === 0) return;
    lines.push(`# ${section.title || section.id}`);
    filled.forEach((row) => lines.push(`${row.label}: ${row.value}`));
    lines.push('');
  });
  return copyToClipboard(lines.join('\n').trim());
}
