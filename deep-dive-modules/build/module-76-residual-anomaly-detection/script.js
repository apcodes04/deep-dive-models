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

// Compute 12-month centered trend
const trend = new Array(N);
for (let i = 0; i < N; i++) {
  let sum = 0, count = 0;
  for (let j = i - 5; j <= i + 6; j++) {
    if (j >= 0 && j < N) {
      sum += RAW_DATA[j];
      count++;
    }
  }
  trend[i] = sum / count;
}

// Compute seasonal component
const overallMean = RAW_DATA.reduce((a, b) => a + b, 0) / N;
const seasonal = new Array(12);
for (let m = 0; m < 12; m++) {
  const dev1 = RAW_DATA[m] - trend[m];
  const dev2 = RAW_DATA[m + 12] - trend[m + 12];
  seasonal[m] = (dev1 + dev2) / 2;
}

// Residual = raw - trend - seasonal
const residual = RAW_DATA.map((v, i) => v - trend[i] - seasonal[i % 12]);

// StdDev of residual
const resMean = residual.reduce((a, b) => a + b, 0) / N;
const stdDev = Math.sqrt(residual.reduce((sum, r) => sum + (r - resMean) ** 2, 0) / N);

let userHasInteracted = false;

function render() {
  const thresholdFactor = parseFloat(document.getElementById('threshSlider').value);
  document.getElementById('threshReadout').textContent = `${thresholdFactor.toFixed(1)} σ`;
  document.getElementById('stdDevReadout').textContent = stdDev.toFixed(2);

  const threshVal = thresholdFactor * stdDev;

  const flagged = [];
  residual.forEach((r, i) => {
    if (Math.abs(r) > threshVal) flagged.push(i);
  });

  document.getElementById('flaggedReadout').textContent = `${flagged.length} of ${N}`;

  renderRawChart(flagged);
  renderResidualChart(flagged, threshVal);
  updateExplainPanel(flagged, thresholdFactor);
}

function renderRawChart(flagged) {
  const svg = document.getElementById('rawSvg');
  const width = 700, height = 200;
  const padL = 45, padR = 25, padT = 20, padB = 30;

  const minVal = 95, maxVal = 180;
  const getX = (i) => padL + (i / (N - 1)) * (width - padL - padR);
  const getY = (v) => padB + (1 - (v - minVal) / (maxVal - minVal)) * (height - padT - padB);

  const styles = getComputedStyle(document.documentElement);
  const cPrimary = styles.getPropertyValue('--primary').trim();
  const cBorder = styles.getPropertyValue('--border').trim();
  const cTextMuted = styles.getPropertyValue('--text-muted').trim();
  const cDanger = styles.getPropertyValue('--danger').trim();

  let html = '';

  for (let v = 100; v <= 180; v += 20) {
    const y = getY(v);
    html += `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="${cBorder}" stroke-width="1" stroke-dasharray="3 3" opacity="0.6"/>`;
    html += `<text x="${padL - 8}" y="${y + 4}" fill="${cTextMuted}" font-size="10" text-anchor="end">${v}</text>`;
  }

  for (let i = 0; i < N; i += 2) {
    const x = getX(i);
    html += `<text x="${x}" y="${height - 8}" fill="${cTextMuted}" font-size="9" text-anchor="middle">M${i + 1}</text>`;
  }

  let pathD = '';
  RAW_DATA.forEach((v, i) => {
    pathD += (i === 0 ? 'M' : 'L') + `${getX(i).toFixed(1)},${getY(v).toFixed(1)}`;
  });
  html += `<path d="${pathD}" fill="none" stroke="${cPrimary}" stroke-width="2.5"/>`;

  RAW_DATA.forEach((v, i) => {
    const x = getX(i);
    const y = getY(v);
    const isAnomaly = flagged.includes(i);
    if (isAnomaly) {
      html += `<circle cx="${x}" cy="${y}" r="8" fill="none" stroke="${cDanger}" stroke-width="2.5"/>`;
      html += `<circle cx="${x}" cy="${y}" r="4" fill="${cDanger}"/>`;
    } else {
      html += `<circle cx="${x}" cy="${y}" r="3" fill="${cPrimary}"/>`;
    }
  });

  svg.innerHTML = html;
}

