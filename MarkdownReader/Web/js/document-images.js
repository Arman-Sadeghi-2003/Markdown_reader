// Requests are scoped to the document and its current render. Switching
// documents or preview modes discards replies for the old DOM.
let imageDocumentId = null;
let nextImageRequestId = 0;
const pendingDocumentImages = new Map();
const imageHost = window.chrome?.webview;

function resetDocumentImages() {
    for (const request of pendingDocumentImages.values()) request.finish();
    pendingDocumentImages.clear();
}

async function waitForDocumentImages() {
    const requests = Array.from(pendingDocumentImages.values());
    if (!requests.length) return;
    let timer;
    try {
        await Promise.race([
            Promise.all(requests.map(request => request.ready)),
            new Promise(resolve => { timer = setTimeout(resolve, 8000); })
        ]);
    } finally {
        clearTimeout(timer);
    }
}

function showImageFallback(image) {
    const fallback = document.createElement('span');
    fallback.className = 'image-unavailable';
    const label = image.alt.trim();
    fallback.textContent = label ? `Image unavailable — ${label}` : 'Image unavailable';
    image.replaceWith(fallback);
}

function prepareDocumentImages(fragment) {
    // Use the sanitized src as the sole image source. Browser-selected
    // alternatives would otherwise resolve relative to the app's web folder.
    fragment.querySelectorAll('picture source[srcset]').forEach(source => source.removeAttribute('srcset'));
    const imagesByPath = new Map();
    for (const image of fragment.querySelectorAll('img')) {
        image.removeAttribute('srcset');
        const source = image.getAttribute('src')?.trim() ?? '';
        image.addEventListener('error', () => showImageFallback(image), { once: true });

        if (/^data:image\//i.test(source)) continue;
        image.removeAttribute('src');
        if (!imageHost || !imageDocumentId || !source || /^(?:[a-z][a-z\d+.-]*:|[/\\#?])/i.test(source)) {
            showImageFallback(image);
            continue;
        }

        if (!imagesByPath.has(source)) imagesByPath.set(source, []);
        imagesByPath.get(source).push(image);
    }

    for (const [path, images] of imagesByPath) {
        const id = ++nextImageRequestId;
        const request = { images };
        request.ready = new Promise(resolve => { request.finish = resolve; });
        pendingDocumentImages.set(id, request);
        imageHost.postMessage({ type: 'document-image', documentId: imageDocumentId, id, path });
    }
}

imageHost?.addEventListener('message', ({ data }) => {
    if (data?.type !== 'document-image' || data.documentId !== imageDocumentId) return;
    const request = pendingDocumentImages.get(data.id);
    if (!request) return;
    pendingDocumentImages.delete(data.id);

    for (const image of request.images) {
        if (data.dataUrl) image.src = data.dataUrl;
        else showImageFallback(image);
    }
    request.finish();
});
