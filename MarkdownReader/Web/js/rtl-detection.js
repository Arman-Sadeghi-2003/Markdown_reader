/**
 * RTL Detection Module
 * Handles detection of Right-to-Left languages and text direction
 */

// Script ranges. The Arabic range already covers Persian, Urdu, Kurdish and Sindhi —
// they share one script, so counting them separately would count the same character
// several times and skew the direction decision.
const RTL_SCRIPTS = {
  arabic: /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/g,
  hebrew: /[֐-׿יִ-ﭏ]/g
};

// Every RTL character, counted exactly once
const RTL_ALL = /[֐-׿؀-ۿݐ-ݿࢠ-ࣿיִ-﷿ﹰ-﻿]/g;

// Letters unique to Persian within the Arabic script. Used only to name the language
// for the indicator, never to decide direction.
const PERSIAN_LETTERS = /[کگیپچژ]/g;

/**
 * Detects the text direction based on character analysis
 * @param {string} text
 * @returns {'rtl'|'ltr'}
 */
function detectTextDirection(text) {
  if (!text) return 'ltr';

  const rtlMatches = (text.match(RTL_ALL) || []).length;
  const ltrMatches = (text.match(/[a-zA-ZÀ-ɏ]/g) || []).length;

  // Require a minimum amount of RTL chars to avoid flipping on short tokens
  if (rtlMatches > ltrMatches && rtlMatches >= 10) return 'rtl';
  return 'ltr';
}

/**
 * Detects the language family of the text
 * @param {string} text
 * @returns {string}
 */
function getDetectedLanguage(text) {
  if (!text) return 'Unknown';

  const rtlCount = (text.match(RTL_ALL) || []).length;
  const latinCount = (text.match(/[a-zA-ZÀ-ɏ]/g) || []).length;

  // Report whichever script actually dominates, so the label agrees with the
  // direction shown next to it.
  if (rtlCount > latinCount) {
    // Persian-specific letters first: Persian is written in the Arabic script, so
    // the broader Arabic test would otherwise swallow it.
    if ((text.match(PERSIAN_LETTERS) || []).length) return 'Persian/Farsi';
    if ((text.match(RTL_SCRIPTS.hebrew) || []).length) return 'Hebrew';
    if ((text.match(RTL_SCRIPTS.arabic) || []).length) return 'Arabic';
  }

  if (latinCount) return 'Latin-based (EN/ES/FR/etc.)';
  if (rtlCount) return 'Arabic';

  return 'Mixed/Unknown';
}
