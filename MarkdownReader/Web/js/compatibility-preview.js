/**
 * Remove the leading stylesheet left by a flattened Mermaid export. Only
 * consume complete rules scoped to that generated ID and its known keyframes.
 */
function stripExportedDiagramStyles(line) {
    const diagramId = /^#chatgpt-mermaid-[\w-]+(?=\s*\{)/.exec(line)?.[0];
    if (!diagramId) return line;

    const cssTokens = /\/\*.*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\\.|[{}]/g;
    let end = 0;
    while (end < line.length) {
        const start = end + /^\s*/.exec(line.slice(end))[0].length;
        const openingBrace = line.indexOf('{', start);
        if (openingBrace === -1) break;

        const selector = line.slice(start, openingBrace).trim();
        const scoped = selector.split(',').every(part => {
            const trimmed = part.trim();
            return trimmed.startsWith(diagramId) && !/^[\w-]/.test(trimmed.slice(diagramId.length));
        });
        if (!scoped && !/^@keyframes\s+(?:edge-animation-frame|dash)$/.test(selector)) break;

        cssTokens.lastIndex = openingBrace + 1;
        let depth = 1;
        let token;
        while ((token = cssTokens.exec(line)) !== null) {
            if (token[0] === '{') depth++;
            if (token[0] === '}') depth--;
            if (depth === 0) {
                end = cssTokens.lastIndex;
                break;
            }
        }
        if (depth !== 0) break;
    }

    return line.slice(end);
}

/**
 * Infer headings from sequences in prose. Marked can absorb flattened headings
 * and unindented paragraphs into an ordered list, so inspect those items too.
 */
function prepareCompatibilityMarkdown(markdown) {
    const source = markdown.replace(/\r\n?/g, '\n');
    const tokens = marked.lexer(source);
    if (tokens.map(token => token.raw).join('') !== source) {
        return { markdown: source, flattenedExport: false };
    }

    const lines = source.split('\n');
    const sections = [];
    const headings = new Map();
    const proseLines = new Set();
    const numberedLayouts = new Set();
    let hasExportedStyles = false;
    let lineIndex = 0;

    function scanProse(raw, startLine, requireImmediateBody) {
        raw.split('\n').forEach((line, offset) => {
            const index = startLine + offset;
            if (!line || lines[index] !== line) return;
            proseLines.add(index);
            lines[index] = stripExportedDiagramStyles(line);
            if (lines[index] !== line) hasExportedStyles = true;

            const heading = /^(\d{1,2}(?:\.\d{1,2})+\.?|\d{1,2}\.)[ \t]+(\S.{0,99})$/u.exec(line.trimEnd());
            if (!heading || !/\p{L}/u.test(heading[2])) return;
            const numbers = heading[1].match(/\d+/g).map(Number);
            const section = { index, numbers, title: heading[2] };
            headings.set(index, section);
            if (/[.!;]$/.test(heading[2])) return;

            let body = index + 1;
            if (!requireImmediateBody) {
                while (body < lines.length && !lines[body].trim()) body++;
            }
            if (!/^\p{L}/u.test(lines[body] ?? '')) return;

            sections.push(section);
        });
    }

    for (const token of tokens) {
        if (token.type === 'heading') {
            headings.set(lineIndex, { index: lineIndex, title: token.text });
        }
        if (token.type === 'paragraph' || token.type === 'text') {
            scanProse(token.raw, lineIndex, false);
        }
        if (token.type === 'list' && token.ordered &&
            token.items.map(item => item.raw).join('') === token.raw) {
            let itemLine = lineIndex;
            for (const item of token.items) {
                if (!item.task && item.tokens.every(part => part.type === 'text' || part.type === 'space')) {
                    scanProse(item.raw, itemLine, token.items.length > 1);
                }
                itemLine += item.raw.split('\n').length - 1;
            }
        }
        lineIndex += token.raw.split('\n').length - 1;
    }

    const confirmed = new Set();
    const groups = new Map();
    for (const section of sections) {
        const parent = section.numbers.slice(0, -1).join('.');
        const number = section.numbers.at(-1);
        const run = groups.get(parent) ?? [];
        if (run.at(-1)?.numbers.at(-1) !== number - 1) run.length = 0;
        run.push(section);
        groups.set(parent, run);

        const minimum = parent ? 2 : 3;
        if (run.length === minimum) run.forEach(entry => confirmed.add(entry));
        if (run.length > minimum) confirmed.add(section);
    }

    for (const heading of headings.values()) {
        let kind;
        if (/\broadmap\b/i.test(heading.title)) kind = 'roadmap';
        else if (/\bpriorit(?:y|ies)\b/i.test(heading.title)) kind = 'priority-bars';
        else continue;

        const entries = [];
        for (let index = heading.index + 1; index < lines.length; index++) {
            const text = lines[index].trim();
            if (!text) continue;
            if (headings.has(index) || !proseLines.has(index)) break;
            entries.push({ index, text });
        }

        const block = readFlattenedBlock(kind, entries);
        if (!block) continue;
        if (heading.numbers) {
            confirmed.add(heading);
            numberedLayouts.add(kind);
        }
        lines.fill('', block.first, block.last + 1);
        // Use the same literal-data renderer as explicitly authored blocks.
        lines[block.first] = `\n\n\`\`\`${kind}\n${JSON.stringify(block.rows)}\n\`\`\`\n\n`;
    }

    for (const { index, numbers } of confirmed) {
        const marker = '#'.repeat(Math.min(numbers.length + 1, 6));
        lines[index] = `\n\n${marker} ${lines[index]}\n\n`;
    }

    return {
        markdown: lines.join('\n'),
        flattenedExport: (hasExportedStyles && confirmed.size >= 2) ||
            (numberedLayouts.has('priority-bars') && numberedLayouts.has('roadmap'))
    };
}
