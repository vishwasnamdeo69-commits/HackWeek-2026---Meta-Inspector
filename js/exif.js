// ==========================================================================
// MetaLens — exif.js
// Thin, defensive wrapper around the global EXIF.js library (loaded via
// CDN in index.html). Converts raw tags into display-ready values and
// never throws — files without EXIF simply resolve to an empty object.
// ==========================================================================

import { dmsToDecimal } from './utils.js';
import {
  EXIF_ORIENTATION_LABELS,
  FLASH_MODE_LABELS,
  WHITE_BALANCE_LABELS,
} from './constants.js';

/**
 * Read EXIF tags from an image File.
 * @param {File} file
 * @returns {Promise<Object>} normalized EXIF fields, empty object if none found
 */
export function extractExif(file) {
  return new Promise((resolve) => {
    if (typeof EXIF === 'undefined') {
      console.warn('MetaLens: EXIF.js was not loaded — skipping EXIF extraction.');
      resolve({});
      return;
    }

    try {
      EXIF.getData(file, function () {
        try {
          const tags = EXIF.getAllTags(this) || {};
          resolve(normalizeExifTags(tags));
        } catch (innerErr) {
          console.warn('MetaLens: failed to read EXIF tags.', innerErr);
          resolve({});
        }
      });
    } catch (err) {
      console.warn('MetaLens: EXIF.getData threw.', err);
      resolve({});
    }
  });
}

function normalizeExifTags(tags) {
  const result = {};

  if (tags.Make) result.cameraMake = tags.Make.trim();
  if (tags.Model) result.cameraModel = tags.Model.trim();
  if (tags.LensModel) result.lens = tags.LensModel.trim();

  const dateRaw = tags.DateTimeOriginal || tags.DateTime;
  if (dateRaw) {
    // EXIF dates look like "2024:03:12 14:05:33"
    const iso = dateRaw.replace(
      /^(\d{4}):(\d{2}):(\d{2})/,
      '$1-$2-$3'
    );
    const parsed = new Date(iso);
    if (!isNaN(parsed.getTime())) {
      result.captureDate = parsed.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
      result.captureDateRaw = parsed.toISOString();
    }
  }

  if (tags.Orientation !== undefined) {
    result.orientation = EXIF_ORIENTATION_LABELS[tags.Orientation] || `Value ${tags.Orientation}`;
  }

  if (tags.ISOSpeedRatings !== undefined) {
    result.iso = `ISO ${Array.isArray(tags.ISOSpeedRatings) ? tags.ISOSpeedRatings[0] : tags.ISOSpeedRatings}`;
  }

  if (tags.ExposureTime !== undefined) {
    result.exposureTime = formatExposureTime(tags.ExposureTime);
  }

  if (tags.FNumber !== undefined) {
    const fValue = typeof tags.FNumber === 'object' ? tags.FNumber.numerator / tags.FNumber.denominator : tags.FNumber;
    result.aperture = `ƒ/${Number(fValue).toFixed(1)}`;
  }

  if (tags.FocalLength !== undefined) {
    const focal = typeof tags.FocalLength === 'object' ? tags.FocalLength.numerator / tags.FocalLength.denominator : tags.FocalLength;
    result.focalLength = `${Number(focal).toFixed(0)} mm`;
  }

  if (tags.Flash !== undefined) {
    result.flash = FLASH_MODE_LABELS[tags.Flash] || `Value ${tags.Flash}`;
  }

  if (tags.WhiteBalance !== undefined) {
    result.whiteBalance = WHITE_BALANCE_LABELS[tags.WhiteBalance] || `Value ${tags.WhiteBalance}`;
  }

  if (tags.GPSLatitude && tags.GPSLongitude) {
    const lat = dmsToDecimal(tags.GPSLatitude, tags.GPSLatitudeRef);
    const lng = dmsToDecimal(tags.GPSLongitude, tags.GPSLongitudeRef);
    if (lat !== null && lng !== null) {
      result.gpsLat = lat;
      result.gpsLng = lng;
      result.gpsLabel = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    }
  }

  return result;
}

function formatExposureTime(value) {
  let seconds = value;
  if (typeof value === 'object' && value.numerator !== undefined) {
    seconds = value.numerator / value.denominator;
  }
  if (seconds >= 1) return `${seconds}s`;
  const denominator = Math.round(1 / seconds);
  return `1/${denominator}s`;
}
