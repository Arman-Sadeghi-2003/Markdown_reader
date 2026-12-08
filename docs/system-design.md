# Markdown Reader system design

This document describes the Windows desktop implementation on the `desktop` branch. Markdown Reader opens local documents, renders them in a read-only preview, and exports the rendered document to PDF. The project is a .NET 10 WPF application with a bundled WebView2 frontend.

## Architecture

```mermaid
flowchart LR
    User["Open, drop, or launch a local file"] --> Host["WPF shell"]
    Host -->|"Decoded text and document ID"| Viewer["WebView2 viewer"]
    Viewer -->|"Relative image request"| Host
    Host -->|"Image data URL or unavailable result"| Viewer
    Viewer --> Preview["Sanitized document preview"]
    Preview --> Export["PDF pagination and rendering"]
    Export --> File["Local PDF download"]
```

| Component | Responsibility |
| --- | --- |
| [WPF application](../MarkdownReader/App.xaml.cs) | Starts the window, registers legacy encoding support, and manages consent for Windows file associations. |
| [Window and WebView2 host](../MarkdownReader/MainWindow.xaml.cs) | Reads documents, manages navigation and startup readiness, and validates messages between the viewer and the desktop host. |
| [Local figure loader](../MarkdownReader/DocumentImages.cs) | Resolves supported images within the document folder and returns them as data URLs. |
| [Viewer](../MarkdownReader/Web/viewer.html) and [renderer](../MarkdownReader/Web/js/markdown-renderer.js) | Provide preview and direction controls, prepare document content, sanitize it, and display it. |
| [Compatibility processing](../MarkdownReader/Web/js/compatibility-preview.js) and [structured blocks](../MarkdownReader/Web/js/structured-blocks.js) | Recover recognizable structure from flattened exports and render priority bars and roadmaps. |
| [PDF exporter](../MarkdownReader/Web/js/pdf-export.js) | Takes a preview snapshot and lays it out as a paginated A4 PDF. |

The [project file](../MarkdownReader/MarkdownReader.csproj) copies the web assets into the application output directory. The host maps that directory to `https://app.local/` and opens `viewer.html`. Markdown parsing, sanitization, diagrams, fonts, and PDF generation use files bundled with the application. User-initiated external link navigation uses WebView2's history.

## Document lifecycle

1. The host accepts a path from the startup arguments, the Open File dialog, or drag and drop. It supports `.md`, `.markdown`, `.mdown`, `.mkd`, and `.txt`. A request received before the viewer is ready is held until navigation completes.
2. The host reads the file asynchronously. It honors UTF-8, UTF-16, and UTF-32 byte-order marks, then tries strict UTF-8 for files without a mark. Legacy fallback uses Windows-1256 when the text matches the Arabic-script byte heuristic, otherwise the current ANSI code page. If the requested code page is unavailable, the decoder falls back to Latin-1.
3. Before delivering the text, the host verifies that the request is current and the viewer is active. It assigns an opaque document ID and calls `window.__renderMarkdown(markdown, sameDocument, documentId)` with JSON-serialized arguments.
4. The viewer stores the source in a hidden textarea and renders the selected mode. Opening another file chooses a mode afresh. Reopening the same file within the current viewer keeps the mode selection. Returning to a freshly loaded viewer restores the current document from disk.

The host retains the current path and pending request in memory. The viewer owns its mode, text direction, pending image requests, and diagram controls. File-association consent is stored under the current user's registry settings. WebView2 uses a profile under `%APPDATA%/MarkdownReader`.

## Preview pipeline

- **Markdown** uses Marked with GitHub Flavored Markdown and hard line breaks enabled. The heading renderer generates anchors and disambiguates repeated headings within each document.
- **Compatibility** examines Marked tokens and transforms a copy of the source. It recognizes runs of numbered headings, removes complete known Mermaid stylesheet rules while retaining adjacent text, and converts complete priority and milestone groups into structured blocks. Automatic selection requires a recognized stylesheet with multiple inferred headings, or both kinds of inferred numbered sections. Users can switch modes from the Preview menu.
- **Plain text** sets the source as DOM text and uses wrapping styles to preserve line structure and readable spacing.

Markdown and Compatibility output pass through DOMPurify before insertion. After sanitization, the viewer prepares images, converts recognized structured blocks into labeled DOM elements, wraps tables for horizontal scrolling, and starts Mermaid for fenced diagrams. Each new render clears the previous diagram controls and pending image requests. Mermaid uses strict mode and isolates diagram errors so one failure can leave other diagrams usable.

After Mermaid renders, the viewer uses each SVG's viewBox to size its scrollable viewport. Zoom changes the SVG's layout size, and panning uses the viewport's scroll offsets. The diagram intercepts Ctrl+scroll locally and keeps the point under the pointer anchored where the scroll bounds allow. [Mermaid controls](../MarkdownReader/Web/js/mermaid-controls.js)

LTR and RTL can be selected manually. Auto counts script characters and chooses RTL when RTL characters outnumber their LTR counterparts and reach the configured minimum. Direction affects the reading layout and the PDF rendering path. [Direction detection](../MarkdownReader/Web/js/rtl-detection.js) · [Mermaid configuration](../MarkdownReader/Web/js/config.js)

## Local figures and the host boundary

The [image client](../MarkdownReader/Web/js/document-images.js) groups repeated references within a render. It sends a `document-image` message with the document ID, request ID, and relative path. The host checks both the message source and the current viewer location and matches the document ID before loading an image and again before replying. The viewer uses both IDs to route the response and drops replies for previous renders.

The loader decodes the path and validates its segments before reading. It rejects parent traversal, reparse points along the asset path, and unsupported extensions. Supported files are limited to **16 MiB per figure**. Missing, rejected, and undecodable images show a visible fallback with any supplied alt text.

The viewer's Content Security Policy defaults to denying resources and permits specific sources for local scripts, styles, fonts, and images. Inline scripts and styles remain enabled for the bundled viewer controls. Relative figures go through the scoped image loader. The bundled processing can run offline, while links that the user follows may take WebView2 away from the viewer.

## PDF export

1. The exporter loads jsPDF and html2canvas on demand from the bundle. It waits for the current figures, diagrams, and fonts before cloning the preview at a fixed printable width. The snapshot removes interactive buttons and fits whole diagrams independently of preview zoom and scroll.
2. jsPDF composes an A4 portrait document with 15 mm margins. The LTR path draws text and table cells as selectable PDF text. The RTL path uses browser-rendered images to preserve shaping and reading order. Priority segments and roadmap rows follow the direction-specific rendering path.
3. The exporter puts figures in document order, retains their aspect ratio, and moves whole figures or milestone rows to a new page when they fit there. Figures larger than the printable area are scaled to fit. Table headers repeat on continuation pages. Oversized raster content can span pages.
4. The viewer saves the PDF through jsPDF and removes the temporary snapshot when export finishes or fails.

See the [PDF export guide](PDF_FEATURE_GUIDE.md) for element handling and operational limitations.

## Design limits and verification

- Compatibility depends on evidence in the source. A flattened export may omit diagram connections, matrix positions, or table column delimiters. Preserve those in the source using the [document format guide](document-format.md).
- RTL PDF text is rasterized. It preserves the visual reading order and shaping, with text selection and search limited to content emitted as PDF text.
- The project contains one desktop application project. The tracked [sample Markdown](../markdown_test.md) is available for manual smoke checks. Build with `dotnet build MarkdownReader.slnx` from the repository root.
- Use synthetic fixtures to verify startup and reopening, preview modes, relative figure loading and fallbacks, and multi-page LTR and RTL export with repeated table headers.
