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
        renderStage();
      });
    }
  });
})();

// Seeded PRNG
function createLCG(seed) {
  let s = seed;
  return function () {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

// 2D Dataset (7 points)
const PTS_2D = [
  { x: 2, y: 3 }, { x: 3, y: 4 }, { x: 4, y: 4 },
  { x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 5 }, { x: 7, y: 6 }
];

// Compute 2D PCA
const mean2D = {
  x: PTS_2D.reduce((a, b) => a + b.x, 0) / PTS_2D.length,
  y: PTS_2D.reduce((a, b) => a + b.y, 0) / PTS_2D.length
};
let cxx2 = 0, cyy2 = 0, cxy2 = 0;
PTS_2D.forEach(p => {
  const dx = p.x - mean2D.x;
  const dy = p.y - mean2D.y;
  cxx2 += dx * dx;
  cyy2 += dy * dy;
  cxy2 += dx * dy;
});
cxx2 /= (PTS_2D.length - 1);
cyy2 /= (PTS_2D.length - 1);
cxy2 /= (PTS_2D.length - 1);

const trace2 = cxx2 + cyy2;
const det2 = cxx2 * cyy2 - cxy2 * cxy2;
const eigVal2_1 = (trace2 + Math.sqrt(trace2 * trace2 - 4 * det2)) / 2;
const eigVal2_2 = (trace2 - Math.sqrt(trace2 * trace2 - 4 * det2)) / 2;

function getEigVec2D(val) {
  const vx = cxy2;
  const vy = val - cxx2;
  const len = Math.hypot(vx, vy);
  return { x: vx / len, y: vy / len };
}

const pc1_2D = getEigVec2D(eigVal2_1);
const pc2_2D = { x: -pc1_2D.y, y: pc1_2D.x };

// 3D Dataset (60 points, seed = 7)
const rng = createLCG(7);
const PTS_3D = [];
for (let i = 0; i < 60; i++) {
  const b = -10 + rng() * 20;
  const jx = -1.5 + rng() * 3;
  const jy = -2 + rng() * 4;
  const jz = -3 + rng() * 6;
  PTS_3D.push({ x: b + jx, y: 0.8 * b + jy, z: 0.3 * b + jz });
}

// Compute 3D PCA via Jacobi algorithm
const mean3D = {
  x: PTS_3D.reduce((a, b) => a + b.x, 0) / 60,
  y: PTS_3D.reduce((a, b) => a + b.y, 0) / 60,
  z: PTS_3D.reduce((a, b) => a + b.z, 0) / 60
};

let cov3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
PTS_3D.forEach(p => {
  const dx = p.x - mean3D.x;
  const dy = p.y - mean3D.y;
  const dz = p.z - mean3D.z;
  const d = [dx, dy, dz];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      cov3[r][c] += d[r] * d[c];
    }
  }
});
for (let r = 0; r < 3; r++) {
  for (let c = 0; c < 3; c++) {
    cov3[r][c] /= 59;
  }
}

// Jacobi algorithm for 3x3 symmetric matrix
function jacobi3x3(A) {
  let V = [[1,0,0],[0,1,0],[0,0,1]];
  let D = A.map(row => [...row]);

  for (let iter = 0; iter < 50; iter++) {
    let p = 0, q = 1;
    let maxVal = Math.abs(D[0][1]);
    if (Math.abs(D[0][2]) > maxVal) { p = 0; q = 2; maxVal = Math.abs(D[0][2]); }
    if (Math.abs(D[1][2]) > maxVal) { p = 1; q = 2; maxVal = Math.abs(D[1][2]); }

    if (maxVal < 1e-10) break;

    const app = D[p][p], aqq = D[q][q], apq = D[p][q];
    const phi = 0.5 * Math.atan2(2 * apq, aqq - app);
    const c = Math.cos(phi), s = Math.sin(phi);

    let J = [[1,0,0],[0,1,0],[0,0,1]];
    J[p][p] = c; J[p][q] = s;
    J[q][p] = -s; J[q][q] = c;

    // Update D = J^T D J
    const newD = Array.from({length:3}, () => [0,0,0]);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < 3; k++) {
          for (let l = 0; l < 3; l++) {
            newD[i][j] += J[k][i] * D[k][l] * J[l][j];
          }
        }
      }
    }
    D = newD;

    // Update V = V J
    const newV = Array.from({length:3}, () => [0,0,0]);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < 3; k++) {
          newV[i][j] += V[i][k] * J[k][j];
        }
      }
    }
    V = newV;
  }

  const eig = [
    { val: D[0][0], vec: [V[0][0], V[1][0], V[2][0]] },
    { val: D[1][1], vec: [V[0][1], V[1][1], V[2][1]] },
    { val: D[2][2], vec: [V[0][2], V[1][2], V[2][2]] }
  ];
  eig.sort((a, b) => b.val - a.val);
  return eig;
}

