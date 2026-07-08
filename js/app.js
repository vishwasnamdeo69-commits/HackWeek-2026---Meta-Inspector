// ==========================================================================
// MetaLens — app.js
// Application bootstrap. Wires uploader → metadata/exif/preview extraction
// → renderer → exporter together, and owns UI chrome (theme, recents,
// toasts, scroll reveals) that doesn't belong in any single feature module.
// ==========================================================================

import { getState, setState, resetState, subscribe } from './state.js';
import { initUploader } from './uploader.js';
import { extractBasicMetadata, extractImageDimensions } from './metadata.js';
import { extractExif } from './exif.js';
import { createImagePreviewUrl, revokeCurrentPreview, renderPdfPreview } from './preview.js';
import { renderDashboard, applySearchFilter, renderJsonView } from './renderer.js';
import { exportAsJson, copyAllMetadata } from './exporter.js';
import { debounce, escapeHtml } from './utils.js';
import {
  FILE_KIND,
  SECTION_IDS,
  SECTION_META,
  RECENTS_STORAGE_KEY,
  THEME_STORAGE_KEY,
  RECENTS_OPT_IN_KEY,
  MAX_RECENTS,
} from './constants.js';

// ---------------------------------------------------------------------------
// DOM references
// ---------------------------------------------------------------------------
const els = {
  uploadCard: document.getElementById('uploadCard'),
  fileInput: document.getElementById('fileInput'),
  uploadError: document.getElementById('uploadError'),
  uploadFilename: document.getElementById('uploadFilename'),
  heroUploadBtn: document.getElementById('heroUploadBtn'),

  workspace: document.getElementById('workspace'),
  uploadSection: document.getElementById('uploadSection'),

  previewStage: document.getElementById('previewStage'),
  previewLabel: document.getElementById('previewLabel'),
  basicInfoList: document.getElementById('basicInfoList'),

  dashboardWrap: document.getElementById('dashboardWrap'),
  dashboard: document.getElementById('dashboard'),
  jsonView: document.getElementById('jsonView'),
  searchInput: document.getElementById('searchInput'),
  viewToggleBtns: document.querySelectorAll('.view-toggle button'),

  exportSection: document.getElementById('exportSection'),
  downloadJsonBtn: document.getElementById('downloadJsonBtn'),
  copyAllBtn: document.getElementById('copyAllBtn'),
  resetBtn: document.getElementById('resetBtn'),

  themeToggle: document.getElementById('themeToggle'),
  toast: document.getElementById('toast'),
  toastMessage: document.getElementById('toastMessage'),
  recents: document.getElementById('recents'),
  yearNow: document.getElementById('yearNow'),
};

let latestSections = [];
let latestFileName = '';

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------
function initTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'light') document.documentElement.setAttribute('data-theme', 'light');

  els.themeToggle.addEventListener('click', () => {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    if (isLight) {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
      localStorage.setItem(THEME_STORAGE_KEY, 'light');
    }
  });
}

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------
let toastTimer;
function showToast(message) {
  els.toastMessage.textContent = message;
  els.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), 2400);
}

