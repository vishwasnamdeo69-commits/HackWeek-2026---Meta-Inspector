// ==========================================================================
// MetaLens — uploader.js
// Owns the upload card DOM: drag-and-drop, click-to-upload, validation,
// and visual state transitions (idle / hover / dragging / uploaded / invalid).
// Communicates outward only through the callbacks passed to init().
// ==========================================================================

import { ACCEPTED_MIME_TYPES, ACCEPTED_EXTENSIONS, MAX_FILE_SIZE_BYTES } from './constants.js';
import { formatBytes } from './utils.js';

let dragCounter = 0;

/**
 * @param {Object} opts
 * @param {HTMLElement} opts.card
 * @param {HTMLInputElement} opts.input
 * @param {HTMLElement} opts.errorEl
 * @param {HTMLElement} opts.filenameEl
 * @param {(file: File) => void} opts.onFileAccepted
 */
export function initUploader({ card, input, errorEl, filenameEl, onFileAccepted }) {
  const showError = (message) => {
    errorEl.textContent = message;
    errorEl.classList.add('is-visible');
    card.classList.add('is-invalid');
    card.setAttribute('aria-invalid', 'true');
    window.clearTimeout(showError._t);
    showError._t = window.setTimeout(() => {
      card.classList.remove('is-invalid');
    }, 1600);
  };

  const clearError = () => {
    errorEl.classList.remove('is-visible');
    errorEl.textContent = '';
    card.removeAttribute('aria-invalid');
  };

  const validate = (file) => {
    if (!file) return 'No file was received. Please try again.';

    const extension = `.${file.name.split('.').pop().toLowerCase()}`;
    const typeOk = ACCEPTED_MIME_TYPES.includes(file.type) || ACCEPTED_EXTENSIONS.includes(extension);

    if (!typeOk) {
      return `"${extension}" isn't supported. Upload a JPG, PNG, WEBP, or PDF.`;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return `That file is ${formatBytes(file.size)} — the limit is ${formatBytes(MAX_FILE_SIZE_BYTES)}.`;
    }
    return null;
  };

  const handleFile = (file) => {
    const error = validate(file);
    if (error) {
      showError(error);
      return;
    }
    clearError();
    filenameEl.textContent = file.name;
    filenameEl.classList.remove('hidden');
    onFileAccepted(file);
  };

  // ---- Click to upload ----------------------------------------------------
  card.addEventListener('click', () => input.click());
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      input.click();
    }
  });

  input.addEventListener('change', () => {
    if (input.files && input.files[0]) {
      handleFile(input.files[0]);
    }
    input.value = ''; // allow re-selecting the same file later
  });

  // ---- Drag & drop ----------------------------------------------------
  card.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragCounter++;
    card.classList.add('is-dragging');
  });

  card.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });

  card.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragCounter = Math.max(0, dragCounter - 1);
    if (dragCounter === 0) card.classList.remove('is-dragging');
  });

  card.addEventListener('drop', (e) => {
    e.preventDefault();
    dragCounter = 0;
    card.classList.remove('is-dragging');
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) handleFile(file);
  });

  // ---- Ambient cursor glow ----------------------------------------------------
  card.addEventListener('pointermove', (e) => {
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    card.style.setProperty('--my', `${e.clientY - rect.top}px`);
  });

  // Prevent the browser from navigating away if a file is dropped outside the card.
  ['dragover', 'drop'].forEach((evt) => {
    window.addEventListener(evt, (e) => e.preventDefault());
  });

  return {
    reset() {
      clearError();
      card.classList.remove('is-dragging', 'is-invalid');
      filenameEl.textContent = '';
      filenameEl.classList.add('hidden');
    },
  };
}
