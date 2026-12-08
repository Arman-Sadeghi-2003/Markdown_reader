# PDF Export — Implementation Guide

How `MarkdownReader/Web/js/pdf-export.js` turns the rendered preview into a PDF.

## Overview

The **PDF** button in the viewer toolbar calls `downloadAsPDF()`. Rather than
screenshotting the page, the exporter walks the rendered `#output` DOM element by
element and composes a real text-based PDF with **jsPDF** — headings, paragraphs,
lists, blockquotes and tables become selectable text, while code blocks and Mermaid
diagrams are rasterized with **html2canvas** and pasted in as PNGs.

Output filename: `markdown-export-YYYY-MM-DD.pdf`.

## Flow

```
User clicks PDF button (enabled once a document is open)
        ↓
downloadAsPDF()
        ↓
Guard: is there rendered content?     → alert and stop if empty
        ↓
loadPDFLibraries()                    → jsPDF + html2canvas from libs/ (local)
        ↓
loadPersianFont()                     → fonts/Vazir.ttf → base64 → jsPDF VFS
        ↓
performPDFExport()                    → element-by-element walk of #output
        ↓
doc.save('markdown-export-YYYY-MM-DD.pdf')
        ↓
Button state restored
```

## Font handling

Persian/Arabic text needs an embedded font — jsPDF's built-in Helvetica cannot render
it. `loadPersianFont()`:

1. Fetches `fonts/Vazir.ttf` over XHR as an `ArrayBuffer`.
2. Converts it to base64 (`arrayBufferToBase64`).
3. Registers it through a jsPDF `addFonts` event handler: `addFileToVFS` +
   `addFont('Vazir.ttf', 'Vazir', 'normal')`.

The result is cached in the `persianFontLoaded` flag, so the cost is paid once per
session. If the font can't be loaded the function warns and returns without throwing —
the export continues with **Helvetica** as fallback, which is fine for Latin-only
documents.

## Document setup

```javascript
new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
});
```

| Setting | Value |
|---|---|
| Margin | 15 mm |
| Line height | 7 mm |
| Heading sizes | h1 20, h2 16, h3 14, h4 12, h5 11 |
| Body / code size | 10 / 9 |

A `checkPageBreak(requiredHeight)` helper adds a page and resets `yPosition` whenever
the next block would overflow the bottom margin.

## Element handling

`performPDFExport()` waits for the preview's local images and Mermaid diagrams, then
clones the rendered content at printable width. The snapshot keeps document order
while the user scrolls or switches views. Export removes copy buttons and Mermaid
controls and fits the full diagram to the printable area independently of preview zoom and scroll.

| Element | Treatment |
|---|---|
| `h1`–`h6` | Bold text at the per-level size, with inline markup preserved |
| `p` | Wrapped body text with rich formatting and links. Images are placed between the text that precedes and follows them. |
| `ul` / `ol` | Recursive: one line per `<li>`, prefixed `•`, `1.` or `[ ]`/`[x]` for task items, each level indented a further 6 mm |
| `blockquote` | Vertical rule at the left margin, rich text indented 5 mm |
| `table` | Selectable cells in LTR and browser-rendered cells in RTL. Column headers repeat on continuation pages. |
| Priority bars | Selectable labels and drawn bar segments in LTR. Browser-rendered rows in RTL. |
| Roadmap | Milestone ID, title, and description stay together when the row fits on a page. An oversized row continues on the next page. |
| `hr` | 0.5 mm horizontal rule |
| `pre` | html2canvas raster at 2× scale, paginated when needed. Falls back to plain text on capture failure. |
| Mermaid / `svg` | html2canvas raster at 2× scale; moved to a fresh page rather than shrunk, and scaled down only if taller than a whole page |
| RTL prose | Browser-rendered text preserves bidirectional shaping. Blocks taller than one page are sliced across pages. |
| `img` | Browser-decodes and embeds the figure as PNG. It keeps its aspect ratio and moves to a fresh page when needed. Unsupported images show their alt text. |
| Other elements | Exported as wrapped text with inline styles and figures where present. |

Very tall figures scale to the printable page height. Ordinary figures keep their
intrinsic size up to the printable width and height.

## Customizing

**Filename** — near the end of `performPDFExport()`:

```javascript
const timestamp = new Date().toISOString().split('T')[0];
const filename = `markdown-export-${timestamp}.pdf`;
```

**Page size / orientation** — the `jsPDF` constructor options above.

**Margins and type scale** — the `margin`, `lineHeight` and `fontSize` constants at
the top of `performPDFExport()`.

**Raster quality** — the `rasterScale` constant in `performPDFExport()`.

**Fallback font** — `PERSIAN_FONT.fallback`.

## Known limitations

- **No italic face for Persian.** Vazir ships regular and bold only, so italic runs
  fall back to Helvetica italic — fine for ASCII, but Persian italics render upright.
- **RTL exports are images.** Correct Persian/Arabic output needs bidi reordering and
  contextual shaping, which jsPDF cannot do — so RTL documents take the rasterized
  path (see below). The text is therefore not selectable or searchable, and the files
  are noticeably larger (measured: 262 KB vs 15 KB for a comparable LTR document).

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| "No content to export" | No document is open — open a `.md` file first |
| Export fails to start | `libs/jspdf.umd.min.js` or `libs/html2canvas.min.js` is missing from the output directory |
| Persian text renders as boxes or Latin fallback | `fonts/Vazir.ttf` was not found in the output directory — confirm `Web/**` is being copied (`PreserveNewest`) |
| Diagrams missing or blank | html2canvas failed on that node; the console logs the error and a `[Diagram]` placeholder is inserted |

Diagnostics are written to the WebView2 console, but DevTools are disabled in
`MainWindow.xaml.cs` — re-enable `AreDevToolsEnabled` temporarily when debugging.

## Privacy

All processing happens locally in the WebView2 process. Document content is never
uploaded, and the export path makes no network requests at all — every library is
loaded from `Web/libs/`.