const eig3D = jacobi3x3(cov3);
const sumEig3D = eig3D[0].val + eig3D[1].val + eig3D[2].val;
const varExp3D = eig3D.map(e => (e.val / sumEig3D) * 100);

// Projected points for 3D dataset onto PC1-PC2
const projected3D = PTS_3D.map(p => {
  const dx = p.x - mean3D.x;
  const dy = p.y - mean3D.y;
  const dz = p.z - mean3D.z;
  const vec = [dx, dy, dz];
  const pc1 = vec[0]*eig3D[0].vec[0] + vec[1]*eig3D[0].vec[1] + vec[2]*eig3D[0].vec[2];
  const pc2 = vec[0]*eig3D[1].vec[0] + vec[1]*eig3D[1].vec[1] + vec[2]*eig3D[1].vec[2];
  const pc3 = vec[0]*eig3D[2].vec[0] + vec[1]*eig3D[2].vec[1] + vec[2]*eig3D[2].vec[2];
  return { pc1, pc2, pc3 };
});

// App State
let currentStage = 0;
let autoPlayInterval = null;
let userHasInteracted = false;

const EXPLANATIONS = [
  "Stage 0 — Original 2D data: 7 points plotted on standard x/y axes. No principal components computed yet.",
  "Stage 1 — Principal directions: PC1 (teal) aligns with maximum variance direction. PC2 (coral) is orthogonal to PC1.",
  "Stage 2 — Rotated output: The 7 points re-projected into PC1–PC2 coordinate system, un-correlating the variables.",
  "Stage 3 — 3D cloud: 60 points in 3D space shown as x-y and x-z orthographic projections, with dominant PC1 vector overlaid.",
  "Stage 4 — Projected onto PC1-PC2: Dimensionality reduction from 3D to 2D by discarding PC3.",
  `Stage 5 — Variance explained: PC1 accounts for ${varExp3D[0].toFixed(1)}% of total variance, PC2 for ${varExp3D[1].toFixed(1)}%, and PC3 for ${varExp3D[2].toFixed(1)}%.`
];

const LEGENDS = [
  [], // stage 0
  [
    { class: 'pc1', label: 'PC1 direction (Teal)' },
    { class: 'pc2', label: 'PC2 direction (Coral)' },
    { class: 'point', label: 'Original 2D point' }
  ],
  [
    { class: 'pc1', label: 'PC1 axis' },
    { class: 'pc2', label: 'PC2 axis' }
  ],
  [
    { class: 'point', label: '3D Data point' },
    { class: 'pc1', label: 'PC1 vector direction' }
  ],
  [
    { class: 'pc1', label: 'PC1 axis' },
    { class: 'pc2', label: 'PC2 axis' }
  ],
  [
    { class: 'pc1', label: `PC1 strip (${varExp3D[0].toFixed(1)}%)` },
    { class: 'pc2', label: `PC2 strip (${varExp3D[1].toFixed(1)}%)` },
    { class: 'pc3', label: `PC3 strip (${varExp3D[2].toFixed(1)}%)` }
  ]
];

function setStage(stage) {
  stopAutoPlay();
  currentStage = Math.max(0, Math.min(5, stage));
  renderStage();
}

function stopAutoPlay() {
  if (autoPlayInterval) {
    clearInterval(autoPlayInterval);
    autoPlayInterval = null;
    document.getElementById('runBtn').textContent = "Run (auto-play)";
  }
}

function startAutoPlay() {
  if (autoPlayInterval) {
    stopAutoPlay();
    return;
  }
  document.getElementById('runBtn').textContent = "Pause";
  autoPlayInterval = setInterval(() => {
    if (currentStage >= 5) {
      stopAutoPlay();
    } else {
      currentStage++;
      renderStage();
    }
  }, 900);
}

