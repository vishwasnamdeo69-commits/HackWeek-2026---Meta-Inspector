# MetaLens

**Inspect every file beyond what you see.**

MetaLens is a browser-based metadata inspector for images (JPG, PNG, WEBP) and PDFs. Drop in a file and instantly see its EXIF camera data, GPS coordinates, document properties, and technical file information — presented in a premium, developer-tool-inspired interface. Everything runs locally in your browser. No file you inspect is ever uploaded anywhere.

![MetaLens screenshot placeholder](screenshots/hero.png)

---

## Features

- **Drag-and-drop or click-to-upload**, with animated states for hover, drag-over, success, and invalid files
- **Instant metadata extraction** using the Browser File API — name, size, MIME type, last modified date
- **EXIF data for images** — camera make/model, lens, capture date, orientation, ISO, exposure time, aperture, focal length, flash, white balance, and GPS coordinates
- **PDF metadata** via PDF.js — title, author, subject, creator, producer, creation/modification dates, and page count, with a first-page visual preview
- **Live image & PDF preview** that maintains aspect ratio and handles large files gracefully
- **Per-field copy buttons** with an animated "Copied!" confirmation, plus a one-click **Copy All Metadata** action
- **Export to JSON** with a sensible, source-derived filename (e.g. `sunset-photo-metadata.json`)
- **Search across metadata fields** and a **Cards / JSON view toggle**
- **Collapsible metadata sections**: General, Image, Camera, Location, Technical Details, Document Information
- **Static map preview** for GPS coordinates with a link out to Google Maps — no data ever sent to a mapping API
- **Light/dark theme toggle** with a remembered preference
- **Optional local upload history** (last 5 files, opt-in, metadata only — nothing is sent anywhere)
- Fully **responsive**, **keyboard accessible**, and respects `prefers-reduced-motion`

## Screenshots

| Upload | Metadata Dashboard | EXIF Details |
|---|---|---|
| _placeholder_ | _placeholder_ | _placeholder_ |

Add real screenshots to the `screenshots/` folder and update the paths above before publishing.

---

## Technologies

