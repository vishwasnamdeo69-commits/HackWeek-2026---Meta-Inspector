// ==========================================================================
// MetaLens — metadata.js
// Extracts metadata available directly from the Browser File API, plus
// basic image dimension probing. Framework-agnostic, returns plain objects.
// ==========================================================================

import { formatBytes, formatDate, aspectRatio } from './utils.js';

/**
 * Extract the metadata every File exposes natively, regardless of type.
 * @param {File} file
 */
export function extractBasicMetadata(file) {
  return {
    name: file.name,
    size: file.size,
    sizeLabel: formatBytes(file.size),
    type: file.type || 'unknown',
    lastModified: file.lastModified,
    lastModifiedLabel: formatDate(file.lastModified) || 'Unavailable',
  };
}

/**
 * Load an image File into an HTMLImageElement to read its natural
 * dimensions, then derive resolution + aspect ratio.
 * @param {File} file
 * @returns {Promise<{width:number,height:number,aspect:string,megapixels:string}>}
 */
export function extractImageDimensions(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      const megapixels = ((width * height) / 1_000_000).toFixed(1);
      resolve({
        width,
        height,
        aspect: aspectRatio(width, height),
        megapixels: `${megapixels} MP`,
      });
      URL.revokeObjectURL(url);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Unable to read image dimensions.'));
    };

    img.src = url;
  });
}
