/**
 * UI Controls Module
 * Handles user interface interactions, direction controls, and theme switching.
 */

let currentDirection = 'ltr';
let autoDetectEnabled = false;

/* -----------------------------
   Direction controls
------------------------------ */

function setDirection(direction) {
  const outputEl = document.getElementById('output');
  const langIndicator = document.getElementById('langIndicator');
  const buttons = document.querySelectorAll('.direction-toggle');

  buttons.forEach(btn => btn.classList.remove('active'));

  currentDirection = direction;
  autoDetectEnabled = direction === 'auto';

  if (direction === 'auto') {
    document.querySelector('.auto-btn')?.classList.add('active');

    const inputText = getMarkdownSource();
    const detectedDir = detectTextDirection(inputText);
    const detectedLang = getDetectedLanguage(inputText);

    outputEl.className = detectedDir;
    langIndicator.textContent = `Language: ${detectedLang} (Auto: ${detectedDir.toUpperCase()})`;

    // Nothing open yet — leave the empty state alone
    if (inputText.trim()) renderOutput();
    return;
  }

  outputEl.className = direction;

  if (direction === 'ltr') {
    document.querySelector('.ltr-btn')?.classList.add('active');
    langIndicator.textContent = 'Language: Manual LTR';
  } else {
    document.querySelector('.rtl-btn')?.classList.add('active');
    langIndicator.textContent = 'Language: Manual RTL';
  }
}

/* -----------------------------
   Copy buttons for code blocks
------------------------------ */

function addCopyButtonsTo(pre) {
  if (pre.querySelector('.copy-btn')) return;

  const btn = document.createElement('button');
  btn.className = 'copy-btn';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Copy code');
  btn.innerHTML = '<i class="fa-regular fa-copy"></i> Copy';

  const codeEl = pre.querySelector('code') || pre;

  btn.addEventListener('click', async () => {
    const text = codeEl.innerText;

    const resetBtn = () => {
      btn.innerHTML = '<i class="fa-regular fa-copy"></i> Copy';
      btn.style.background = 'rgba(255,255,255,0.06)';
      btn.style.borderColor = 'rgba(255,255,255,0.10)';
    };

    try {
      await navigator.clipboard.writeText(text);
      btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied';
      btn.style.background = 'rgba(76, 175, 80, 0.18)';
      btn.style.borderColor = 'rgba(76, 175, 80, 0.28)';
      setTimeout(resetBtn, 1200);
      return;
    } catch (_) {
      // fallback
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied';
        btn.style.background = 'rgba(76, 175, 80, 0.18)';
        btn.style.borderColor = 'rgba(76, 175, 80, 0.28)';
      } catch (__) {
        btn.innerHTML = '<i class="fa-solid fa-xmark"></i> Failed';
        btn.style.background = 'rgba(244, 67, 54, 0.18)';
        btn.style.borderColor = 'rgba(244, 67, 54, 0.28)';
      } finally {
        document.body.removeChild(ta);
        setTimeout(resetBtn, 1200);
      }
    }
  });

  pre.appendChild(btn);
}
