(function () {
  const root = document.documentElement;
  const stored = localStorage.getItem('theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initial = stored || (prefersDark ? 'dark' : 'light');
  root.setAttribute('data-theme', initial);

  window.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('themeToggle');
    const sun = document.getElementById('themeIconSun');
    const moon = document.getElementById('themeIconMoon');
    function syncIcon(theme) {
      if (sun && moon) {
        sun.style.display = theme === 'dark' ? 'none' : 'block';
        moon.style.display = theme === 'dark' ? 'block' : 'none';
      }
    }
    syncIcon(initial);
    if (btn) {
      btn.addEventListener('click', () => {
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        localStorage.setItem('theme', next);
        syncIcon(next);
      });
    }
  });
})();

const MODULES = [
  { id: 74, slug: "module-74-trend-extraction", title: "Trend Extraction", tier: "Advanced", tag: "AI/ML", deepens: "Module 57" },
  { id: 75, slug: "module-75-seasonality-detection", title: "Seasonality Detection", tier: "Advanced", tag: "AI/ML", deepens: "Module 57" },
  { id: 76, slug: "module-76-residual-anomaly-detection", title: "Residual & Anomaly Detection", tier: "Advanced", tag: "AI/ML", deepens: "Module 57" },
  { id: 77, slug: "module-77-autocorrelation-acf-pacf", title: "Autocorrelation (ACF/PACF)", tier: "Advanced", tag: "AI/ML", deepens: "Module 57" },
  { id: 78, slug: "module-78-pca-deep-dive", title: "PCA Deep Dive", tier: "Advanced", tag: "AI/ML", deepens: "Module 56" },
  { id: 79, slug: "module-79-lda-deep-dive", title: "LDA Deep Dive", tier: "Advanced", tag: "AI/ML", deepens: "Module 56" }
];

let activePreviewModule = null;
let currentPreviewMode = 'desktop'; // 'desktop' or 'mobile'

function renderCards(filterText = '') {
  const grid = document.getElementById('cardGrid');
  const term = filterText.toLowerCase().trim();
  const filtered = MODULES.filter(m => m.title.toLowerCase().includes(term) || m.slug.toLowerCase().includes(term) || m.id.toString().includes(term));

  if (filtered.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1; padding:30px; text-align:center; color:var(--text-muted);">No modules match "${filterText}"</div>`;
    return;
  }

  let html = '';
  filtered.forEach(m => {
    html += `
      <div class="module-card">
        <div class="card-top">
          <div class="card-number">Module ${m.id}</div>
          <h3 class="card-title">${m.title}</h3>
          <div class="badge-row">
            <span class="badge">${m.tier}</span>
            <span class="badge">${m.tag}</span>
          </div>
          <div class="deepens-note">Deepens ${m.deepens}</div>
        </div>
        <div class="card-actions">
          <button class="btn-card-preview" data-id="${m.id}">Preview</button>
          <a class="btn-card-open" href="../${m.slug}/index.html" target="_blank" rel="noopener">Open ↗</a>
        </div>
      </div>
    `;
  });

  grid.innerHTML = html;

  grid.querySelectorAll('.btn-card-preview').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = parseInt(e.currentTarget.getAttribute('data-id'), 10);
      const mod = MODULES.find(m => m.id === id);
      if (mod) openPreview(mod);
    });
  });
}

function openPreview(moduleObj) {
  activePreviewModule = moduleObj;
  currentPreviewMode = 'desktop';

  document.getElementById('previewTitle').textContent = `Module ${moduleObj.id} — ${moduleObj.title}`;
  document.getElementById('btnDesktopView').classList.add('active');
  document.getElementById('btnMobileView').classList.remove('active');

  updateIframeSrc();

  document.getElementById('previewModal').classList.add('open');
}

function updateIframeSrc() {
  if (!activePreviewModule) return;
  const iframe = document.getElementById('previewIframe');
  const isMobile = currentPreviewMode === 'mobile';

  const src = isMobile
    ? `../${activePreviewModule.slug}/mobile/index.html`
    : `../${activePreviewModule.slug}/index.html`;

  iframe.src = src;
  if (isMobile) {
    iframe.classList.add('mobile-view');
  } else {
    iframe.classList.remove('mobile-view');
  }
}

function closePreview() {
  const modal = document.getElementById('previewModal');
  const iframe = document.getElementById('previewIframe');
  modal.classList.remove('open');
  iframe.src = 'about:blank'; // Clear iframe to stop background scripts
  activePreviewModule = null;
}

document.addEventListener('DOMContentLoaded', () => {
  renderCards();

  document.getElementById('searchInput').addEventListener('input', (e) => {
    renderCards(e.target.value);
  });

  document.getElementById('btnClosePreview').addEventListener('click', closePreview);
  document.getElementById('previewBackdrop').addEventListener('click', closePreview);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activePreviewModule) {
      closePreview();
    }
  });

  document.getElementById('btnDesktopView').addEventListener('click', () => {
    if (currentPreviewMode !== 'desktop') {
      currentPreviewMode = 'desktop';
      document.getElementById('btnDesktopView').classList.add('active');
      document.getElementById('btnMobileView').classList.remove('active');
      updateIframeSrc();
    }
  });

  document.getElementById('btnMobileView').addEventListener('click', () => {
    if (currentPreviewMode !== 'mobile') {
      currentPreviewMode = 'mobile';
      document.getElementById('btnMobileView').classList.add('active');
      document.getElementById('btnDesktopView').classList.remove('active');
      updateIframeSrc();
    }
  });
});
