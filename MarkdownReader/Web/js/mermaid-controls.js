/**
 * Mermaid Controls Module
 * Handles zoom, pan, and drag functionality for mermaid diagrams
 */

// Listeners belonging to the currently rendered document.
let interactionController = new AbortController();

function resetMermaidInteractions() {
    interactionController.abort();
    interactionController = new AbortController();
    stopAllRepeats();
}

function mermaidContent(id) {
    return document.getElementById(id)?.parentElement;
}

function zoomMermaid(id, direction) {
    const content = mermaidContent(id);
    if (content) zoomMermaidContent(content, direction);
}

function zoomMermaidContent(content, direction, pointer) {
    if (!content.offsetWidth || !content.offsetHeight) return;
    const viewport = content.parentElement;
    const position = viewport.getBoundingClientRect();
    const anchorX = pointer ? pointer.clientX - position.left - viewport.clientLeft : viewport.clientWidth / 2;
    const anchorY = pointer ? pointer.clientY - position.top - viewport.clientTop : viewport.clientHeight / 2;
    const relativeX = (viewport.scrollLeft + anchorX - content.offsetLeft) / content.offsetWidth;
    const relativeY = (viewport.scrollTop + anchorY - content.offsetTop) / content.offsetHeight;
    const current = Number(content.style.getPropertyValue('--mermaid-zoom') || 1);
    const step = direction === 'in' ? 0.12 : -0.12;
    const zoom = Math.max(0.35, Math.min(3, current + step));
    content.style.setProperty('--mermaid-zoom', zoom);
    viewport.scrollTo(
        content.offsetLeft + relativeX * content.offsetWidth - anchorX,
        content.offsetTop + relativeY * content.offsetHeight - anchorY
    );
}

function panMermaid(id, direction) {
    const viewport = mermaidContent(id)?.parentElement;
    const offsets = { up: [0, -50], down: [0, 50], left: [-50, 0], right: [50, 0] };
    viewport?.scrollBy(...offsets[direction]);
}

function resetMermaid(id) {
    const content = mermaidContent(id);
    if (!content) return;
    content.style.removeProperty('--mermaid-zoom');
    content.parentElement.scrollTo(0, 0);
}

// Repeatable button functionality
let repeatIntervals = {};

/** Stops every running repeat, whatever started it. */
function stopAllRepeats() {
    Object.keys(repeatIntervals).forEach(id => window.stopRepeat(id));
}

// The buttons stop on mouseup/mouseleave, but neither fires if the button is
// released outside the window or focus is lost mid-press — which would leave the
// interval zooming forever. These are the backstop.
document.addEventListener('mouseup', stopAllRepeats);
window.addEventListener('blur', stopAllRepeats);

window.startRepeat = function(fn, id, delay = 150) {
    fn();
    if (repeatIntervals[id]) {
        clearInterval(repeatIntervals[id]);
    }
    repeatIntervals[id] = setInterval(fn, delay);
};

window.stopRepeat = function(id) {
    if (repeatIntervals[id]) {
        clearInterval(repeatIntervals[id]);
        delete repeatIntervals[id];
    }
};

// Size percentage-width SVGs explicitly before the browser lays out the viewport.
function initializeMermaidViewport(container) {
    const svg = container.querySelector('svg');
    const width = svg?.viewBox.baseVal.width || svg?.width.baseVal.value;
    if (!Number.isFinite(width) || width <= 0) return;

    const content = container.parentElement;
    const viewport = content.parentElement;
    content.style.setProperty('--mermaid-width', width + 'px');
    const { signal } = interactionController;

    viewport.parentElement.addEventListener('wheel', event => {
        if (!event.ctrlKey || event.deltaY === 0) return;
        // Cancel WebView2's page zoom for wheel gestures over this diagram.
        event.preventDefault();
        zoomMermaidContent(content, event.deltaY < 0 ? 'in' : 'out', event);
    }, { passive: false, signal });

    let drag;
    viewport.addEventListener('mousedown', event => {
        if (event.button !== 0 || !content.contains(event.target) || event.target.closest('a')) return;
        if (viewport.scrollWidth <= viewport.clientWidth && viewport.scrollHeight <= viewport.clientHeight) return;
        drag = {
            x: event.clientX + viewport.scrollLeft,
            y: event.clientY + viewport.scrollTop
        };
        viewport.classList.add('is-dragging');
        event.preventDefault();
    }, { signal });
    document.addEventListener('mousemove', event => {
        if (drag) viewport.scrollTo(drag.x - event.clientX, drag.y - event.clientY);
    }, { signal });
    const stopDragging = () => {
        drag = null;
        viewport.classList.remove('is-dragging');
    };
    document.addEventListener('mouseup', stopDragging, { signal });
    window.addEventListener('blur', stopDragging, { signal });

    // Mouse buttons already trigger repeat on mousedown. Keyboard activation
    // produces a click without a mouse press.
    const buttons = viewport.previousElementSibling;
    buttons.addEventListener('click', event => {
        if (event.detail === 0 && event.target instanceof HTMLButtonElement &&
            !event.target.hasAttribute('onclick')) {
            event.target.dispatchEvent(new MouseEvent('mousedown'));
            event.target.dispatchEvent(new MouseEvent('mouseup'));
        }
    }, { signal });
}

window.zoomMermaid = zoomMermaid;
window.panMermaid = panMermaid;
window.resetMermaid = resetMermaid;
window.resetMermaidInteractions = resetMermaidInteractions;
