const priorityLevels = new Map([
    ['low', 1], ['medium', 2], ['high', 3], ['very high', 4], ['critical', 5]
]);
const prioritySegmentCount = priorityLevels.size;
const milestoneId = /^M(\d{1,4})$/i;

function isBlockText(value) {
    return typeof value === 'string' && value.trim().length > 0;
}

function readStructuredBlock(kind, text) {
    let rows;
    try {
        rows = JSON.parse(text);
    } catch {
        return null;
    }

    if (!Array.isArray(rows) || !rows.length) return null;
    const seen = new Set();
    for (const row of rows) {
        if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
        const key = kind === 'priority-bars' ? row.label : row.id;
        if (!isBlockText(key)) return null;
        const normalized = key.trim().toLowerCase();
        if (seen.has(normalized)) return null;
        seen.add(normalized);

        if (kind === 'priority-bars') {
            if (!isBlockText(row.rating) || !Number.isInteger(row.level) ||
                row.level < 1 || row.level > prioritySegmentCount) return null;
        } else if (!isBlockText(row.title) || !isBlockText(row.description)) {
            return null;
        }
    }
    return rows;
}

function readFlattenedBlock(kind, entries) {
    const isSentence = text => /[.!?。؟]$/.test(text);
    const isShortLabel = text => text.length <= 120 && /\p{L}/u.test(text);
    const rows = [];
    let offset = 0;

    // Introductory sentences stay outside the inferred block. In a rating
    // chart, the next line also lets a label end with punctuation.
    while (offset < entries.length && isSentence(entries[offset].text) &&
        !(kind === 'priority-bars' && priorityLevels.has(entries[offset + 1]?.text.toLowerCase()))) {
        offset++;
    }
    const first = offset;

    if (kind === 'priority-bars') {
        const labels = new Set();
        while (offset + 1 < entries.length) {
            const label = entries[offset].text;
            const rating = entries[offset + 1].text;
            const level = priorityLevels.get(rating.toLowerCase());
            if (!level || !isShortLabel(label) || priorityLevels.has(label.toLowerCase())) break;
            if (labels.has(label.toLowerCase())) return null;
            labels.add(label.toLowerCase());
            rows.push({ label, rating, level });
            offset += 2;
        }
        if (entries.slice(offset).some(entry => priorityLevels.has(entry.text.toLowerCase()))) return null;
    } else {
        let previousNumber;
        while (offset < entries.length) {
            const id = entries[offset].text;
            const match = milestoneId.exec(id);
            if (!match) break;
            const title = entries[offset + 1]?.text;
            const description = entries[offset + 2]?.text;
            const number = Number(match[1]);
            if (!title || !description || !isShortLabel(title) ||
                milestoneId.test(title) || milestoneId.test(description) ||
                (previousNumber !== undefined && number !== previousNumber + 1)) return null;

            rows.push({ id, title, description });
            previousNumber = number;
            offset += 3;
        }
        if (entries.slice(offset).some(entry => milestoneId.test(entry.text))) return null;
    }

    // A heading, caption or section boundary can end a block. A dangling
    // label or field makes the whole group ambiguous.
    if (rows.length < 2 || (offset < entries.length && !isSentence(entries[offset].text))) return null;
    return { first: entries[first].index, last: entries[offset - 1].index, rows };
}

function renderStructuredBlocks(output) {
    const fences = output.querySelectorAll('pre > code.language-priority-bars, pre > code.language-roadmap');
    for (const fence of fences) {
        const priority = fence.classList.contains('language-priority-bars');
        const kind = priority ? 'priority-bars' : 'roadmap';
        const rows = readStructuredBlock(kind, fence.textContent);
        if (!rows) continue;

        const list = document.createElement('ul');
        list.className = `structured-block ${kind}`;
        list.setAttribute('role', 'list');
        for (const row of rows) {
            const item = document.createElement('li');
            if (priority) {
                const heading = document.createElement('div');
                heading.className = 'priority-labels';
                const label = document.createElement('strong');
                label.textContent = row.label;
                const rating = document.createElement('span');
                rating.textContent = row.rating;
                heading.append(label, ' ', rating);

                const track = document.createElement('div');
                track.className = 'priority-track';
                track.dataset.level = row.level;
                track.setAttribute('aria-hidden', 'true');
                for (let segment = 1; segment <= prioritySegmentCount; segment++) {
                    const bar = document.createElement('span');
                    if (segment <= row.level) bar.className = 'filled';
                    track.appendChild(bar);
                }
                item.append(heading, track);
            } else {
                const id = document.createElement('span');
                id.className = 'milestone-id';
                id.textContent = row.id;
                const details = document.createElement('div');
                const title = document.createElement('strong');
                title.textContent = row.title;
                const description = document.createElement('span');
                description.className = 'milestone-description';
                description.textContent = row.description;
                details.append(title, ' ', description);
                item.append(id, ' ', details);
            }
            list.appendChild(item);
        }
        fence.parentElement.replaceWith(list);
    }
}
