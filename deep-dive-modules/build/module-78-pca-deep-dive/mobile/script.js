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

function createLCG(seed) {
  let s = seed;
  return function () {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const PTS_2D = [
  { x: 2, y: 3 }, { x: 3, y: 4 }, { x: 4, y: 4 },
  { x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 5 }, { x: 7, y: 6 }
];

const mean2D = {
  x: PTS_2D.reduce((a, b) => a + b.x, 0) / PTS_2D.length,
  y: PTS_2D.reduce((a, b) => a + b.y, 0) / PTS_2D.length
};
let cxx2 = 0, cyy2 = 0, cxy2 = 0;
PTS_2D.forEach(p => {
  const dx = p.x - mean2D.x;
  const dy = p.y - mean2D.y;
  cxx2 += dx * dx; cyy2 += dy * dy; cxy2 += dx * dy;
});
cxx2 /= (PTS_2D.length - 1); cyy2 /= (PTS_2D.length - 1); cxy2 /= (PTS_2D.length - 1);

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

const rng = createLCG(7);
const PTS_3D = [];
for (let i = 0; i < 60; i++) {
  const b = -10 + rng() * 20;
  const jx = -1.5 + rng() * 3;
  const jy = -2 + rng() * 4;
  const jz = -3 + rng() * 6;
  PTS_3D.push({ x: b + jx, y: 0.8 * b + jy, z: 0.3 * b + jz });
}

const mean3D = {
  x: PTS_3D.reduce((a, b) => a + b.x, 0) / 60,
  y: PTS_3D.reduce((a, b) => a + b.y, 0) / 60,
  z: PTS_3D.reduce((a, b) => a + b.z, 0) / 60
};

let cov3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
PTS_3D.forEach(p => {
  const dx = p.x - mean3D.x, dy = p.y - mean3D.y, dz = p.z - mean3D.z;
  const d = [dx, dy, dz];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) cov3[r][c] += d[r] * d[c];
  }
});
for (let r = 0; r < 3; r++) {
  for (let c = 0; c < 3; c++) cov3[r][c] /= 59;
}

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
    J[p][p] = c; J[p][q] = s; J[q][p] = -s; J[q][q] = c;

    const newD = Array.from({length:3}, () => [0,0,0]);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < 3; k++) {
          for (let l = 0; l < 3; l++) newD[i][j] += J[k][i] * D[k][l] * J[l][j];
        }
      }
    }
    D = newD;

    const newV = Array.from({length:3}, () => [0,0,0]);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < 3; k++) newV[i][j] += V[i][k] * J[k][j];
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

const projected3D = PTS_3D.map(p => {
  const dx = p.x - mean3D.x, dy = p.y - mean3D.y, dz = p.z - mean3D.z;
  const vec = [dx, dy, dz];
  const pc1 = vec[0]*eig3D[0].vec[0] + vec[1]*eig3D[0].vec[1] + vec[2]*eig3D[0].vec[2];
  const pc2 = vec[0]*eig3D[1].vec[0] + vec[1]*eig3D[1].vec[1] + vec[2]*eig3D[1].vec[2];
  const pc3 = vec[0]*eig3D[2].vec[0] + vec[1]*eig3D[2].vec[1] + vec[2]*eig3D[2].vec[2];
  return { pc1, pc2, pc3 };
});

let currentStage = 0;
let autoPlayInterval = null;
let userHasInteracted = false;

const EXPLANATIONS = [
  "Stage 0 — Original 2D data: 7 points on x/y axes.",
  "Stage 1 — Principal directions: PC1 (teal) max variance, PC2 (coral) orthogonal.",
  "Stage 2 — Rotated output: Points re-projected into PC1–PC2 coordinate basis.",
  "Stage 3 — 3D cloud: 60 points in 3D shown as X-Y and X-Z projections with PC1 vector.",
  "Stage 4 — Projected onto PC1-PC2: 2D plane projection discarding PC3.",
  `Stage 5 — Variance explained: PC1 ${varExp3D[0].toFixed(1)}%, PC2 ${varExp3D[1].toFixed(1)}%, PC3 ${varExp3D[2].toFixed(1)}%.`
];