function renderResidualChart(flagged, threshVal) {
  const svg = document.getElementById('resSvg');
  const width = 700, height = 200;
  const padL = 45, padR = 25, padT = 20, padB = 30;

  const maxAbsRes = 25;
  const getX = (i) => padL + (i / (N - 1)) * (width - padL - padR);
  const zeroY = padB + (1 - (0 - (-maxAbsRes)) / (maxAbsRes - (-maxAbsRes))) * (height - padT - padB);
  const getY = (v) => padB + (1 - (v - (-maxAbsRes)) / (maxAbsRes - (-maxAbsRes))) * (height - padT - padB);

  const styles = getComputedStyle(document.documentElement);
  const cPrimary = styles.getPropertyValue('--primary').trim();
  const cBorder = styles.getPropertyValue('--border').trim();
  const cTextMuted = styles.getPropertyValue('--text-muted').trim();
  const cDanger = styles.getPropertyValue('--danger').trim();

  let html = '';

  // Zero line
  html += `<line x1="${padL}" y1="${zeroY}" x2="${width - padR}" y2="${zeroY}" stroke="${cBorder}" stroke-width="1.5"/>`;

  // Threshold bands
  const topThreshY = getY(threshVal);
  const botThreshY = getY(-threshVal);
  html += `<line x1="${padL}" y1="${topThreshY}" x2="${width - padR}" y2="${topThreshY}" stroke="${cDanger}" stroke-width="1.5" stroke-dasharray="4 4"/>`;
  html += `<line x1="${padL}" y1="${botThreshY}" x2="${width - padR}" y2="${botThreshY}" stroke="${cDanger}" stroke-width="1.5" stroke-dasharray="4 4"/>`;

  // Shaded normal band
  html += `<rect x="${padL}" y="${topThreshY}" width="${width - padL - padR}" height="${botThreshY - topThreshY}" fill="${cPrimary}" opacity="0.05"/>`;

  for (let i = 0; i < N; i += 2) {
    const x = getX(i);
    html += `<text x="${x}" y="${height - 8}" fill="${cTextMuted}" font-size="9" text-anchor="middle">M${i + 1}</text>`;
  }

  let pathD = '';
  residual.forEach((r, i) => {
    pathD += (i === 0 ? 'M' : 'L') + `${getX(i).toFixed(1)},${getY(r).toFixed(1)}`;
  });
  html += `<path d="${pathD}" fill="none" stroke="${cPrimary}" stroke-width="1.5" opacity="0.7"/>`;

  residual.forEach((r, i) => {
    const x = getX(i);
    const y = getY(r);
    const isAnomaly = flagged.includes(i);
    if (isAnomaly) {
      html += `<circle cx="${x}" cy="${y}" r="6" fill="${cDanger}"/>`;
      html += `<line x1="${x}" y1="${zeroY}" x2="${x}" y2="${y}" stroke="${cDanger}" stroke-width="1.5"/>`;
    } else {
      html += `<circle cx="${x}" cy="${y}" r="3" fill="${cPrimary}"/>`;
    }
  });

  svg.innerHTML = html;
}

function updateExplainPanel(flagged, thresholdFactor) {
  const panel = document.getElementById('explainPanel');
  const threshVal = thresholdFactor * stdDev;
  if (flagged.length > 0) {
    const months = flagged.map(m => `Month ${m + 1}`).join(', ');
    panel.innerHTML = `<span class="step-label">Threshold ±${thresholdFactor.toFixed(1)}σ (±${threshVal.toFixed(1)}):</span> Flagged <strong>${flagged.length} anomalies</strong> (${months}). These points deviate further from trend+seasonality than expected under normal variance.`;
  } else {
    panel.innerHTML = `<span class="step-label">Threshold ±${thresholdFactor.toFixed(1)}σ (±${threshVal.toFixed(1)}):</span> No points flagged as anomalies. All residual values fall within the expected noise band.`;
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

  document.getElementById('threshSlider').addEventListener('input', () => {
    revealCaption();
    render();
  });
});