function renderStage() {
  // Update stage nav buttons
  for (let s = 0; s <= 5; s++) {
    const btn = document.getElementById(`s${s}`);
    if (btn) {
      btn.classList.remove('current', 'completed');
      if (s === currentStage) btn.classList.add('current');
      else if (s < currentStage) btn.classList.add('completed');
    }
  }

  document.getElementById('scrubber').value = currentStage;
  document.getElementById('stageReadout').textContent = `${currentStage + 1} / 6`;
  document.getElementById('explainPanel').textContent = EXPLANATIONS[currentStage];

  renderLegend();
  renderSvg();
}

function renderLegend() {
  const legendBox = document.getElementById('legend');
  const items = LEGENDS[currentStage];
  if (!items || items.length === 0) {
    legendBox.style.display = 'none';
    legendBox.innerHTML = '';
  } else {
    legendBox.style.display = 'flex';
    let html = '';
    items.forEach(it => {
      html += `<div class="legend-item"><span class="legend-swatch ${it.class}"></span> ${it.label}</div>`;
    });
    legendBox.innerHTML = html;
  }
}

function renderSvg() {
  const svg = document.getElementById('stageSvg');
  const width = 700, height = 320;
  const styles = getComputedStyle(document.documentElement);
  const cPrimary = styles.getPropertyValue('--primary').trim();
  const cCat1 = styles.getPropertyValue('--cat-1').trim();
  const cCat2 = styles.getPropertyValue('--cat-2').trim();
  const cCat3 = styles.getPropertyValue('--cat-3').trim();
  const cBorder = styles.getPropertyValue('--border').trim();
  const cTextMuted = styles.getPropertyValue('--text-muted').trim();
  const cText = styles.getPropertyValue('--text').trim();

  let html = '';

  if (currentStage === 0 || currentStage === 1) {
    // 2D plot of original 7 points
    const padL = 60, padR = 40, padT = 30, padB = 40;
    const getX = (x) => padL + (x / 9) * (width - padL - padR);
    const getY = (y) => padB + (1 - y / 8) * (height - padT - padB);

    // Axes
    html += `<line x1="${padL}" y1="${getY(0)}" x2="${width - padR}" y2="${getY(0)}" stroke="${cBorder}" stroke-width="1.5"/>`;
    html += `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${getY(0)}" stroke="${cBorder}" stroke-width="1.5"/>`;
    html += `<text x="${width - padR + 10}" y="${getY(0) + 4}" fill="${cTextMuted}" font-size="12">x</text>`;
    html += `<text x="${padL - 4}" y="${padT - 10}" fill="${cTextMuted}" font-size="12">y</text>`;

    // Grid
    for (let x = 2; x <= 8; x += 2) {
      const gx = getX(x);
      html += `<line x1="${gx}" y1="${padT}" x2="${gx}" y2="${getY(0)}" stroke="${cBorder}" stroke-dasharray="3 3" opacity="0.5"/>`;
      html += `<text x="${gx}" y="${getY(0) + 16}" fill="${cTextMuted}" font-size="10" text-anchor="middle">${x}</text>`;
    }
    for (let y = 2; y <= 7; y += 2) {
      const gy = getY(y);
      html += `<line x1="${padL}" y1="${gy}" x2="${width - padR}" y2="${gy}" stroke="${cBorder}" stroke-dasharray="3 3" opacity="0.5"/>`;
      html += `<text x="${padL - 10}" y="${gy + 4}" fill="${cTextMuted}" font-size="10" text-anchor="end">${y}</text>`;
    }

    // Points
    PTS_2D.forEach(p => {
      const cx = getX(p.x);
      const cy = getY(p.y);
      html += `<circle cx="${cx}" cy="${cy}" r="6" fill="${cPrimary}"/>`;
    });

    if (currentStage === 1) {
      // Centroid and PC arrows
      const cx0 = getX(mean2D.x);
      const cy0 = getY(mean2D.y);

      const scale1 = Math.sqrt(eigVal2_1) * 2.2;
      const scale2 = Math.sqrt(eigVal2_2) * 2.2;

      const p1x = getX(mean2D.x + pc1_2D.x * scale1);
      const p1y = getY(mean2D.y + pc1_2D.y * scale1);
      const p2x = getX(mean2D.x + pc2_2D.x * scale2);
      const p2y = getY(mean2D.y + pc2_2D.y * scale2);

      html += `<line x1="${cx0}" y1="${cy0}" x2="${p1x}" y2="${p1y}" stroke="${cCat1}" stroke-width="4.5" stroke-linecap="round"/>`;
      html += `<line x1="${cx0}" y1="${cy0}" x2="${p2x}" y2="${p2y}" stroke="${cCat2}" stroke-width="4.5" stroke-linecap="round"/>`;
      html += `<circle cx="${cx0}" cy="${cy0}" r="4" fill="${cText}"/>`;
      html += `<text x="${p1x + 10}" y="${p1y}" fill="${cCat1}" font-weight="bold" font-size="13">PC1</text>`;
      html += `<text x="${p2x - 15}" y="${p2y - 8}" fill="${cCat2}" font-weight="bold" font-size="13">PC2</text>`;
    }
  } else if (currentStage === 2) {
    // Rotated 2D points in PC1-PC2 coordinates
    const padL = 60, padR = 40, padT = 30, padB = 40;
    const getX = (pc1) => width / 2 + pc1 * 60;
    const getY = (pc2) => height / 2 - pc2 * 60;

    const zeroX = width / 2;
    const zeroY = height / 2;

    html += `<line x1="${padL}" y1="${zeroY}" x2="${width - padR}" y2="${zeroY}" stroke="${cCat1}" stroke-width="2"/>`;
    html += `<line x1="${zeroX}" y1="${padT}" x2="${zeroX}" y2="${height - padB}" stroke="${cCat2}" stroke-width="2"/>`;
    html += `<text x="${width - padR + 10}" y="${zeroY + 4}" fill="${cCat1}" font-weight="bold" font-size="12">PC1</text>`;
    html += `<text x="${zeroX - 4}" y="${padT - 8}" fill="${cCat2}" font-weight="bold" font-size="12">PC2</text>`;

    PTS_2D.forEach(p => {
      const dx = p.x - mean2D.x;
      const dy = p.y - mean2D.y;
      const pc1 = dx * pc1_2D.x + dy * pc1_2D.y;
      const pc2 = dx * pc2_2D.x + dy * pc2_2D.y;
      const cx = getX(pc1);
      const cy = getY(pc2);
      html += `<circle cx="${cx}" cy="${cy}" r="6" fill="${cPrimary}"/>`;
    });
  } else if (currentStage === 3) {
    // Side-by-side 2D projections of 3D cloud (X-Y and X-Z)
    const wHalf = 320;
    // Left panel: X vs Y
    html += `<g transform="translate(10, 10)">`;
    html += `<rect x="0" y="0" width="${wHalf}" height="290" fill="${cBorder}" opacity="0.15" rx="6"/>`;
    html += `<text x="15" y="25" fill="${cText}" font-weight="bold" font-size="12">X–Y Projection</text>`;
    const getX1 = (x) => 30 + ((x - (-12)) / 24) * (wHalf - 60);
    const getY1 = (y) => 40 + (1 - (y - (-10)) / 20) * 230;

    PTS_3D.forEach(p => {
      html += `<circle cx="${getX1(p.x)}" cy="${getY1(p.y)}" r="3" fill="${cPrimary}" opacity="0.7"/>`;
    });
    // PC1 direction line
    const pc1Vec = eig3D[0].vec;
    const x1_1 = getX1(mean3D.x - pc1Vec[0] * 12);
    const y1_1 = getY1(mean3D.y - pc1Vec[1] * 12);
    const x1_2 = getX1(mean3D.x + pc1Vec[0] * 12);
    const y1_2 = getY1(mean3D.y + pc1Vec[1] * 12);
    html += `<line x1="${x1_1}" y1="${y1_1}" x2="${x1_2}" y2="${y1_2}" stroke="${cCat1}" stroke-width="3"/>`;
    html += `</g>`;

    // Right panel: X vs Z
    html += `<g transform="translate(360, 10)">`;
    html += `<rect x="0" y="0" width="${wHalf}" height="290" fill="${cBorder}" opacity="0.15" rx="6"/>`;
    html += `<text x="15" y="25" fill="${cText}" font-weight="bold" font-size="12">X–Z Projection</text>`;
    const getX2 = (x) => 30 + ((x - (-12)) / 24) * (wHalf - 60);
    const getY2 = (z) => 40 + (1 - (z - (-6)) / 12) * 230;

    PTS_3D.forEach(p => {
      html += `<circle cx="${getX2(p.x)}" cy="${getY2(p.z)}" r="3" fill="${cPrimary}" opacity="0.7"/>`;
    });
    const x2_1 = getX2(mean3D.x - pc1Vec[0] * 12);
    const y2_1 = getY2(mean3D.z - pc1Vec[2] * 12);
    const x2_2 = getX2(mean3D.x + pc1Vec[0] * 12);
    const y2_2 = getY2(mean3D.z + pc1Vec[2] * 12);
    html += `<line x1="${x2_1}" y1="${y2_1}" x2="${x2_2}" y2="${y2_2}" stroke="${cCat1}" stroke-width="3"/>`;
    html += `</g>`;
  } else if (currentStage === 4) {
    // 60 points in PC1-PC2 plane
    const padL = 60, padR = 40, padT = 30, padB = 40;
    const getX = (pc1) => width / 2 + pc1 * 22;
    const getY = (pc2) => height / 2 - pc2 * 35;

    const zeroX = width / 2;
    const zeroY = height / 2;

    html += `<line x1="${padL}" y1="${zeroY}" x2="${width - padR}" y2="${zeroY}" stroke="${cCat1}" stroke-width="2"/>`;
    html += `<line x1="${zeroX}" y1="${padT}" x2="${zeroX}" y2="${height - padB}" stroke="${cCat2}" stroke-width="2"/>`;
    html += `<text x="${width - padR + 10}" y="${zeroY + 4}" fill="${cCat1}" font-weight="bold" font-size="12">PC1</text>`;
    html += `<text x="${zeroX - 4}" y="${padT - 8}" fill="${cCat2}" font-weight="bold" font-size="12">PC2</text>`;

    projected3D.forEach(p => {
      const cx = getX(p.pc1);
      const cy = getY(p.pc2);
      html += `<circle cx="${cx}" cy="${cy}" r="4" fill="${cPrimary}" opacity="0.8"/>`;
    });
  } else if (currentStage === 5) {
    // 3 Variance explained density strips
    const stripY = [60, 150, 240];
    const stripColors = [cCat1, cCat2, cCat3];
    const stripLabels = ["PC1 (Teal)", "PC2 (Coral)", "PC3 (Rose)"];
    const projKeys = ["pc1", "pc2", "pc3"];

    for (let s = 0; s < 3; s++) {
      const sy = stripY[s];
      const color = stripColors[s];
      const pct = varExp3D[s];

      html += `<text x="50" y="${sy - 15}" fill="${cText}" font-weight="bold" font-size="14">${stripLabels[s]}</text>`;
      html += `<text x="650" y="${sy - 15}" fill="${color}" font-weight="bold" font-size="15" text-anchor="end">${pct.toFixed(1)}% variance</text>`;

      html += `<line x1="50" y1="${sy}" x2="650" y2="${sy}" stroke="${cBorder}" stroke-width="2"/>`;

      const k = projKeys[s];
      projected3D.forEach(p => {
        const val = p[k];
        const cx = 350 + val * 22;
        if (cx >= 50 && cx <= 650) {
          html += `<circle cx="${cx}" cy="${sy}" r="5" fill="${color}" opacity="0.5"/>`;
        }
      });
    }
  }

  svg.innerHTML = html;
}

function revealCaption() {
  if (!userHasInteracted) {
    userHasInteracted = true;
    document.getElementById('caption').classList.add('visible');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderStage();

  // Stage button clicks
  for (let s = 0; s <= 5; s++) {
    const btn = document.getElementById(`s${s}`);
    if (btn) {
      btn.addEventListener('click', () => {
        revealCaption();
        setStage(s);
      });
    }
  }

  document.getElementById('scrubber').addEventListener('input', (e) => {
    revealCaption();
    setStage(parseInt(e.target.value, 10));
  });

  document.getElementById('runBtn').addEventListener('click', () => {
    revealCaption();
    startAutoPlay();
  });

  document.getElementById('prevBtn').addEventListener('click', () => {
    revealCaption();
    setStage(currentStage - 1);
  });

  document.getElementById('nextBtn').addEventListener('click', () => {
    revealCaption();
    setStage(currentStage + 1);
  });

  document.getElementById('resetBtn').addEventListener('click', () => {
    revealCaption();
    setStage(0);
  });
});
