/**
 * Configuration File
 * Contains initialization and configuration for external libraries
 */

// Marked: better Markdown parsing
marked.setOptions({
  breaks: true,
  gfm: true
});

/**
 * marked dropped built-in heading ids in v13, so in-document links like
 * [see below](#some-heading) had nothing to point at. This puts GitHub-style
 * slugs back, with a numeric suffix when a title repeats.
 */
const headingSlugs = new Map();

function slugify(text) {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[\s‌]+/g, '-')       // spaces and ZWNJ (common in Persian)
    .replace(/[^\p{Letter}\p{Number}_-]+/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  const slug = base || 'section';
  const seen = headingSlugs.get(slug) ?? 0;
  headingSlugs.set(slug, seen + 1);

  return seen ? `${slug}-${seen}` : slug;
}

marked.use({
  hooks: {
    // Each document starts with a clean slate of heading ids
    preprocess(markdown) {
      headingSlugs.clear();
      return markdown;
    }
  },
  renderer: {
    heading({ tokens, depth }) {
      const text = this.parser.parseInline(tokens);
      const id = slugify(this.parser.parseInline(tokens, this.parser.textRenderer));
      return `<h${depth} id="${id}">${text}</h${depth}>\n`;
    }
  }
});

// Mermaid theme helper (reads CSS variables so diagrams match the active theme)
function applyMermaidThemeFromCSS() {
  const cs = getComputedStyle(document.documentElement);

  const primary = cs.getPropertyValue('--primary').trim() || '#4cafef';
  const text = cs.getPropertyValue('--text-color').trim() || '#333';
  const border = cs.getPropertyValue('--border-color').trim() || '#e5e7eb';
  const card = cs.getPropertyValue('--card-bg').trim() || '#ffffff';

  // Mermaid v10+: "base" + themeVariables is a good approach for custom themes.
  mermaid.initialize({
    startOnLoad: false,
    theme: 'base',
    securityLevel: 'strict',
    themeVariables: {
      primaryColor: primary,
      primaryTextColor: text,
      primaryBorderColor: primary,
      lineColor: primary,
      textColor: text,
      mainBkg: card,
      nodeBorder: border,
      fontFamily: '"Segoe UI", Tahoma, sans-serif'
    }
  });
}

window.applyMermaidThemeFromCSS = applyMermaidThemeFromCSS;

// Initial initialize
applyMermaidThemeFromCSS();
