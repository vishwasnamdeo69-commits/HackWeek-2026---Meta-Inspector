// ==========================================================================
// MetaLens — preview.js
// Handles generating a visual preview for the uploaded file:
//   - Images: an object URL rendered directly into an <img>.
//   - PDFs: first-page render via PDF.js onto a <canvas>, with a graceful
//     placeholder fallback if PDF.js is unavailable or rendering fails.
// ==========================================================================

let currentObjectUrl = null;

/** Create (and track) an object URL for an image file. */
export function createImagePreviewUrl(file) {
  revokeCurrentPreview();
  currentObjectUrl = URL.createObjectURL(file);
  return currentObjectUrl;
}

/** Revoke any previously created object URL to avoid memory leaks. */
export function revokeCurrentPreview() {
  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
    currentObjectUrl = null;
  }
}

/**
 * Render the first page of a PDF into the given canvas element using
 * PDF.js (loaded globally as `pdfjsLib` via CDN in index.html).
 * @param {File} file
 * @param {HTMLCanvasElement} canvas
 * @returns {Promise<{pageCount:number, rendered:boolean, info:Object|null}>}
 */
export async function renderPdfPreview(file, canvas) {
  if (typeof pdfjsLib === 'undefined') {
    console.warn('MetaLens: PDF.js was not loaded — showing placeholder only.');
    return { pageCount: null, rendered: false, info: null };
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;

    const page = await pdf.getPage(1);
    const baseViewport = page.getViewport({ scale: 1 });
    const targetWidth = 640;
    const scale = targetWidth / baseViewport.width;
    const viewport = page.getViewport({ scale });

    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const context = canvas.getContext('2d');

    await page.render({ canvasContext: context, viewport }).promise;

    let info = null;
    try {
      const meta = await pdf.getMetadata();
      info = meta && meta.info ? meta.info : null;
    } catch (metaErr) {
      info = null;
    }

    return { pageCount: pdf.numPages, rendered: true, info };
  } catch (err) {
    console.warn('MetaLens: PDF preview rendering failed.', err);
    return { pageCount: null, rendered: false, info: null };
  }
}
