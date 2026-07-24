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
        renderChart();
      });
    }
  });
})();

const BASE_DATA = [112,118,132,129,121,135,148,148,136,119,104,118,115,126,141,135,125,149,170,170,158,133,114,140];
let currentData = [...BASE_DATA];
let shiftInjected = false;
let userHasInteracted = false;

function computeSMA(data, w) {
  const result = new Array(data.length).fill(null);
  const half = Math.floor((w - 1) / 2);
  const remainder = w - 1 - half;
  for (let i = 0; i < data.length; i++) {
    const start = i - half;
    const end = i + remainder;
    if (start >= 0 && end < data.length) {
      let sum = 0;
      for (let j = start; j <= end; j++) sum += data[j];
      result[i] = sum / w;
    }
  }
  return result;
}

function computeEMA(data, alpha) {
  const result = new Array(data.length);
  result[0] = data[0];
  for (let i = 1; i < data.length; i++) {
    result[i] = alpha * data[i] + (1 - alpha) * result[i - 1];
  }
  return result;
}

function renderChart() {
  const smaW = parseInt(document.getElementById('smaSlider').value, 10);
  const emaAlpha = parseFloat(document.getElementById('emaSlider').value);

  document.getElementById('smaReadout').textContent = `${smaW} mo`;
  document.getElementById('emaReadout').textContent = emaAlpha.toFixed(2);

  const sma = computeSMA(currentData, smaW);
  const ema = computeEMA(currentData, emaAlpha);

  const svg = document.getElementById('chartSvg');
  const width = 340;
  const height = 240;
  const padL = 32, padR = 15, padT = 20, padB = 30;

  const minVal = 90;
  const maxVal = shiftInjected ? 220 : 185;

  const getX = (i) => padL + (i / (currentData.length - 1)) * (width - padL - padR);
  const getY = (v) => padB + (1 - (v - minVal) / (maxVal - minVal)) * (height - padT - padB);

  const styles = getComputedStyle(document.documentElement);
  const cPrimary = styles.getPropertyValue('--primary').trim();
  const cCat1 = styles.getPropertyValue('--cat-1').trim();
  const cCat2 = styles.getPropertyValue('--cat-2').trim();
  const cBorder = styles.getPropertyValue('--border').trim();
  const cTextMuted = styles.getPropertyValue('--text-muted').trim();

  let html = '';

  for (let v = 100; v <= maxVal; v += 30) {
    const y = getY(v);
    html += `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="${cBorder}" stroke-width="1" stroke-dasharray="3 3" opacity="0.6"/>`;
    html += `<text x="${padL - 4}" y="${y + 3}" fill="${cTextMuted}" font-size="9" text-anchor="end">${v}</text>`;
  }

  for (let i = 0; i < currentData.length; i += 4) {
    const x = getX(i);
    html += `<text x="${x}" y="${height - 8}" fill="${cTextMuted}" font-size="9" text-anchor="middle">M${i + 1}</text>`;
  }

  const makePath = (arr) => {
    let p = '';
    arr.forEach((v, i) => {
      if (v !== null) {
        p += (p === '' ? 'M' : 'L') + `${getX(i).toFixed(1)},${getY(v).toFixed(1)}`;
      }
    });
    return p;
  };

  html += `<path d="${makePath(currentData)}" fill="none" stroke="${cPrimary}" stroke-width="2" opacity="0.85"/>`;
  html += `<path d="${makePath(sma)}" fill="none" stroke="${cCat1}" stroke-width="2.5"/>`;
  html += `<path d="${makePath(ema)}" fill="none" stroke="${cCat2}" stroke-width="2.5"/>`;

  currentData.forEach((v, i) => {
    const x = getX(i);
    const y = getY(v);
    if (shiftInjected && i === 18) {
      html += `<circle cx="${x}" cy="${y}" r="5" fill="var(--danger)" />`;
    } else if (i % 3 === 0) {
      html += `<circle cx="${x}" cy="${y}" r="2.5" fill="${cPrimary}" />`;
    }
  });

  svg.innerHTML = html;
  updateExplainPanel(smaW, emaAlpha);
}

function updateExplainPanel(smaW, emaAlpha) {
  const panel = document.getElementById('explainPanel');
  if (!shiftInjected) {
    panel.innerHTML = `<span class="step-label">Parameters:</span> SMA = ${smaW}m, EMA α = ${emaAlpha.toFixed(2)}. SMA averages symmetrically over ${smaW}m. EMA weights latest point at α=${emaAlpha.toFixed(2)}.`;
  } else {
    panel.innerHTML = `<span class="step-label">Shift at M19 (+40):</span> SMA (${smaW}m) lags behind. EMA (α=${emaAlpha.toFixed(2)}) responds ${emaAlpha > 0.5 ? 'fast' : 'gradually'}.`;
  }
}

function revealCaption() {
  if (!userHasInteracted) {
    userHasInteracted = true;
    document.getElementById('caption').classList.add('visible');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderChart();

  document.getElementById('smaSlider').addEventListener('input', () => {
    revealCaption();
    renderChart();
  });

  document.getElementById('emaSlider').addEventListener('input', () => {
    revealCaption();
    renderChart();
  });

  document.getElementById('shiftBtn').addEventListener('click', () => {
    revealCaption();
    shiftInjected = true;
    currentData = [...BASE_DATA];
    currentData[18] += 40;
    renderChart();
  });

  document.getElementById('resetBtn').addEventListener('click', () => {
    revealCaption();
    shiftInjected = false;
    currentData = [...BASE_DATA];
    document.getElementById('smaSlider').value = 6;
    document.getElementById('emaSlider').value = 0.3;
    renderChart();
  });
});