const LEGENDS = [
  [],
  [
    { class: 'pc1', label: 'PC1 (Teal)' },
    { class: 'pc2', label: 'PC2 (Coral)' },
    { class: 'point', label: '2D Point' }
  ],
  [
    { class: 'pc1', label: 'PC1 axis' },
    { class: 'pc2', label: 'PC2 axis' }
  ],
  [
    { class: 'point', label: '3D Point' },
    { class: 'pc1', label: 'PC1 vector' }
  ],
  [
    { class: 'pc1', label: 'PC1 axis' },
    { class: 'pc2', label: 'PC2 axis' }
  ],
  [
    { class: 'pc1', label: `PC1 (${varExp3D[0].toFixed(1)}%)` },
    { class: 'pc2', label: `PC2 (${varExp3D[1].toFixed(1)}%)` },
    { class: 'pc3', label: `PC3 (${varExp3D[2].toFixed(1)}%)` }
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
  const width = 340, height = 240;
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
    const padL = 35, padR = 20, padT = 20, padB = 30;
    const getX = (x) => padL + (x / 9) * (width - padL - padR);
    const getY = (y) => padB + (1 - y / 8) * (height - padT - padB);

    html += `<line x1="${padL}" y1="${getY(0)}" x2="${width - padR}" y2="${getY(0)}" stroke="${cBorder}" stroke-width="1.5"/>`;
    html += `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${getY(0)}" stroke="${cBorder}" stroke-width="1.5"/>`;
    html += `<text x="${width - padR + 4}" y="${getY(0) + 3}" fill="${cTextMuted}" font-size="10">x</text>`;
    html += `<text x="${padL - 2}" y="${padT - 5}" fill="${cTextMuted}" font-size="10">y</text>`;

    PTS_2D.forEach(p => {
      html += `<circle cx="${getX(p.x)}" cy="${getY(p.y)}" r="4.5" fill="${cPrimary}"/>`;
    });

    if (currentStage === 1) {
      const cx0 = getX(mean2D.x), cy0 = getY(mean2D.y);
      const scale1 = Math.sqrt(eigVal2_1) * 2.2;
      const scale2 = Math.sqrt(eigVal2_2) * 2.2;
      const p1x = getX(mean2D.x + pc1_2D.x * scale1);
      const p1y = getY(mean2D.y + pc1_2D.y * scale1);
      const p2x = getX(mean2D.x + pc2_2D.x * scale2);
      const p2y = getY(mean2D.y + pc2_2D.y * scale2);

      html += `<line x1="${cx0}" y1="${cy0}" x2="${p1x}" y2="${p1y}" stroke="${cCat1}" stroke-width="3.5" stroke-linecap="round"/>`;
      html += `<line x1="${cx0}" y1="${cy0}" x2="${p2x}" y2="${p2y}" stroke="${cCat2}" stroke-width="3.5" stroke-linecap="round"/>`;
      html += `<circle cx="${cx0}" cy="${cy0}" r="3" fill="${cText}"/>`;
    }
  } else if (currentStage === 2) {
    const padL = 35, padR = 20, padT = 20, padB = 30;
    const getX = (pc1) => width / 2 + pc1 * 30;
    const getY = (pc2) => height / 2 - pc2 * 30;

    html += `<line x1="${padL}" y1="${height/2}" x2="${width - padR}" y2="${height/2}" stroke="${cCat1}" stroke-width="2"/>`;
    html += `<line x1="${width/2}" y1="${padT}" x2="${width/2}" y2="${height - padB}" stroke="${cCat2}" stroke-width="2"/>`;

    PTS_2D.forEach(p => {
      const dx = p.x - mean2D.x, dy = p.y - mean2D.y;
      const pc1 = dx * pc1_2D.x + dy * pc1_2D.y;
      const pc2 = dx * pc2_2D.x + dy * pc2_2D.y;
      html += `<circle cx="${getX(pc1)}" cy="${getY(pc2)}" r="4.5" fill="${cPrimary}"/>`;
    });
  } else if (currentStage === 3) {
    const wHalf = 155;
    html += `<g transform="translate(5, 5)">`;
    html += `<rect x="0" y="0" width="${wHalf}" height="225" fill="${cBorder}" opacity="0.15" rx="4"/>`;
    html += `<text x="8" y="18" fill="${cText}" font-weight="bold" font-size="10">X–Y Proj</text>`;
    const getX1 = (x) => 15 + ((x - (-12)) / 24) * (wHalf - 30);
    const getY1 = (y) => 30 + (1 - (y - (-10)) / 20) * 180;
    PTS_3D.forEach(p => { html += `<circle cx="${getX1(p.x)}" cy="${getY1(p.y)}" r="2.5" fill="${cPrimary}" opacity="0.7"/>`; });
    const pc1Vec = eig3D[0].vec;
    html += `<line x1="${getX1(mean3D.x - pc1Vec[0]*12)}" y1="${getY1(mean3D.y - pc1Vec[1]*12)}" x2="${getX1(mean3D.x + pc1Vec[0]*12)}" y2="${getY1(mean3D.y + pc1Vec[1]*12)}" stroke="${cCat1}" stroke-width="2.5"/>`;
    html += `</g>`;

    html += `<g transform="translate(175, 5)">`;
    html += `<rect x="0" y="0" width="${wHalf}" height="225" fill="${cBorder}" opacity="0.15" rx="4"/>`;
    html += `<text x="8" y="18" fill="${cText}" font-weight="bold" font-size="10">X–Z Proj</text>`;
    const getX2 = (x) => 15 + ((x - (-12)) / 24) * (wHalf - 30);
    const getY2 = (z) => 30 + (1 - (z - (-6)) / 12) * 180;
    PTS_3D.forEach(p => { html += `<circle cx="${getX2(p.x)}" cy="${getY2(p.z)}" r="2.5" fill="${cPrimary}" opacity="0.7"/>`; });
    html += `<line x1="${getX2(mean3D.x - pc1Vec[0]*12)}" y1="${getY2(mean3D.z - pc1Vec[2]*12)}" x2="${getX2(mean3D.x + pc1Vec[0]*12)}" y2="${getY2(mean3D.z + pc1Vec[2]*12)}" stroke="${cCat1}" stroke-width="2.5"/>`;
    html += `</g>`;
  } else if (currentStage === 4) {
    const padL = 35, padR = 20, padT = 20, padB = 30;
    const getX = (pc1) => width / 2 + pc1 * 11;
    const getY = (pc2) => height / 2 - pc2 * 18;

    html += `<line x1="${padL}" y1="${height/2}" x2="${width - padR}" y2="${height/2}" stroke="${cCat1}" stroke-width="2"/>`;
    html += `<line x1="${width/2}" y1="${padT}" x2="${width/2}" y2="${height - padB}" stroke="${cCat2}" stroke-width="2"/>`;

    projected3D.forEach(p => {
      html += `<circle cx="${getX(p.pc1)}" cy="${getY(p.pc2)}" r="3" fill="${cPrimary}" opacity="0.8"/>`;
    });
  } else if (currentStage === 5) {
    const stripY = [45, 115, 185];
    const stripColors = [cCat1, cCat2, cCat3];
    const stripLabels = ["PC1", "PC2", "PC3"];
    const projKeys = ["pc1", "pc2", "pc3"];

    for (let s = 0; s < 3; s++) {
      const sy = stripY[s];
      const color = stripColors[s];
      const pct = varExp3D[s];

      html += `<text x="20" y="${sy - 10}" fill="${cText}" font-weight="bold" font-size="11">${stripLabels[s]}</text>`;
      html += `<text x="320" y="${sy - 10}" fill="${color}" font-weight="bold" font-size="12" text-anchor="end">${pct.toFixed(1)}%</text>`;
      html += `<line x1="20" y1="${sy}" x2="320" y2="${sy}" stroke="${cBorder}" stroke-width="1.5"/>`;

      const k = projKeys[s];
      projected3D.forEach(p => {
        const val = p[k];
        const cx = 170 + val * 11;
        if (cx >= 20 && cx <= 320) {
          html += `<circle cx="${cx}" cy="${sy}" r="3.5" fill="${color}" opacity="0.5"/>`;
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
