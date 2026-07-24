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

const RAW_DATA = [112,118,132,129,121,135,148,148,136,119,104,118,115,126,141,135,125,149,170,170,158,133,114,140];
const N = RAW_DATA.length;
const mean = RAW_DATA.reduce((a, b) => a + b, 0) / N;
const varSum = RAW_DATA.reduce((a, b) => a + (b - mean) ** 2, 0);

// Compute ACF for lags 1..12
const acf = new Array(13); // index 0 unused or 1.0
acf[0] = 1.0;
for (let k = 1; k <= 12; k++) {
  let cov = 0;
  for (let t = 0; t < N - k; t++) {
    cov += (RAW_DATA[t] - mean) * (RAW_DATA[t + k] - mean);
  }
  acf[k] = cov / varSum;
}

// Compute PACF for lags 1..12 using Durbin-Levinson recursion
const pacf = new Array(13);
pacf[0] = 1.0;
const phi = Array.from({ length: 13 }, () => new Array(13).fill(0));

phi[1][1] = acf[1];
pacf[1] = acf[1];

for (let k = 2; k <= 12; k++) {
  let numSum = 0;
  let denSum = 0;
  for (let j = 1; j < k; j++) {
    numSum += phi[k - 1][j] * acf[k - j];
    denSum += phi[k - 1][j] * acf[j];
  }
  const phiKK = (acf[k] - numSum) / (1 - denSum);
  phi[k][k] = phiKK;
  pacf[k] = phiKK;

  for (let j = 1; j < k; j++) {
    phi[k][j] = phi[k - 1][j] - phiKK * phi[k - 1][k - j];
  }
}

const confLimit = 1.96 / Math.sqrt(N); // ~0.400

let selectedLag = 12; // default 12 for yearly seasonality highlight
let userHasInteracted = false;

function render() {
  renderLagButtons();
  renderBarChart('acfSvg', acf, "ACF");
  renderBarChart('pacfSvg', pacf, "PACF");
  renderScatterChart();
  updateExplainPanel();
}

function renderLagButtons() {
  const container = document.getElementById('lagButtons');
  let html = '';
  for (let k = 1; k <= 12; k++) {
    const activeClass = (k === selectedLag) ? 'active' : '';
    html += `<button class="lag-btn ${activeClass}" data-lag="${k}">Lag ${k}</button>`;
  }
  container.innerHTML = html;

  container.querySelectorAll('.lag-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      revealCaption();
      selectedLag = parseInt(e.currentTarget.getAttribute('data-lag'), 10);
      render();
    });
  });
}

function renderBarChart(svgId, values, label) {
  const svg = document.getElementById(svgId);
  const width = 700, height = 150;
  const padL = 45, padR = 25, padT = 15, padB = 25;

  const getX = (k) => padL + (k - 0.5) * ((width - padL - padR) / 12);
  const zeroY = padB + (1 - (0 - (-1)) / (1 - (-1))) * (height - padT - padB);
  const getY = (v) => padB + (1 - (v - (-1)) / (1 - (-1))) * (height - padT - padB);

  const styles = getComputedStyle(document.documentElement);
  const cPrimary = styles.getPropertyValue('--primary').trim();
  const cFrozen = styles.getPropertyValue('--frozen').trim();
  const cBorder = styles.getPropertyValue('--border').trim();
  const cTextMuted = styles.getPropertyValue('--text-muted').trim();
  const cDanger = styles.getPropertyValue('--danger').trim();
  const cActive = styles.getPropertyValue('--active').trim();

  let html = '';

  // Zero line
  html += `<line x1="${padL}" y1="${zeroY}" x2="${width - padR}" y2="${zeroY}" stroke="${cBorder}" stroke-width="1.5"/>`;

  // Confidence bands
  const topConfY = getY(confLimit);
  const botConfY = getY(-confLimit);
  html += `<line x1="${padL}" y1="${topConfY}" x2="${width - padR}" y2="${topConfY}" stroke="${cDanger}" stroke-width="1.2" stroke-dasharray="4 4"/>`;
  html += `<line x1="${padL}" y1="${botConfY}" x2="${width - padR}" y2="${botConfY}" stroke="${cDanger}" stroke-width="1.2" stroke-dasharray="4 4"/>`;

  for (let k = 1; k <= 12; k++) {
    const val = values[k];
    const x = getX(k);
    const barWidth = 32;
    const yVal = getY(val);
    const top = Math.min(zeroY, yVal);
    const h = Math.abs(yVal - zeroY);
    const isSel = (k === selectedLag);
    const isSig = Math.abs(val) > confLimit;

    const barColor = isSig ? cPrimary : cFrozen;
    const strokeAttr = isSel ? `stroke="${cActive}" stroke-width="2.5"` : '';

    html += `<rect x="${x - barWidth / 2}" y="${top}" width="${barWidth}" height="${h}" fill="${barColor}" rx="2" ${strokeAttr} class="lag-bar" data-lag="${k}" style="cursor:pointer;"/>`;
    html += `<text x="${x}" y="${height - 8}" fill="${cTextMuted}" font-size="10" font-weight="${isSel ? 'bold' : 'normal'}" text-anchor="middle">Lag ${k}</text>`;
    html += `<text x="${x}" y="${val >= 0 ? top - 3 : top + h + 10}" fill="${cTextMuted}" font-size="9" text-anchor="middle">${val.toFixed(2)}</text>`;
  }

  svg.innerHTML = html;

  svg.querySelectorAll('.lag-bar').forEach(el => {
    el.addEventListener('click', (e) => {
      revealCaption();
      selectedLag = parseInt(e.currentTarget.getAttribute('data-lag'), 10);
      render();
    });
  });
}

