/**
 * PDF Export Module - Persian Support Only
 * Simplified version for Persian/English content with offline fonts
 */

// ============================================================================
// FONT CONFIGURATION
// ============================================================================

const PERSIAN_FONT = {
    name: 'Vazir',
    // Both weights are registered so bold inline markup stays bold in Persian
    faces: [
        { path: 'fonts/Vazir.ttf', file: 'Vazir.ttf', style: 'normal' },
        { path: 'fonts/Vazir-Bold.ttf', file: 'Vazir-Bold.ttf', style: 'bold' }
    ],
    fallback: 'Helvetica'
};

let persianFontLoaded = false;

// ============================================================================
// MAIN PDF EXPORT FUNCTION
// ============================================================================

async function downloadAsPDF() {
    const outputEl = document.getElementById('output');

    if (!outputEl || !outputEl.innerHTML.trim()) {
        alert('No content to export. Please render markdown first.');
        return;
    }

    const btn = document.querySelector('.pdf-download-btn');

    // Captured before the button is touched, so every exit path — including a
    // failure — puts the toolbar back exactly as it was
    const originalText = btn ? btn.innerHTML : '';

    try {
        if (btn) {
            btn.innerHTML = '⏳ Generating PDF...';
            btn.disabled = true;
        }

        // Load required libraries
        await loadPDFLibraries();

        // Try to load Persian font
        await loadPersianFont();

        // Perform export
        await performPDFExport(outputEl);

    } catch (error) {
        console.error('PDF Export Error:', error);
        alert('Failed to export PDF: ' + error.message);
    } finally {
        if (btn) {
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    }
}

// ============================================================================
// LIBRARY LOADING
// ============================================================================

// Vendored locally so export works with no network — loaded on first use rather
// than at startup, since together they are well over half a megabyte.
async function loadPDFLibraries() {
    // Load jsPDF
    if (!window.jspdf) {
        await loadScript('libs/jspdf.umd.min.js');
    }

    // Load html2canvas for diagrams and code blocks
    if (!window.html2canvas) {
        await loadScript('libs/html2canvas.min.js');
    }
}

function loadScript(src) {
    return new Promise((resolve, reject) => {
        if (document.querySelector(`script[src="${src}"]`)) {
            resolve();
            return;
        }

        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = () => reject(new Error(`Failed to load ${src}`));
        document.head.appendChild(script);
    });
}

// ============================================================================
// PERSIAN FONT LOADING
// ============================================================================

async function loadPersianFont() {
    // Skip if already loaded
    if (persianFontLoaded) {
        console.log('Persian font already loaded');
        return;
    }

    try {
        const loaded = [];

        for (const face of PERSIAN_FONT.faces) {
            try {
                const fontBase64 = await fetchFontAsBase64(face.path);
                registerPersianFont(fontBase64, face);
                loaded.push(face.style);
            } catch (faceError) {
                // A missing bold face is survivable — jsPDF falls back to regular
                console.warn(`Could not load ${face.path}:`, faceError.message);
            }
        }

        // Regular is the one we cannot do without
        persianFontLoaded = loaded.includes('normal');

        if (persianFontLoaded) {
            console.log(`✓ Persian font (Vazir) loaded: ${loaded.join(', ')}`);
        } else {
            console.warn('⚠ Vazir regular missing — falling back to', PERSIAN_FONT.fallback);
        }
    } catch (error) {
        console.warn('⚠ Could not load Persian fonts:', error.message);
        console.warn('Will use system font as fallback');
        // Don't throw - will use fallback
    }
}

async function fetchFontAsBase64(fontPath) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', fontPath, true);
        xhr.responseType = 'arraybuffer';

        xhr.onload = function() {
            if (xhr.status === 200) {
                const fontBase64 = arrayBufferToBase64(xhr.response);
                resolve(fontBase64);
            } else {
                reject(new Error(`Font not found: HTTP ${xhr.status}`));
            }
        };

        xhr.onerror = () => {
            reject(new Error(`Network error loading font`));
        };

        xhr.send();
    });
}

function registerPersianFont(fontBase64, face) {
    const { jsPDF } = window.jspdf;

    const callAddFont = function() {
        this.addFileToVFS(face.file, fontBase64);
        this.addFont(face.file, PERSIAN_FONT.name, face.style);
    };

    jsPDF.API.events.push(['addFonts', callAddFont]);
}

