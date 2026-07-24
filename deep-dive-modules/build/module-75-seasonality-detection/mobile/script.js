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
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const overallMean = RAW_DATA.reduce((a, b) => a + b, 0) / RAW_DATA.length;
const seasonalIndices = new Array(12);
for (let m = 0; m < 12; m++) {
  const dev1 = RAW_DATA[m] - overallMean;
  const dev2 = RAW_DATA[m + 12] - overallMean;
  seasonalIndices[m] = (dev1 + dev2) / 2;
}

const deseasonalizedData = RAW_DATA.map((v, i) => v - seasonalIndices[i % 12]);

let selectedMonth = null;
let showDeseasonalized = false;
let userHasInteracted = false;

function render() {
  renderLineChart();
  renderBarChart();
  updateExplainPanel();
}

function renderLineChart() {
  const svg = document.getElementById('lineSvg');
  const width = 340, height = 180;
  const padL = 32, padR = 15, padT = 15, padB = 25;
  const data = showDeseasonalized ? deseasonalizedData : RAW_DATA;

  const minVal = 95, maxVal = 180;
  const getX = (i) => padL + (i / (data.length - 1)) * (width - padL - padR);
  const getY = (v) => padB + (1 - (v - minVal) / (maxVal - minVal)) * (height - padT - padB);

  const styles = getComputedStyle(document.documentElement);
  const cPrimary = styles.getPropertyValue('--primary').trim();
  const cCat1 = styles.getPropertyValue('--cat-1').trim();
  const cBorder = styles.getPropertyValue('--border').trim();
  const cTextMuted = styles.getPropertyValue('--text-muted').trim();
  const cActive = styles.getPropertyValue('--active').trim();

  let html = '';

  for (let v = 100; v <= 180; v += 30) {
    const y = getY(v);
    html += `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="${cBorder}" stroke-width="1" stroke-dasharray="3 3" opacity="0.6"/>`;
    html += `<text x="${padL - 4}" y="${y + 3}" fill="${cTextMuted}" font-size="9" text-anchor="end">${v}</text>`;
  }

  for (let i = 0; i < data.length; i += 4) {
    const x = getX(i);
    html += `<text x="${x}" y="${height - 6}" fill="${cTextMuted}" font-size="9" text-anchor="middle">M${i + 1}</text>`;
  }

  let pathD = '';
  data.forEach((v, i) => {
    pathD += (i === 0 ? 'M' : 'L') + `${getX(i).toFixed(1)},${getY(v).toFixed(1)}`;
  });

  const lineColor = showDeseasonalized ? cCat1 : cPrimary;
  html += `<path d="${pathD}" fill="none" stroke="${lineColor}" stroke-width="2"/>`;

  data.forEach((v, i) => {
    const x = getX(i);
    const y = getY(v);
    const isSel = (selectedMonth !== null && (i % 12 === selectedMonth));
    if (isSel) {
      html += `<circle cx="${x}" cy="${y}" r="6" fill="none" stroke="${cActive}" stroke-width="2.5"/>`;
      html += `<circle cx="${x}" cy="${y}" r="3" fill="${cActive}"/>`;
    } else if (i % 3 === 0) {
      html += `<circle cx="${x}" cy="${y}" r="2" fill="${lineColor}"/>`;
    }
  });

  svg.innerHTML = html;
  document.getElementById('seriesLabel').textContent = showDeseasonalized ? "Deseasonalized" : "Raw";
}

function renderBarChart() {
  const svg = document.getElementById('barSvg');
  const width = 440, height = 160;
  const padL = 25, padR = 15, padT = 15, padB = 25;

  const getX = (m) => padL + (m + 0.5) * ((width - padL - padR) / 12);
  const zeroY = padB + (1 - (0 - (-25)) / (25 - (-25))) * (height - padT - padB);
  const getY = (v) => padB + (1 - (v - (-25)) / (25 - (-25))) * (height - padT - padB);

  const styles = getComputedStyle(document.documentElement);
  const cCat1 = styles.getPropertyValue('--cat-1').trim();
  const cCat2 = styles.getPropertyValue('--cat-2').trim();
  const cBorder = styles.getPropertyValue('--border').trim();
  const cTextMuted = styles.getPropertyValue('--text-muted').trim();
  const cActive = styles.getPropertyValue('--active').trim();

  let html = '';
  html += `<line x1="${padL}" y1="${zeroY}" x2="${width - padR}" y2="${zeroY}" stroke="${cBorder}" stroke-width="1.5"/>`;

  for (let m = 0; m < 12; m++) {
    const val = seasonalIndices[m];
    const x = getX(m);
    const barWidth = 26;
    const yVal = getY(val);
    const top = Math.min(zeroY, yVal);
    const h = Math.abs(yVal - zeroY);
    const isSel = (m === selectedMonth);

    const barColor = val >= 0 ? cCat1 : cCat2;
    const strokeAttr = isSel ? `stroke="${cActive}" stroke-width="2.5"` : '';

    html += `<rect x="${x - barWidth / 2}" y="${top}" width="${barWidth}" height="${h}" fill="${barColor}" rx="3" ${strokeAttr} class="bar-item" data-month="${m}" style="cursor:pointer;"/>`;
    html += `<text x="${x}" y="${height - 6}" fill="${cTextMuted}" font-size="10" font-weight="${isSel ? 'bold' : 'normal'}" text-anchor="middle">${MONTH_NAMES[m]}</text>`;
    html += `<text x="${x}" y="${val >= 0 ? top - 3 : top + h + 10}" fill="${cTextMuted}" font-size="9" text-anchor="middle">${val > 0 ? '+' : ''}${val.toFixed(1)}</text>`;
  }

  svg.innerHTML = html;

  svg.querySelectorAll('.bar-item').forEach(el => {
    el.addEventListener('click', (e) => {
      revealCaption();
      const m = parseInt(e.currentTarget.getAttribute('data-month'), 10);
      selectedMonth = (selectedMonth === m) ? null : m;
      render();
    });
  });
}

function updateExplainPanel() {
  const panel = document.getElementById('explainPanel');
  if (selectedMonth !== null) {
    const mName = MONTH_NAMES[selectedMonth];
    const val = seasonalIndices[selectedMonth];
    panel.innerHTML = `<span class="step-label">Selected ${mName}:</span> Dev = <strong>${val > 0 ? '+' : ''}${val.toFixed(1)}</strong> vs mean (${overallMean.toFixed(1)}). Highlighted Y1 & Y2.`;
  } else if (showDeseasonalized) {
    panel.innerHTML = `<span class="step-label">Deseasonalized:</span> Subtracted monthly seasonal index from raw values, removing repeating bumps.`;
  } else {
    panel.innerHTML = `<span class="step-label">Raw series:</span> Mean = ${overallMean.toFixed(1)}. Tap a bar to highlight that month across Y1 and Y2.`;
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

  document.getElementById('toggleDeseasonBtn').addEventListener('click', () => {
    revealCaption();
    showDeseasonalized = !showDeseasonalized;
    document.getElementById('toggleDeseasonBtn').textContent = showDeseasonalized ? "Show raw series" : "Show deseasonalized series";
    render();
  });

  document.getElementById('resetBtn').addEventListener('click', () => {
    revealCaption();
    selectedMonth = null;
    showDeseasonalized = false;
    document.getElementById('toggleDeseasonBtn').textContent = "Show deseasonalized series";
    render();
  });
});