function renderScatterChart() {
  document.getElementById('selectedLagTitle').textContent = selectedLag;
  const svg = document.getElementById('scatterSvg');
  const width = 700, height = 200;
  const padL = 45, padR = 25, padT = 20, padB = 30;

  const minVal = 95, maxVal = 180;
  const getX = (v) => padL + ((v - minVal) / (maxVal - minVal)) * (width - padL - padR);
  const getY = (v) => padB + (1 - (v - minVal) / (maxVal - minVal)) * (height - padT - padB);

  const styles = getComputedStyle(document.documentElement);
  const cPrimary = styles.getPropertyValue('--primary').trim();
  const cBorder = styles.getPropertyValue('--border').trim();
  const cTextMuted = styles.getPropertyValue('--text-muted').trim();

  let html = '';

  // Grid
  for (let v = 100; v <= 180; v += 20) {
    const x = getX(v);
    const y = getY(v);
    html += `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="${cBorder}" stroke-width="1" stroke-dasharray="3 3" opacity="0.5"/>`;
    html += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${height - padB}" stroke="${cBorder}" stroke-width="1" stroke-dasharray="3 3" opacity="0.5"/>`;
    html += `<text x="${padL - 6}" y="${y + 4}" fill="${cTextMuted}" font-size="9" text-anchor="end">${v}</text>`;
    html += `<text x="${x}" y="${height - 12}" fill="${cTextMuted}" font-size="9" text-anchor="middle">${v}</text>`;
  }

  // 45-degree reference line
  html += `<line x1="${getX(minVal)}" y1="${getY(minVal)}" x2="${getX(maxVal)}" y2="${getY(maxVal)}" stroke="${cBorder}" stroke-width="1.5" stroke-dasharray="4 4"/>`;

  // Plot pairs
  for (let t = selectedLag; t < N; t++) {
    const xVal = RAW_DATA[t - selectedLag]; // y(t - lag)
    const yVal = RAW_DATA[t];                // y(t)
    const cx = getX(xVal);
    const cy = getY(yVal);

    html += `<circle cx="${cx}" cy="${cy}" r="4.5" fill="${cPrimary}" opacity="0.85"/>`;
    html += `<text x="${cx + 6}" y="${cy - 4}" fill="${cTextMuted}" font-size="8">M${t + 1}</text>`;
  }

  svg.innerHTML = html;
}

function updateExplainPanel() {
  const panel = document.getElementById('explainPanel');
  const rACF = acf[selectedLag].toFixed(2);
  const rPACF = pacf[selectedLag].toFixed(2);
  const isACFSig = Math.abs(acf[selectedLag]) > confLimit;
  const isPACFSig = Math.abs(pacf[selectedLag]) > confLimit;

  panel.innerHTML = `<span class="step-label">Lag ${selectedLag}:</span> ACF = <strong>${rACF}</strong> (${isACFSig ? 'exceeds ±0.40 confidence' : 'within noise band'}), PACF = <strong>${rPACF}</strong> (${isPACFSig ? 'significant direct correlation' : 'within noise band'}). Scatter shows ${N - selectedLag} points comparing month t vs month t−${selectedLag}.`;
}

function revealCaption() {
  if (!userHasInteracted) {
    userHasInteracted = true;
    document.getElementById('caption').classList.add('visible');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  render();
});
