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
        render();
      });
    }
  });
})();

function createLCG(seed) {
  let s = seed;
  return function () {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const rng = createLCG(99);
const PTS = [];

// Generate Class A (20 points centered at (40, 60))
for (let i = 0; i < 20; i++) {
  const u = -28 + rng() * 56;
  const v = -6 + rng() * 12;
  const x = 40 + (u + v) / Math.SQRT2;
  const y = 60 + (u - v) / Math.SQRT2;
  PTS.push({ x, y, cls: 'A' });
}

// Generate Class B (20 points centered at (60, 40))
for (let i = 0; i < 20; i++) {
  const u = -28 + rng() * 56;
  const v = -6 + rng() * 12;
  const x = 60 + (u + v) / Math.SQRT2;
  const y = 40 + (u - v) / Math.SQRT2;
  PTS.push({ x, y, cls: 'B' });
}

// Total Centroid
const totalMean = {
  x: PTS.reduce((a, b) => a + b.x, 0) / 40,
  y: PTS.reduce((a, b) => a + b.y, 0) / 40
};

// Total Covariance (for PCA)
let cxx = 0, cyy = 0, cxy = 0;
PTS.forEach(p => {
  const dx = p.x - totalMean.x;
  const dy = p.y - totalMean.y;
  cxx += dx * dx; cyy += dy * dy; cxy += dx * dy;
});
cxx /= 39; cyy /= 39; cxy /= 39;

const trace = cxx + cyy;
const det = cxx * cyy - cxy * cxy;
const eigVal1 = (trace + Math.sqrt(trace * trace - 4 * det)) / 2;

const vx_pca = cxy;
const vy_pca = eigVal1 - cxx;
const len_pca = Math.hypot(vx_pca, vy_pca);
const pcaAxis = { x: vx_pca / len_pca, y: vy_pca / len_pca };

// Class Means
const meanA = {
  x: PTS.filter(p => p.cls === 'A').reduce((a, b) => a + b.x, 0) / 20,
  y: PTS.filter(p => p.cls === 'A').reduce((a, b) => a + b.y, 0) / 20
};
const meanB = {
  x: PTS.filter(p => p.cls === 'B').reduce((a, b) => a + b.x, 0) / 20,
  y: PTS.filter(p => p.cls === 'B').reduce((a, b) => a + b.y, 0) / 20
};

// Within-class scatter matrix Sw
let swxx = 0, swyy = 0, swxy = 0;
PTS.forEach(p => {
  const m = p.cls === 'A' ? meanA : meanB;
  const dx = p.x - m.x;
  const dy = p.y - m.y;
  swxx += dx * dx; swyy += dy * dy; swxy += dx * dy;
});

// Sw inverse * (meanB - meanA)
const detSw = swxx * swyy - swxy * swxy;
const invSw = [
  [swyy / detSw, -swxy / detSw],
  [-swxy / detSw, swxx / detSw]
];
const dMean = [meanB.x - meanA.x, meanB.y - meanA.y];
const ldaVecRaw = [
  invSw[0][0] * dMean[0] + invSw[0][1] * dMean[1],
  invSw[1][0] * dMean[0] + invSw[1][1] * dMean[1]
];
const len_lda = Math.hypot(ldaVecRaw[0], ldaVecRaw[1]);
const ldaAxis = { x: ldaVecRaw[0] / len_lda, y: ldaVecRaw[1] / len_lda };

let selectedAxis = 'PCA'; // 'PCA' or 'LDA'
let userHasInteracted = false;

function render() {
  const isPCA = selectedAxis === 'PCA';
  const axis = isPCA ? pcaAxis : ldaAxis;

  // Compute projections onto axis
  const projA = [], projB = [];
  PTS.forEach(p => {
    const val = (p.x - totalMean.x) * axis.x + (p.y - totalMean.y) * axis.y;
    if (p.cls === 'A') projA.push(val); else projB.push(val);
  });

  const meanProjA = projA.reduce((a, b) => a + b, 0) / 20;
  const meanProjB = projB.reduce((a, b) => a + b, 0) / 20;
  const threshold = (meanProjA + meanProjB) / 2;

  let misclassified = 0;
  projA.forEach(v => { if ((meanProjA > meanProjB ? v < threshold : v > threshold)) misclassified++; });
  projB.forEach(v => { if ((meanProjB > meanProjA ? v < threshold : v > threshold)) misclassified++; });

  const overlapPct = (misclassified / 40) * 100;

  document.getElementById('axisLabelReadout').textContent = isPCA ? "PCA Axis" : "LDA Axis";
  document.getElementById('overlapReadout').textContent = `${overlapPct.toFixed(0)}%`;
  document.getElementById('histTitle').textContent = isPCA ? "PCA Axis" : "LDA Axis";
  document.getElementById('toggleAxisBtn').textContent = isPCA ? "Show LDA projection" : "Show PCA projection";

  renderScatter();
  renderHistogram(projA, projB, threshold);
  updateExplainPanel(isPCA, overlapPct);
}

function renderScatter() {
  const svg = document.getElementById('scatterSvg');
  const width = 700, height = 280;
  const padL = 45, padR = 25, padT = 20, padB = 30;

  const getX = (x) => padL + (x / 100) * (width - padL - padR);
  const getY = (y) => padB + (1 - y / 100) * (height - padT - padB);

  const styles = getComputedStyle(document.documentElement);
  const cPrimary = styles.getPropertyValue('--primary').trim();
  const cActive = styles.getPropertyValue('--active').trim();
  const cCat1 = styles.getPropertyValue('--cat-1').trim();
  const cCat2 = styles.getPropertyValue('--cat-2').trim();
  const cBorder = styles.getPropertyValue('--border').trim();
  const cTextMuted = styles.getPropertyValue('--text-muted').trim();

  let html = '';

  // Grid
  for (let v = 20; v <= 80; v += 20) {
    const x = getX(v);
    const y = getY(v);
    html += `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="${cBorder}" stroke-dasharray="3 3" opacity="0.5"/>`;
    html += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${height - padB}" stroke="${cBorder}" stroke-dasharray="3 3" opacity="0.5"/>`;
    html += `<text x="${padL - 8}" y="${y + 4}" fill="${cTextMuted}" font-size="10" text-anchor="end">${v}</text>`;
    html += `<text x="${x}" y="${height - 8}" fill="${cTextMuted}" font-size="10" text-anchor="middle">${v}</text>`;
  }

  // PCA Axis line
  const pcaX1 = getX(totalMean.x - pcaAxis.x * 45);
  const pcaY1 = getY(totalMean.y - pcaAxis.y * 45);
  const pcaX2 = getX(totalMean.x + pcaAxis.x * 45);
  const pcaY2 = getY(totalMean.y + pcaAxis.y * 45);
  const strokeW_PCA = selectedAxis === 'PCA' ? 4 : 2;
  const opacity_PCA = selectedAxis === 'PCA' ? 1.0 : 0.4;
  html += `<line x1="${pcaX1}" y1="${pcaY1}" x2="${pcaX2}" y2="${pcaY2}" stroke="${cCat1}" stroke-width="${strokeW_PCA}" opacity="${opacity_PCA}"/>`;
  html += `<text x="${pcaX2 + 8}" y="${pcaY2}" fill="${cCat1}" font-weight="bold" font-size="12">PCA Axis</text>`;

  // LDA Axis line
  const ldaX1 = getX(totalMean.x - ldaAxis.x * 45);
  const ldaY1 = getY(totalMean.y - ldaAxis.y * 45);
  const ldaX2 = getX(totalMean.x + ldaAxis.x * 45);
  const ldaY2 = getY(totalMean.y + ldaAxis.y * 45);
  const strokeW_LDA = selectedAxis === 'LDA' ? 4 : 2;
  const opacity_LDA = selectedAxis === 'LDA' ? 1.0 : 0.4;
  html += `<line x1="${ldaX1}" y1="${ldaY1}" x2="${ldaX2}" y2="${ldaY2}" stroke="${cCat2}" stroke-width="${strokeW_LDA}" opacity="${opacity_LDA}"/>`;
  html += `<text x="${ldaX2 + 8}" y="${ldaY2}" fill="${cCat2}" font-weight="bold" font-size="12">LDA Axis</text>`;

  // Points
  PTS.forEach(p => {
    const cx = getX(p.x);
    const cy = getY(p.y);
    const color = p.cls === 'A' ? cPrimary : cActive;
    html += `<circle cx="${cx}" cy="${cy}" r="5" fill="${color}"/>`;
  });

  svg.innerHTML = html;
}

function renderHistogram(projA, projB, threshold) {
  const svg = document.getElementById('histSvg');
  const width = 700, height = 180;
  const padL = 45, padR = 25, padT = 20, padB = 30;

  const minProj = -40, maxProj = 40;
  const getX = (v) => padL + ((v - minProj) / (maxProj - minProj)) * (width - padL - padR);

  const numBins = 20;
  const binWidthVal = (maxProj - minProj) / numBins;
  const binsA = new Array(numBins).fill(0);
  const binsB = new Array(numBins).fill(0);

  projA.forEach(v => {
    const idx = Math.min(numBins - 1, Math.max(0, Math.floor((v - minProj) / binWidthVal)));
    binsA[idx]++;
  });
  projB.forEach(v => {
    const idx = Math.min(numBins - 1, Math.max(0, Math.floor((v - minProj) / binWidthVal)));
    binsB[idx]++;
  });

  const maxCount = 8;
  const getY = (c) => padB + (1 - c / maxCount) * (height - padT - padB);
  const zeroY = getY(0);

  const styles = getComputedStyle(document.documentElement);
  const cPrimary = styles.getPropertyValue('--primary').trim();
  const cActive = styles.getPropertyValue('--active').trim();
  const cBorder = styles.getPropertyValue('--border').trim();
  const cTextMuted = styles.getPropertyValue('--text-muted').trim();
  const cDanger = styles.getPropertyValue('--danger').trim();

  let html = '';

  html += `<line x1="${padL}" y1="${zeroY}" x2="${width - padR}" y2="${zeroY}" stroke="${cBorder}" stroke-width="1.5"/>`;

  // Decision boundary line
  const threshX = getX(threshold);
  html += `<line x1="${threshX}" y1="${padT}" x2="${threshX}" y2="${zeroY}" stroke="${cDanger}" stroke-width="2" stroke-dasharray="4 4"/>`;
  html += `<text x="${threshX}" y="${padT - 4}" fill="${cDanger}" font-size="11" font-weight="bold" text-anchor="middle">Cut</text>`;

  const bW = (width - padL - padR) / numBins;

  for (let b = 0; b < numBins; b++) {
    const x = padL + b * bW;
    const cA = binsA[b];
    const cB = binsB[b];

    if (cA > 0) {
      const hA = Math.abs(getY(cA) - zeroY);
      html += `<rect x="${x + 1}" y="${zeroY - hA}" width="${bW / 2 - 1}" height="${hA}" fill="${cPrimary}" opacity="0.8" rx="1"/>`;
    }
    if (cB > 0) {
      const hB = Math.abs(getY(cB) - zeroY);
      html += `<rect x="${x + bW / 2}" y="${zeroY - hB}" width="${bW / 2 - 1}" height="${hB}" fill="${cActive}" opacity="0.8" rx="1"/>`;
    }
  }

  svg.innerHTML = html;
}

function updateExplainPanel(isPCA, overlapPct) {
  const panel = document.getElementById('explainPanel');
  if (isPCA) {
    panel.innerHTML = `<span class="step-label">PCA Axis selected:</span> Class overlap = <strong>${overlapPct.toFixed(0)}%</strong>. PCA chose the (1,1) direction to capture maximum overall spread, which severely blends Class A and Class B together when projected.`;
  } else {
    panel.innerHTML = `<span class="step-label">LDA Axis selected:</span> Class overlap = <strong>${overlapPct.toFixed(0)}%</strong>. LDA chose the (1,-1) anti-diagonal direction to maximize between-class gap over within-class spread, resulting in clean class separation.`;
  }
}

function revealCaption() {
  if (!userHasInteracted) {
    userHasInteracted = true;
    document.getElementById('caption').classList.add('visible');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  render();

  document.getElementById('toggleAxisBtn').addEventListener('click', () => {
    revealCaption();
    selectedAxis = (selectedAxis === 'PCA') ? 'LDA' : 'PCA';
    render();
  });
});
