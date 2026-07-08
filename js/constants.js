// ==========================================================================
// MetaLens — constants.js
// Central place for MIME types, size limits, labels and static config.
// No logic lives here — only data.
// ==========================================================================

export const ACCEPTED_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
];

export const ACCEPTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];

export const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB soft ceiling

export const FILE_KIND = {
  IMAGE: 'image',
  PDF: 'pdf',
  UNKNOWN: 'unknown',
};

export const EXIF_ORIENTATION_LABELS = {
  1: 'Normal',
  2: 'Flip horizontal',
  3: 'Rotate 180°',
  4: 'Flip vertical',
  5: 'Rotate 90° CW + flip',
  6: 'Rotate 90° CW',
  7: 'Rotate 90° CCW + flip',
  8: 'Rotate 90° CCW',
};

export const FLASH_MODE_LABELS = {
  0x0: 'Did not fire',
  0x1: 'Fired',
  0x5: 'Fired, return not detected',
  0x7: 'Fired, return detected',
  0x9: 'Fired, compulsory',
  0x0d: 'Fired, compulsory, return not detected',
  0x0f: 'Fired, compulsory, return detected',
  0x10: 'Did not fire, compulsory',
  0x18: 'Did not fire, auto',
  0x19: 'Fired, auto',
  0x1d: 'Fired, auto, return not detected',
  0x1f: 'Fired, auto, return detected',
  0x20: 'No flash function',
  0x41: 'Fired, red-eye reduction',
  0x45: 'Fired, red-eye reduction, return not detected',
  0x47: 'Fired, red-eye reduction, return detected',
  0x49: 'Fired, compulsory, red-eye reduction',
  0x4d: 'Fired, compulsory, red-eye reduction, return not detected',
  0x4f: 'Fired, compulsory, red-eye reduction, return detected',
  0x59: 'Fired, auto, red-eye reduction',
  0x5d: 'Fired, auto, return not detected, red-eye reduction',
  0x5f: 'Fired, auto, return detected, red-eye reduction',
};

export const WHITE_BALANCE_LABELS = {
  0: 'Auto',
  1: 'Manual',
};

// Section identifiers used across renderer + exporter to keep ordering
// and grouping consistent.
export const SECTION_IDS = {
  GENERAL: 'general',
  IMAGE: 'image',
  CAMERA: 'camera',
  LOCATION: 'location',
  TECHNICAL: 'technical',
  PDF: 'pdf',
};

export const SECTION_META = {
  [SECTION_IDS.GENERAL]: { title: 'General Information', icon: 'file', variant: 'general' },
  [SECTION_IDS.IMAGE]: { title: 'Image Information', icon: 'image', variant: 'image' },
  [SECTION_IDS.CAMERA]: { title: 'Camera Information', icon: 'camera', variant: 'camera' },
  [SECTION_IDS.LOCATION]: { title: 'Location', icon: 'pin', variant: 'location' },
  [SECTION_IDS.TECHNICAL]: { title: 'Technical Details', icon: 'cpu', variant: 'tech' },
  [SECTION_IDS.PDF]: { title: 'Document Information', icon: 'file-text', variant: 'pdf' },
};

export const RECENTS_STORAGE_KEY = 'metalens.recents.v1';
export const THEME_STORAGE_KEY = 'metalens.theme.v1';
export const RECENTS_OPT_IN_KEY = 'metalens.recents.optin.v1';
export const MAX_RECENTS = 5;