function arrayBufferToBase64(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;

    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }

    return btoa(binary);
}

// ============================================================================
// PDF GENERATION
// ============================================================================

async function performPDFExport(outputEl) {
    try {
        const { jsPDF } = window.jspdf;

        // Use Vazir if loaded, otherwise Helvetica
        const fontToUse = persianFontLoaded ? PERSIAN_FONT.name : PERSIAN_FONT.fallback;
        console.log(`Using font: ${fontToUse}`);

        // Create PDF document
        const doc = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4',
            compress: true
        });

        // Set font
        doc.setFont(fontToUse, 'normal');

        // Page dimensions
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const margin = 15;
        const maxWidth = pageWidth - (2 * margin);
        let yPosition = margin;
        const lineHeight = 7;

        // Font sizes
        const fontSize = {
            h1: 20,
            h2: 16,
            h3: 14,
            h4: 12,
            h5: 11,
            body: 10,
            code: 9
        };

        // Reads a CSS custom property as an [r, g, b] triple
        function cssColor(name, fallback) {
            const raw = getComputedStyle(document.documentElement)
                .getPropertyValue(name).trim();

            const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(raw);
            if (hex) {
                const digits = hex[1].length === 3
                    ? hex[1].split('').map(c => c + c).join('')
                    : hex[1];
                return [0, 2, 4].map(i => parseInt(digits.slice(i, i + 2), 16));
            }

            const rgb = /^rgba?\(([^)]+)\)$/i.exec(raw);
            if (rgb) {
                const parts = rgb[1].split(',').map(v => parseInt(v.trim(), 10));
                if (parts.length >= 3 && parts.every(Number.isFinite)) return parts.slice(0, 3);
            }

            return fallback;
        }

        // Helper: Check page break
        function checkPageBreak(requiredHeight) {
            if (yPosition + requiredHeight > pageHeight - margin) {
                doc.addPage();
                yPosition = margin;
                return true;
            }
            return false;
        }

        // Helper: Get clean text
        function getCleanText(element) {
            const temp = document.createElement('div');
            temp.innerHTML = element.innerHTML;
            let text = temp.textContent || temp.innerText || '';
            text = text.replace(/\s+/g, ' ').trim();
            return text;
        }

        // Helper: Add wrapped text
        function addWrappedText(text, size, fontStyle = 'normal', indent = 0) {
            if (!text || text.trim().length === 0) return;

            doc.setFontSize(size);
            doc.setFont(fontToUse, fontStyle);

            const lines = doc.splitTextToSize(text, maxWidth - indent);
            for (let i = 0; i < lines.length; i++) {
                checkPageBreak(lineHeight);
                doc.text(lines[i], margin + indent, yPosition);
                yPosition += lineHeight;
            }
        }

        // Colors taken from the stylesheet so exports match the app's palette
        const ACCENT = cssColor('--primary', [156, 122, 83]);
        const LINK_COLOR = ACCENT;
        const CODE_COLOR = cssColor('--inline-code-text', [115, 86, 59]);
        const CODE_BG = cssColor('--inline-code-bg', [233, 217, 200]);

        // Which styles the active font actually has. Vazir ships regular and bold;
        // asking jsPDF for a face it does not know throws, so anything missing
        // quietly degrades to normal.
        function fontStyleFor(run) {
            if (run.code) return { font: 'courier', style: run.bold ? 'bold' : 'normal' };

            const available = (doc.getFontList()[fontToUse] || []).map(s => s.toLowerCase());
            let wanted = 'normal';
            if (run.bold && run.italic) wanted = 'bolditalic';
            else if (run.bold) wanted = 'bold';
            else if (run.italic) wanted = 'italic';

            if (wanted !== 'normal' && !available.includes(wanted)) {
                // Vazir has no italic face. For text the built-in fonts can render
                // (ASCII), borrow Helvetica's italic rather than losing the emphasis.
                if (run.italic && /^[\x00-\x7F]*$/.test(run.text)) {
                    return { font: 'helvetica', style: run.bold ? 'bolditalic' : 'italic' };
                }
                // Otherwise prefer bold over italic when only one of the two exists
                wanted = run.bold && available.includes('bold') ? 'bold' : 'normal';
            }
            return { font: fontToUse, style: wanted };
        }

        // Flattens an element into styled runs, so bold / italic / code / links
        // survive into the PDF instead of being collapsed to plain textContent.
        function collectRuns(node, inherited = {}) {
            const runs = [];

            node.childNodes.forEach(child => {
                if (child.nodeType === Node.TEXT_NODE) {
                    const text = child.textContent.replace(/\s+/g, ' ');
                    if (text) runs.push({ ...inherited, text });
                    return;
                }
                if (child.nodeType !== Node.ELEMENT_NODE) return;

                const tag = child.tagName.toLowerCase();

                // Nested lists are walked by addList; UI chrome never belongs here
                if (tag === 'ul' || tag === 'ol') return;
                if (child.classList?.contains('copy-btn')) return;
                if (child.classList?.contains('mermaid-controls')) return;

                if (tag === 'br') {
                    runs.push({ ...inherited, text: '\n' });
                    return;
                }

                const style = { ...inherited };
                if (tag === 'strong' || tag === 'b') style.bold = true;
                if (tag === 'em' || tag === 'i') style.italic = true;
                if (tag === 'code') style.code = true;
                if (tag === 'a') style.href = child.getAttribute('href') || inherited.href;

                runs.push(...collectRuns(child, style));
            });

            return runs;
        }

        // Draws styled runs with word wrapping, keeping links clickable
        function addRichText(element, size, baseStyle = {}, indent = 0, step = lineHeight) {
            const runs = collectRuns(element, baseStyle);
            if (!runs.length) return;

            const left = margin + indent;
            const limit = margin + maxWidth;
            let x = left;
            let atLineStart = true;

            const nextLine = () => {
                yPosition += step;
                checkPageBreak(step);
                x = left;
                atLineStart = true;
            };

            doc.setFontSize(size);
            checkPageBreak(step);

            for (const run of runs) {
                if (run.text === '\n') { nextLine(); continue; }

                const { font, style } = fontStyleFor(run);

                for (const token of run.text.split(/(\s+)/)) {
                    if (!token) continue;

                    doc.setFont(font, style);
                    doc.setFontSize(run.code ? size - 1 : size);

                    if (/^\s+$/.test(token)) {
                        if (!atLineStart) x += doc.getTextWidth(' ');
                        continue;
                    }

                    let width = doc.getTextWidth(token);

                    // A single token wider than the column has to be broken up
                    if (width > limit - left) {
                        for (const piece of doc.splitTextToSize(token, limit - left)) {
                            if (!atLineStart) nextLine();
                            drawToken(piece, run, font, style, doc.getTextWidth(piece));
                        }
                        continue;
                    }

                    if (!atLineStart && x + width > limit) nextLine();
                    drawToken(token, run, font, style, width);
                }
            }

            yPosition += step;

            function drawToken(token, run, font, style, width) {
                doc.setFont(font, style);

                if (run.code) {
                    doc.setFillColor(...CODE_BG);
                    doc.rect(x - 0.4, yPosition - size * 0.32, width + 0.8, size * 0.46, 'F');
                    doc.setTextColor(...CODE_COLOR);
                } else if (run.href) {
                    doc.setTextColor(...LINK_COLOR);
                } else {
                    doc.setTextColor(0, 0, 0);
                }

                doc.text(token, x, yPosition);

                if (run.href) {
                    doc.setDrawColor(...LINK_COLOR);
                    doc.setLineWidth(0.2);
                    doc.line(x, yPosition + 0.8, x + width, yPosition + 0.8);
                    doc.link(x, yPosition - size * 0.32, width, size * 0.46, { url: run.href });
                }

                doc.setTextColor(0, 0, 0);
                x += width;
                atLineStart = false;
            }
        }

        // Helper: Add a list, one level at a time.
        // Only direct children are walked — a flat querySelectorAll('li') would emit
        // nested items twice: once inside the parent item's text, once on their own.
        function addList(listEl, depth = 0) {
            const ordered = listEl.tagName.toLowerCase() === 'ol';

            let counter = parseInt(listEl.getAttribute('start') ?? '1', 10);
            if (Number.isNaN(counter)) counter = 1;

            listEl.querySelectorAll(':scope > li').forEach(item => {
                const sublists = Array.from(item.children).filter(child =>
                    ['ul', 'ol'].includes(child.tagName.toLowerCase()));

                // This item's own text, with any nested list removed
                const ownText = item.cloneNode(true);
                Array.from(ownText.children).forEach(child => {
                    if (['ul', 'ol'].includes(child.tagName.toLowerCase())) child.remove();
                });

                // GFM task lists carry their state in a checkbox, which has no text
                const checkbox = item.querySelector(':scope > input[type="checkbox"]');
                const marker = checkbox
                    ? (checkbox.checked ? '[x]' : '[ ]')
                    : (ordered ? `${counter++}.` : '•');

                const listIndent = 5 + depth * 6;

                doc.setFont(fontToUse, 'normal');
                doc.setFontSize(fontSize.body);
                checkPageBreak(lineHeight);
                doc.text(marker, margin + listIndent, yPosition);

                addRichText(
                    ownText, fontSize.body, {},
                    listIndent + doc.getTextWidth(`${marker} `));

                sublists.forEach(sublist => addList(sublist, depth + 1));
            });
        }

        // Helper: Add code block as image
        async function addCodeBlock(codeElement) {
            checkPageBreak(30);

            try {
                const tempContainer = document.createElement('div');
                tempContainer.style.cssText = `
                    position: absolute;
                    left: -9999px;
                    background: #f5f5f5;
                    border: 1px solid #ddd;
                    border-radius: 6px;
                    padding: 12px;
                    font-family: 'Courier New', monospace;
                    font-size: 12px;
                    line-height: 1.5;
                    width: ${maxWidth * 3.78}px;
                `;

                const codeClone = codeElement.cloneNode(true);
                const copyBtn = codeClone.querySelector('.copy-btn');
                if (copyBtn) copyBtn.remove();

                tempContainer.appendChild(codeClone);
                document.body.appendChild(tempContainer);

                const canvas = await html2canvas(tempContainer, {
                    scale: 2,
                    backgroundColor: '#f5f5f5',
                    logging: false,
                    letterRendering: true
                });

                document.body.removeChild(tempContainer);

                const imgData = canvas.toDataURL('image/png');
                const imgWidth = maxWidth;
                const imgHeight = (canvas.height * imgWidth) / canvas.width;

                checkPageBreak(imgHeight);
                doc.addImage(imgData, 'PNG', margin, yPosition, imgWidth, imgHeight);
                yPosition += imgHeight + 5;
            } catch (error) {
                console.error('Error rendering code block:', error);
                const codeText = getCleanText(codeElement);
                addWrappedText(codeText, fontSize.code, 'normal', 5);
            }
        }

        // Helper: Add diagram/image
        async function addDiagram(element) {
            try {
                const canvas = await html2canvas(element, {
                    scale: 2,
                    backgroundColor: '#ffffff',
                    logging: false,
                    letterRendering: true
                });

                const imgData = canvas.toDataURL('image/png');
                const usableHeight = pageHeight - margin * 2;

                let finalWidth = maxWidth;
                let finalHeight = (canvas.height * finalWidth) / canvas.width;

                // Only shrink for a diagram that cannot fit on any page — measuring
                // against the space left on *this* page would shrink a diagram just
                // because it happens to start near the bottom.
                if (finalHeight > usableHeight) {
                    finalHeight = usableHeight;
                    finalWidth = (canvas.width * finalHeight) / canvas.height;
                }

                // It fits on a page, so give it a fresh one rather than squeezing it
                if (yPosition + finalHeight > pageHeight - margin) {
                    doc.addPage();
                    yPosition = margin;
                }

                doc.addImage(imgData, 'PNG', margin, yPosition, finalWidth, finalHeight);
                yPosition += finalHeight + 5;
            } catch (error) {
                console.error('Error rendering diagram:', error);
                addWrappedText('[Diagram]', fontSize.body, 'normal');
            }
        }

        // Helper: Add any element as an image, sliced across pages if it is tall.
        // jsPDF writes glyphs left to right with no bidi reordering or Arabic
        // shaping, so RTL text drawn with doc.text() comes out visually reversed and
        // disconnected. Letting the browser paint it and pasting the result keeps
        // Persian, Arabic and Hebrew correct. The trade-off is that this text is not
        // selectable in the PDF, so it is used only for RTL documents.
        async function addElementAsImage(element) {
            const canvas = await html2canvas(element, {
                scale: 2,
                backgroundColor: '#ffffff',
                logging: false,
                letterRendering: true,
                // Interactive chrome must not end up in the export
                ignoreElements: el =>
                    el.classList?.contains('copy-btn') ||
                    el.classList?.contains('mermaid-controls')
            });

            if (!canvas.width || !canvas.height) return;

            const pxPerMm = canvas.width / maxWidth;
            const usableHeight = pageHeight - margin * 2;
            const fullHeight = canvas.height / pxPerMm;

            // Fits on one page — place it whole
            if (fullHeight <= usableHeight) {
                checkPageBreak(fullHeight);
                doc.addImage(
                    canvas.toDataURL('image/png'), 'PNG',
                    margin, yPosition, maxWidth, fullHeight);
                yPosition += fullHeight + 3;
                return;
            }

            // Taller than a page — slice it instead of scaling it down to nothing
            let offset = 0;
            while (offset < canvas.height) {
                const remaining = pageHeight - margin - yPosition;
                if (remaining < 10) {
                    doc.addPage();
                    yPosition = margin;
                    continue;
                }

                const sliceHeight = Math.min(remaining, (canvas.height - offset) / pxPerMm);
                const slicePx = Math.max(1, Math.round(sliceHeight * pxPerMm));

                const slice = document.createElement('canvas');
                slice.width = canvas.width;
                slice.height = slicePx;
                slice.getContext('2d').drawImage(
                    canvas, 0, offset, canvas.width, slicePx,
                    0, 0, canvas.width, slicePx);

                doc.addImage(
                    slice.toDataURL('image/png'), 'PNG',
                    margin, yPosition, maxWidth, sliceHeight);

                yPosition += sliceHeight;
                offset += slicePx;

                if (offset < canvas.height) {
                    doc.addPage();
                    yPosition = margin;
                }
            }

            yPosition += 3;
        }

        // Process content elements
        const children = Array.from(outputEl.children).flatMap(el =>
            el.classList.contains('table-wrap') ? Array.from(el.children) : [el]
        );

        // RTL documents take the rasterized path (see addElementAsImage)
        const isRtlDocument = outputEl.classList.contains('rtl');
        if (isRtlDocument) console.log('RTL document — exporting as rendered images');

        for (const element of children) {
            const tagName = element.tagName.toLowerCase();

            if (isRtlDocument) {
                try {
                    await addElementAsImage(element);
                } catch (error) {
                    console.error('Error rendering RTL element:', error);
                    addWrappedText(getCleanText(element), fontSize.body);
                }
                continue;
            }

            // Headings
            if (tagName.match(/^h[1-6]$/)) {
                const level = parseInt(tagName[1]);
                checkPageBreak(15);
                yPosition += 3;

                const size = fontSize[`h${level}`] || fontSize.body;
                addRichText(element, size, { bold: true }, 0, lineHeight * 1.3);

                yPosition += 2;
                continue;
            }

            // Paragraphs
            if (tagName === 'p') {
                addRichText(element, fontSize.body);
                yPosition += 2;
                continue;
            }

            // Lists
            if (tagName === 'ul' || tagName === 'ol') {
                addList(element);
                yPosition += 3;
                continue;
            }

            // Code blocks
            if (tagName === 'pre') {
                await addCodeBlock(element);
                continue;
            }

            // Blockquotes
            if (tagName === 'blockquote') {
                checkPageBreak(15);
                doc.setDrawColor(...ACCENT);
                doc.setLineWidth(1);
                doc.line(margin, yPosition, margin, yPosition + 10);

                addRichText(element, fontSize.body, {}, 5);

                yPosition += 3;
                continue;
            }

            // Tables
            if (tagName === 'table') {
                const headers = [];
                const rows = [];

                const thead = element.querySelector('thead');
                const tbody = element.querySelector('tbody');

                if (thead) {
                    const headRow = thead.querySelector('tr');
                    if (headRow) {
                        headRow.querySelectorAll('th, td').forEach(cell => {
                            headers.push(getCleanText(cell));
                        });
                    }
                }

                if (tbody) {
                    tbody.querySelectorAll('tr').forEach(tr => {
                        const row = [];
                        tr.querySelectorAll('td, th').forEach(cell => {
                            row.push(getCleanText(cell));
                        });
                        if (row.length) rows.push(row);
                    });
                } else {
                    const allTr = Array.from(element.querySelectorAll('tr'));
                    const start = headers.length ? 1 : 0;
                    for (let i = start; i < allTr.length; i++) {
                        const row = [];
                        allTr[i].querySelectorAll('td, th').forEach(cell => {
                            row.push(getCleanText(cell));
                        });
                        if (row.length) rows.push(row);
                    }
                }

                const allRows = rows.filter(r => r.length > 0);
                const colCount = Math.max(headers.length, ...allRows.map(r => r.length), 1);

                const tableMargin = 6;
                const tableWidth = pageWidth - tableMargin * 2;
                const colWidth = tableWidth / colCount;
                const headerFont = 7;
                const cellFont = 7;
                const pad = 1.5;
                const lineH = 3.6;

                function rowHeight(row, size) {
                    doc.setFontSize(size);
                    let maxH = 7;
                    for (let i = 0; i < colCount; i++) {
                        const text = row[i] || '';
                        const lines = doc.splitTextToSize(text, colWidth - pad * 2);
                        const h = Math.max(7, lines.length * lineH + 1);
                        if (h > maxH) maxH = h;
                    }
                    return maxH;
                }

                function drawRow(row, y, isHeader, zebra) {
                    const size = isHeader ? headerFont : cellFont;
                    const h = rowHeight(row, size);

                    if (y + h > pageHeight - tableMargin) {
                        doc.addPage();
                        y = tableMargin;
                    }

                    for (let c = 0; c < colCount; c++) {
                        const x = tableMargin + c * colWidth;
                        const text = row[c] || '';

                        if (isHeader) {
                            doc.setFillColor(...ACCENT);
                            doc.setTextColor(255, 255, 255);
                        } else {
                            doc.setFillColor(zebra ? 249 : 255, zebra ? 249 : 255, zebra ? 249 : 255);
                            doc.setTextColor(0, 0, 0);
                        }

                        doc.rect(x, y, colWidth, h, 'F');
                        doc.rect(x, y, colWidth, h);

                        doc.setFontSize(size);
                        const lines = doc.splitTextToSize(text, colWidth - pad * 2);
                        doc.text(lines, x + pad, y + 4.5);
                    }

                    return y + h;
                }

                if (headers.length) {
                    yPosition = drawRow(headers, yPosition, true, false);
                }

                allRows.forEach((row, index) => {
                    // Break before the row rather than inside drawRow, so the header
                    // can be repeated and continuation pages keep their column labels
                    if (yPosition + rowHeight(row, cellFont) > pageHeight - tableMargin) {
                        doc.addPage();
                        yPosition = tableMargin;
                        if (headers.length) {
                            yPosition = drawRow(headers, yPosition, true, false);
                        }
                    }

                    // Shade every other row starting with the second, so the first
                    // data row does not sit shaded directly under the shaded header
                    yPosition = drawRow(row, yPosition, false, index % 2 === 1);
                });

                yPosition += 4;
                continue;
            }

            // Horizontal rules
            if (tagName === 'hr') {
                checkPageBreak(5);
                doc.setDrawColor(...ACCENT);
                doc.setLineWidth(0.5);
                doc.line(margin, yPosition, pageWidth - margin, yPosition);
                yPosition += 5;
                continue;
            }

            // Mermaid diagrams
            if (element.classList.contains('mermaid-wrapper') ||
                element.querySelector('.mermaid') ||
                element.querySelector('svg')) {
                await addDiagram(element);
                continue;
            }

            // Images
            if (tagName === 'img') {
                checkPageBreak(50);
                try {
                    const imgData = element.src;
                    const imgWidth = maxWidth;
                    const aspectRatio = element.naturalHeight / element.naturalWidth;
                    const imgHeight = imgWidth * aspectRatio;

                    checkPageBreak(imgHeight);
                    doc.addImage(imgData, 'JPEG', margin, yPosition, imgWidth, imgHeight);
                    yPosition += imgHeight + 5;
                } catch (error) {
                    console.error('Error adding image:', error);
                }
                continue;
            }

            // Default: extract text
            const text = getCleanText(element);
            if (text && text.trim()) {
                addWrappedText(text, fontSize.body);
                yPosition += 2;
            }
        }

        // Generate filename with timestamp
        const timestamp = new Date().toISOString().split('T')[0];
        const filename = `markdown-export-${timestamp}.pdf`;

        // Save the PDF
        doc.save(filename);

        console.log(`✓ PDF exported successfully: ${filename}`);

    } catch (error) {
        console.error('PDF Export Error:', error);
        // downloadAsPDF owns the button state and restores it in its finally block
        throw error;
    }
}

// ============================================================================
// EXPORT
// ============================================================================

window.downloadAsPDF = downloadAsPDF;

console.log('PDF Export module (Persian support) loaded');
console.log('Persian font path: fonts/Vazir.ttf');