- **HTML5, CSS3, vanilla JavaScript (ES Modules)** — no framework, no build step
- **[EXIF.js](https://github.com/exif-js/exif-js)** for reading EXIF tags from images
- **[PDF.js](https://mozilla.github.io/pdf.js/)** for rendering the first PDF page and reading document metadata
- Both libraries are loaded from **cdnjs** in `index.html`; no bundler or package manager is required

## Browser Support

MetaLens uses standard, widely-supported browser APIs (File API, Canvas, `<dialog>`-free DOM, ES Modules, CSS custom properties). It has been designed for and tested against recent versions of:

- Chrome / Edge (Chromium-based)
- Firefox
- Safari

An internet connection is required only to load the two CDN-hosted libraries and Google Fonts on first load — no application data or file content is ever transmitted.

---

## Privacy

MetaLens is privacy-first by design:

- There is **no backend, no database, and no analytics**.
- Every uploaded file is read with `FileReader` / `Blob` APIs and processed **entirely in memory, in your browser tab**.
- Metadata extraction (File API, EXIF.js, PDF.js) never sends file bytes anywhere.
- The optional "recent uploads" feature stores only file names locally in `localStorage`, and only if you have explicitly enabled it — no file content is ever stored.
- Closing or refreshing the tab clears everything.

---

## Setup

No build step, no dependencies to install. MetaLens is a static site.

```bash
git clone https://github.com/your-username/metalens.git
cd metalens
```

Then either:

1. **Open directly** — double-click `index.html` (some browsers restrict `fetch`/module loading over `file://`; if EXIF or PDF features don't load, use option 2), or
2. **Serve locally** (recommended):
   ```bash
   # Python
   python3 -m http.server 8080

   # Node
   npx serve .
   ```
   Then visit `http://localhost:8080`.

## Usage

1. Drag a JPG, PNG, WEBP, or PDF onto the upload card, or click it to browse.
2. MetaLens reads the file, generates a preview, and extracts all available metadata.
3. Browse metadata by section, use the search bar to jump to a specific field, or switch to the JSON view.
4. Click any field's copy icon to copy that value, or use **Copy All Metadata** to copy everything at once.
5. Click **Download JSON** to save a structured metadata file, or **Reset** to inspect another file.

---

## Architecture

```
MetaLens/
├── index.html
├── README.md
├── LICENSE
│
├── assets/
│   ├── icons/
│   ├── illustrations/
│   └── logo.svg
│
├── css/
│   ├── variables.css     — design tokens (color, type, spacing, shadow, motion)
│   ├── base.css          — resets, global typography, focus/scrollbar styling
│   ├── layout.css        — navbar, hero, section grid, panel/dashboard layout
│   ├── components.css    — buttons, cards, upload area, metadata rows, toasts
│   ├── animations.css    — keyframes and entrance/scroll-reveal orchestration
│   └── responsive.css    — breakpoints for tablet and mobile
│
├── js/
│   ├── app.js            — bootstrap: wires every module together, owns UI chrome
│   ├── uploader.js        — drag-and-drop, click upload, validation, DOM states
│   ├── preview.js          — image object URLs + PDF.js first-page rendering
│   ├── metadata.js         — Browser File API + image dimension extraction
│   ├── exif.js              — EXIF.js integration and tag normalization
│   ├── exporter.js          — JSON export + copy-all-metadata
│   ├── renderer.js          — dashboard DOM rendering, search, JSON view, copy buttons
│   ├── state.js             — centralized app state with pub/sub subscriptions
│   ├── utils.js              — formatting, clipboard, DMS/GPS, byte/date helpers
│   └── constants.js          — MIME types, limits, EXIF tag label maps
│
└── screenshots/
```

Every module has a single responsibility, and modules only communicate through the functions/callbacks `app.js` wires together — no module reaches into another's internals.

### Metadata extraction workflow

```
Upload → Validate → Read File
   → Generate Preview (image <img> / PDF.js canvas)
   → Extract Browser Metadata (metadata.js)
   → Extract EXIF Metadata for images (exif.js)
   → Extract PDF Metadata for PDFs (PDF.js getMetadata)
   → Merge into section/row data
   → Render Dashboard (renderer.js)
   → Copy / Search / Export (renderer.js, exporter.js)
```

### EXIF.js integration

`exif.js` wraps the global `EXIF` object (loaded via CDN) in a Promise-based API. It normalizes raw EXIF tags into human-readable values: exposure time as a fraction (`1/250s`), aperture as an ƒ-stop, GPS DMS coordinates converted to decimal degrees, and numeric orientation/flash/white-balance codes mapped to descriptive labels. If a file has no EXIF data (or `EXIF.js` fails to parse it), the function resolves to an empty object rather than throwing, so the UI can gracefully show "Not available" for every camera field.

### PDF metadata approach

`preview.js` uses PDF.js to render the first page onto a `<canvas>` at a fixed target width, then calls `pdf.getMetadata()` to read `Title`, `Author`, `Subject`, `Creator`, `Producer`, and the two PDF-format date strings (`D:YYYYMMDDHHmmSS`), which `app.js` parses into readable dates. Page count comes from `pdf.numPages`. If PDF.js isn't available or rendering fails for any reason, the app falls back to a polished placeholder (file icon, name, size, and page count if known) so the experience never breaks.

### Copy & export functionality

Every metadata row gets a copy button wired in `renderer.js` that writes the raw value to the clipboard via the Clipboard API (with a `document.execCommand` fallback for older browsers) and shows a brief animated checkmark + tooltip. `exporter.js` builds a plain nested object from all rendered sections and either triggers a `Blob`-based JSON download or copies a flattened, human-readable text block of every field.

---

## UI/UX Design Philosophy

MetaLens draws inspiration from Linear, Raycast, Arc Browser, Vercel's dashboard, Notion, Figma's Inspect panel, and Stripe's dashboard — dark-first surfaces, restrained gradients, generous whitespace, and typography-led hierarchy rather than heavy chrome.

- **Color**: a slate/charcoal/graphite base with indigo, cyan, and emerald accents used sparingly to differentiate metadata sections — never neon, never oversaturated.
- **Type**: Inter for UI text, JetBrains Mono for every metadata *value*, so scanning a dense list of numbers and codes feels like reading a terminal, not a form.
- **Signature interaction**: an animated "scan line" sweeps across the upload card while a file is being read — a small, literal nod to the product's job of scanning beneath the surface of a file — paired with a soft pulsing indicator on the preview panel to reinforce that everything is happening live, locally.
- **Motion**: understated ambient background orbs, sequential card entrance, and hover elevation — all respecting `prefers-reduced-motion`.

## Accessibility

- Semantic landmarks (`header`, `main`, `footer`, `section`) and a skip link to the upload area
- Full keyboard support: the upload card, section headers, copy buttons, and view toggle are all reachable and operable via keyboard
- Visible focus rings on every interactive element (`:focus-visible`)
- ARIA roles/labels on the upload card, live regions for errors and toasts, and `aria-expanded` on collapsible sections
- Color contrast checked against WCAG AA for text on all surfaces
- `prefers-reduced-motion` disables ambient drift, entrance, and shimmer animations

## Performance

- EXIF and image-dimension extraction run in parallel via `Promise.all`
- Object URLs are revoked on reset/replacement to avoid memory leaks
- The metadata dashboard is built once per upload (no re-parsing on search/filter — filtering only toggles visibility)
- PDF rendering targets a fixed canvas width to avoid over-allocating memory for large source PDFs

## Known Limitations

- EXIF extraction depends on the source file actually embedding EXIF data — many images exported from social platforms or messaging apps strip it entirely.
- PDF.js metadata reflects whatever the PDF's own metadata dictionary contains; many PDFs (especially scanned documents) have sparse or missing fields.
- The interactive map preview is a lightweight, stylized static rendering with a link out to Google Maps — it intentionally does not call a mapping API, to keep the app fully offline-capable and privacy-first.
- Extremely large files (several hundred MB) may be slow to preview in-browser depending on device memory.

## Future Improvements

- Batch upload and inspection of multiple files at once
- Support for additional formats (HEIC, TIFF, SVG metadata)
- Downloadable metadata report as a formatted PDF, in addition to JSON
- A "diff" view comparing metadata between two files

---

## License

Released under the [MIT License](LICENSE).

## Credits

Built for HackWeek 2026. Uses [EXIF.js](https://github.com/exif-js/exif-js) and [PDF.js](https://mozilla.github.io/pdf.js/), both under their respective open-source licenses.
