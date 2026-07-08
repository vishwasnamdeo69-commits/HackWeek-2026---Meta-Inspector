// ==========================================================================
// MetaLens — renderer.js
// Pure-ish DOM rendering layer. Takes the section/row data produced by
// metadata.js + exif.js and turns it into the metadata dashboard markup,
// wiring up copy buttons, collapse toggles, search filtering and the
// cards/JSON view switch.
// ==========================================================================

import { escapeHtml } from './utils.js';
import { copyToClipboard } from './utils.js';
import { SECTION_META } from './constants.js';

const ICONS = {
  file: '<path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5"/>',
  'file-text': '<path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M9 17h6"/><path d="M9 9h1"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-4 4-2-2-6 6"/>',
  camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
  pin: '<path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.4"/>',
  cpu: '<rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.8 4.8l2 2M17.2 4.8l-2 2M4.8 19.2l2-2M17.2 19.2l-2-2"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  check: '<path d="M5 13l4 4L19 7"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
};

function icon(name, extraClass = '') {
  return `<svg class="${extraClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

let rowIdCounter = 0;

/**
 * Render the full set of metadata sections into the dashboard container.
 * @param {HTMLElement} container
 * @param {Array} sections - [{id, rows: [{label, value, raw, empty}]}]
 */
export function renderDashboard(container, sections) {
  container.innerHTML = '';
  rowIdCounter = 0;

  sections.forEach((section, index) => {
    const meta = SECTION_META[section.id];
    if (!meta) return;

    const sectionEl = document.createElement('div');
    sectionEl.className = 'card meta-section reveal';
    sectionEl.style.animationDelay = `${index * 70}ms`;
    sectionEl.dataset.sectionId = section.id;

    const filledCount = section.rows.filter((r) => !r.empty).length;

    sectionEl.innerHTML = `
      <div class="meta-section__head" role="button" tabindex="0" aria-expanded="true">
        <div class="meta-section__title">
          <span class="meta-section__icon meta-section__icon--${meta.variant}">${icon(meta.icon)}</span>
          <span>${escapeHtml(meta.title)}</span>
        </div>
        <div class="row" style="gap: 12px;">
          <span class="meta-section__count">${filledCount}/${section.rows.length}</span>
          ${icon('chevron', 'meta-section__chevron')}
        </div>
      </div>
      <div class="meta-section__body">
        <div class="meta-section__body-inner">
          <div class="meta-section__rows"></div>
          ${section.id === 'location' && section.map ? renderMapPreview(section.map) : ''}
        </div>
      </div>
    `;

    const rowsContainer = sectionEl.querySelector('.meta-section__rows');
    if (section.rows.length === 0) {
      rowsContainer.innerHTML = `<div class="meta-empty-state">No data available for this section.</div>`;
    } else {
      section.rows.forEach((row) => rowsContainer.appendChild(renderRow(row)));
    }

    // Collapse toggle
    const head = sectionEl.querySelector('.meta-section__head');
    head.addEventListener('click', () => toggleSection(sectionEl, head));
    head.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleSection(sectionEl, head);
      }
    });

    container.appendChild(sectionEl);
  });
}

function toggleSection(sectionEl, head) {
  const collapsed = sectionEl.classList.toggle('is-collapsed');
  head.setAttribute('aria-expanded', String(!collapsed));
}

function renderRow(row) {
  const rowEl = document.createElement('div');
  rowEl.className = 'meta-row';
  rowEl.dataset.label = row.label.toLowerCase();
  rowEl.dataset.value = String(row.value || '').toLowerCase();

  const rowId = `meta-row-${rowIdCounter++}`;
  const valueMarkup = row.empty
    ? `<span class="meta-row__value meta-row__value--empty">Not available</span>`
    : `<span class="meta-row__value" id="${rowId}" title="${escapeHtml(String(row.value))}">${escapeHtml(String(row.value))}</span>`;

  rowEl.innerHTML = `
    <span class="meta-row__label">${escapeHtml(row.label)}</span>
    <span class="meta-row__value-wrap">
      ${valueMarkup}
      ${row.empty ? '' : `<button class="copy-btn" aria-label="Copy ${escapeHtml(row.label)}" data-copy-target="${rowId}">
        ${icon('copy')}
        <span class="copy-tooltip" role="status">Copied!</span>
      </button>`}
    </span>
  `;

  if (!row.empty) {
    const btn = rowEl.querySelector('.copy-btn');
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const ok = await copyToClipboard(String(row.value));
      if (ok) flashCopied(btn);
    });
  }

  return rowEl;
}

function flashCopied(btn) {
  btn.classList.add('is-copied');
  btn.innerHTML = `${icon('check')}<span class="copy-tooltip" role="status">Copied!</span>`;
  window.setTimeout(() => {
    btn.classList.remove('is-copied');
    btn.innerHTML = `${icon('copy')}<span class="copy-tooltip" role="status">Copied!</span>`;
  }, 1400);
}

function renderMapPreview(map) {
  const { lat, lng } = map;
  const mapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
  return `
    <div class="map-preview">
      <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="grid-${rowIdCounter}" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>
          </pattern>
        </defs>
        <rect width="400" height="200" fill="#12131a" />
        <rect width="400" height="200" fill="url(#grid-${rowIdCounter})" />
        <circle cx="200" cy="100" r="60" fill="rgba(52,211,153,0.08)" />
        <circle cx="200" cy="100" r="30" fill="rgba(52,211,153,0.14)" />
      </svg>
      <div class="map-preview__pin">${icon('pin').replace('viewBox="0 0 24 24"', 'viewBox="0 0 24 24" width="28" height="28"')}</div>
      <a class="map-preview__link" href="${mapsUrl}" target="_blank" rel="noopener noreferrer">Open in Maps ↗</a>
    </div>
  `;
}

/** Filter rendered rows/sections by a search term, hiding non-matches. */
export function applySearchFilter(container, term) {
  const normalized = term.trim().toLowerCase();
  const sections = container.querySelectorAll('.meta-section');

  sections.forEach((sectionEl) => {
    const rows = sectionEl.querySelectorAll('.meta-row');
    let visibleCount = 0;

    rows.forEach((rowEl) => {
      const matches = !normalized ||
        rowEl.dataset.label.includes(normalized) ||
        rowEl.dataset.value.includes(normalized);
      rowEl.style.display = matches ? '' : 'none';
      if (matches) visibleCount++;
    });

    sectionEl.style.display = normalized && visibleCount === 0 ? 'none' : '';
  });
}

/** Render the flat JSON view of all metadata. */
export function renderJsonView(container, data) {
  const json = JSON.stringify(data, null, 2);
  const highlighted = json
    .replace(/"([^"]+)":/g, '<span class="jk">"$1"</span>:')
    .replace(/: "([^"]*)"/g, ': <span class="jv">"$1"</span>')
    .replace(/: (-?\d+\.?\d*)/g, ': <span class="jn">$1</span>');
  container.innerHTML = `<pre class="json-view card">${highlighted}</pre>`;
}

export { icon };