// ---------------------------------------------------------------------------
// Recents (opt-in, local only)
// ---------------------------------------------------------------------------
function loadRecents() {
  try {
    return JSON.parse(localStorage.getItem(RECENTS_STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveRecent(name, kind) {
  if (localStorage.getItem(RECENTS_OPT_IN_KEY) !== 'true') return;
  const recents = loadRecents();
  recents.unshift({ name, kind, at: Date.now() });
  localStorage.setItem(RECENTS_STORAGE_KEY, JSON.stringify(recents.slice(0, MAX_RECENTS)));
  renderRecents();
}

function renderRecents() {
  const recents = loadRecents();
  if (recents.length === 0) {
    els.recents.innerHTML = '';
    return;
  }
  els.recents.innerHTML = recents
    .map(
      (r) => `<span class="recent-chip">${r.kind === 'pdf' ? '📄' : '🖼️'} ${escapeForChip(r.name)}</span>`
    )
    .join('');
}

function escapeForChip(name) {
  return name.length > 26 ? `${name.slice(0, 23)}…` : name;
}

// ---------------------------------------------------------------------------
// Ripple effect for primary/secondary buttons
// ---------------------------------------------------------------------------
function attachRipple(button) {
  button.addEventListener('click', (e) => {
    const rect = button.getBoundingClientRect();
    const ripple = document.createElement('span');
    const size = Math.max(rect.width, rect.height);
    ripple.className = 'ripple';
    ripple.style.width = ripple.style.height = `${size}px`;
    ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
    button.appendChild(ripple);
    setTimeout(() => ripple.remove(), 650);
  });
}
document.querySelectorAll('.btn--primary, .btn--secondary').forEach(attachRipple);

// ---------------------------------------------------------------------------
// Scroll reveal
// ---------------------------------------------------------------------------
function initScrollReveal() {
  const targets = document.querySelectorAll('.observe-in');
  if (!('IntersectionObserver' in window) || targets.length === 0) return;
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in-view');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  targets.forEach((t) => io.observe(t));
}

// ---------------------------------------------------------------------------
// Basic info panel (right-hand column) — always visible once a file is loaded
// ---------------------------------------------------------------------------
function renderBasicInfo(basic) {
  const rows = [
    { label: 'File Name', value: basic.name },
    { label: 'File Size', value: basic.sizeLabel },
    { label: 'MIME Type', value: basic.type },
    { label: 'Last Modified', value: basic.lastModifiedLabel },
  ];
  els.basicInfoList.innerHTML = rows
    .map(
      (r) => `<div class="info-row"><span class="info-row__label">${r.label}</span><span class="info-row__value">${escapeHtml(r.value)}</span></div>`
    )
    .join('');
}

// ---------------------------------------------------------------------------
// Section builders
// ---------------------------------------------------------------------------
function row(label, value, key) {
  const empty = value === undefined || value === null || value === '';
  return { label, value: empty ? null : value, empty, key: key || label };
}

function buildImageSections(basic, dims, exif) {
  const sections = [];

  sections.push({
    id: SECTION_IDS.GENERAL,
    title: SECTION_META[SECTION_IDS.GENERAL].title,
    rows: [
      row('File Name', basic.name),
      row('File Size', basic.sizeLabel),
      row('MIME Type', basic.type),
      row('Last Modified', basic.lastModifiedLabel),
    ],
  });

  sections.push({
    id: SECTION_IDS.IMAGE,
    title: SECTION_META[SECTION_IDS.IMAGE].title,
    rows: [
      row('Width', `${dims.width}px`),
      row('Height', `${dims.height}px`),
      row('Resolution', dims.megapixels),
      row('Aspect Ratio', dims.aspect),
    ],
  });

  sections.push({
    id: SECTION_IDS.CAMERA,
    title: SECTION_META[SECTION_IDS.CAMERA].title,
    rows: [
      row('Camera Make', exif.cameraMake),
      row('Camera Model', exif.cameraModel),
      row('Lens', exif.lens),
      row('Capture Date', exif.captureDate),
      row('Orientation', exif.orientation),
    ],
  });

  const locationSection = {
    id: SECTION_IDS.LOCATION,
    title: SECTION_META[SECTION_IDS.LOCATION].title,
    rows: [
      row('Latitude', exif.gpsLat !== undefined ? exif.gpsLat.toFixed(6) : null),
      row('Longitude', exif.gpsLng !== undefined ? exif.gpsLng.toFixed(6) : null),
    ],
  };
  if (exif.gpsLat !== undefined && exif.gpsLng !== undefined) {
    locationSection.map = { lat: exif.gpsLat, lng: exif.gpsLng };
  }
  sections.push(locationSection);

  sections.push({
    id: SECTION_IDS.TECHNICAL,
    title: SECTION_META[SECTION_IDS.TECHNICAL].title,
    rows: [
      row('ISO', exif.iso),
      row('Exposure Time', exif.exposureTime),
      row('Aperture', exif.aperture),
      row('Focal Length', exif.focalLength),
      row('Flash', exif.flash),
      row('White Balance', exif.whiteBalance),
    ],
  });

  return sections;
}

function buildPdfSections(basic, pdfResult) {
  const info = pdfResult.info || {};
  const sections = [];

  sections.push({
    id: SECTION_IDS.GENERAL,
    title: SECTION_META[SECTION_IDS.GENERAL].title,
    rows: [
      row('File Name', basic.name),
      row('File Size', basic.sizeLabel),
      row('MIME Type', basic.type),
      row('Last Modified', basic.lastModifiedLabel),
    ],
  });

  sections.push({
    id: SECTION_IDS.PDF,
    title: SECTION_META[SECTION_IDS.PDF].title,
    rows: [
      row('Title', info.Title),
      row('Author', info.Author),
      row('Subject', info.Subject),
      row('Creator', info.Creator),
      row('Producer', info.Producer),
      row('Creation Date', formatPdfDate(info.CreationDate)),
      row('Modification Date', formatPdfDate(info.ModDate)),
      row('Page Count', pdfResult.pageCount),
    ],
  });

  return sections;
}

function formatPdfDate(pdfDate) {
  if (!pdfDate || typeof pdfDate !== 'string') return null;
  // PDF date format: D:YYYYMMDDHHmmSS
  const match = pdfDate.match(/D:(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?/);
  if (!match) return null;
  const [, y, mo, d, h = '00', mi = '00', s = '00'] = match;
  const date = new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}`);
  if (isNaN(date.getTime())) return null;
  return date.toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit',
  });
}

// ---------------------------------------------------------------------------
// Main pipeline: file accepted → extract → render
// ---------------------------------------------------------------------------
async function handleFileAccepted(file) {
  setState({ status: 'processing', file });
  els.uploadCard.classList.add('is-scanning');
  showWorkspaceSkeleton();

  const basic = extractBasicMetadata(file);
  const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(file.name);
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const kind = isImage ? FILE_KIND.IMAGE : isPdf ? FILE_KIND.PDF : FILE_KIND.UNKNOWN;

  renderBasicInfo(basic);

  try {
    if (kind === FILE_KIND.IMAGE) {
      const previewUrl = createImagePreviewUrl(file);
      renderImagePreview(previewUrl, basic.name);

      const [dims, exif] = await Promise.all([
        extractImageDimensions(file).catch(() => ({ width: 0, height: 0, aspect: null, megapixels: '0 MP' })),
        extractExif(file),
      ]);

      latestSections = buildImageSections(basic, dims, exif);
    } else if (kind === FILE_KIND.PDF) {
      const { canvas } = renderPdfPlaceholderShell(basic);
      const pdfResult = await renderPdfPreview(file, canvas);
      if (!pdfResult.rendered) {
        showPdfFallback(basic, pdfResult.pageCount);
      }
      latestSections = buildPdfSections(basic, pdfResult);
    } else {
      latestSections = [
        {
          id: SECTION_IDS.GENERAL,
          title: SECTION_META[SECTION_IDS.GENERAL].title,
          rows: [
            row('File Name', basic.name),
            row('File Size', basic.sizeLabel),
            row('MIME Type', basic.type),
            row('Last Modified', basic.lastModifiedLabel),
          ],
        },
      ];
    }

    latestFileName = basic.name;
    renderDashboard(els.dashboard, latestSections);
    renderJsonView(els.jsonView, buildJsonFromSections(latestSections));
    els.dashboardWrap.classList.remove('hidden');
    els.exportSection.classList.remove('hidden');
    setState({ status: 'ready' });
    saveRecent(basic.name, kind);
    showToast('Metadata extracted successfully.');
  } catch (err) {
    console.error('MetaLens: extraction failed', err);
    showToast('Something went wrong reading that file.');
    setState({ status: 'error', error: err.message });
  } finally {
    els.uploadCard.classList.remove('is-scanning');
  }
}

function buildJsonFromSections(sections) {
  const out = {};
  sections.forEach((s) => {
    const bucket = {};
    s.rows.forEach((r) => {
      if (!r.empty) bucket[r.label] = r.value;
    });
    out[s.title || s.id] = bucket;
  });
  return out;
}

// ---------------------------------------------------------------------------
// Preview rendering helpers
// ---------------------------------------------------------------------------
function showWorkspaceSkeleton() {
  els.workspace.classList.remove('hidden');
  els.previewLabel.textContent = 'Reading file…';
  els.previewStage.innerHTML = `
    <div class="preview-empty" style="width:100%;">
      <div class="spinner" style="width:28px;height:28px;"></div>
      <p>Extracting metadata…</p>
    </div>
  `;
  els.dashboardWrap.classList.add('hidden');
  els.exportSection.classList.add('hidden');
}

function renderImagePreview(url, name) {
  els.previewLabel.textContent = 'Image Preview';
  els.previewStage.innerHTML = `<img src="${url}" alt="Preview of ${escapeHtml(name)}" />`;
}

function renderPdfPlaceholderShell(basic) {
  els.previewLabel.textContent = 'PDF Preview';
  els.previewStage.innerHTML = `<div class="pdf-canvas-wrap"><canvas aria-label="First page preview of ${escapeHtml(basic.name)}"></canvas></div>`;
  const canvas = els.previewStage.querySelector('canvas');
  return { canvas };
}

function showPdfFallback(basic, pageCount) {
  els.previewStage.innerHTML = `
    <div class="pdf-placeholder">
      <div class="pdf-placeholder__icon">PDF</div>
      <div>
        <p style="font-weight:600;">${escapeHtml(basic.name)}</p>
        <p style="color:var(--text-tertiary); font-size: var(--fs-small); margin-top:4px;">
          ${basic.sizeLabel}${pageCount ? ` · ${pageCount} page${pageCount === 1 ? '' : 's'}` : ''}
        </p>
      </div>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Toolbar: search, view toggle
// ---------------------------------------------------------------------------
function initToolbar() {
  els.searchInput.addEventListener(
    'input',
    debounce((e) => {
      setState({ searchTerm: e.target.value });
      applySearchFilter(els.dashboard, e.target.value);
    }, 120)
  );

  els.viewToggleBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      els.viewToggleBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      const mode = btn.dataset.view;
      setState({ viewMode: mode });
      if (mode === 'json') {
        els.dashboard.classList.add('hidden');
        els.jsonView.classList.remove('hidden');
      } else {
        els.jsonView.classList.add('hidden');
        els.dashboard.classList.remove('hidden');
      }
    });
  });
}

// ---------------------------------------------------------------------------
// Export actions
// ---------------------------------------------------------------------------
function initExportActions() {
  els.downloadJsonBtn.addEventListener('click', () => {
    exportAsJson(latestSections, latestFileName);
    showToast('Metadata downloaded as JSON.');
  });

  els.copyAllBtn.addEventListener('click', async () => {
    const sectionsWithTitles = latestSections.map((s) => ({ ...s, title: s.title }));
    const ok = await copyAllMetadata(sectionsWithTitles);
    showToast(ok ? 'All metadata copied to clipboard.' : 'Copy failed — try again.');
  });

  els.resetBtn.addEventListener('click', () => {
    resetUI();
  });
}

function resetUI() {
  revokeCurrentPreview();
  resetState();
  latestSections = [];
  latestFileName = '';
  uploaderControls.reset();
  els.workspace.classList.add('hidden');
  els.dashboardWrap.classList.add('hidden');
  els.exportSection.classList.add('hidden');
  els.searchInput.value = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
const uploaderControls = initUploader({
  card: els.uploadCard,
  input: els.fileInput,
  errorEl: els.uploadError,
  filenameEl: els.uploadFilename,
  onFileAccepted: handleFileAccepted,
});

els.heroUploadBtn.addEventListener('click', () => {
  els.uploadSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  window.setTimeout(() => els.fileInput.click(), 400);
});

initTheme();
initToolbar();
initExportActions();
initScrollReveal();
renderRecents();

if (els.yearNow) els.yearNow.textContent = new Date().getFullYear();
