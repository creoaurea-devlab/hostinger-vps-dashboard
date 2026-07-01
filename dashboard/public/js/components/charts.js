// js/components/charts.js

// ===== Sparkline Renderer =====
export function drawSparkline(canvasId, values, color, fillAlpha) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || !values || values.length === 0) return;

  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const cw = canvas.offsetWidth;
  const ch = canvas.offsetHeight;
  
  if (cw === 0 || ch === 0) return;

  const w = canvas.width = cw * dpr;
  const h = canvas.height = ch * dpr;
  ctx.scale(dpr, dpr);

  ctx.clearRect(0, 0, cw, ch);

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pad = 2;

  // Fill area
  ctx.beginPath();
  ctx.moveTo(0, ch);
  values.forEach((v, i) => {
    const x = (i / (values.length - 1)) * cw;
    const y = ch - pad - ((v - min) / range) * (ch - pad * 2);
    ctx.lineTo(x, y);
  });
  ctx.lineTo(cw, ch);
  ctx.closePath();
  ctx.fillStyle = color + (fillAlpha || '20');
  ctx.fill();

  // Line
  ctx.beginPath();
  values.forEach((v, i) => {
    const x = (i / (values.length - 1)) * cw;
    const y = ch - pad - ((v - min) / range) * (ch - pad * 2);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// ===== Detail Chart Renderer =====
export function drawDetailChart(canvasId, series, color) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || !series || series.length === 0) return;

  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const cw = canvas.offsetWidth;
  const ch = canvas.offsetHeight;
  
  if (cw === 0 || ch === 0) return;

  canvas.width = cw * dpr;
  canvas.height = ch * dpr;
  ctx.scale(dpr, dpr);

  ctx.clearRect(0, 0, cw, ch);

  const values = series.map(p => p.val);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pad = 8;

  // Grid lines
  ctx.strokeStyle = 'rgba(42, 42, 54, 0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const y = pad + (i / 3) * (ch - pad * 2);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(cw, y);
    ctx.stroke();
  }

  // Fill area
  ctx.beginPath();
  ctx.moveTo(0, ch - pad);
  series.forEach((p, i) => {
    const x = (i / (series.length - 1)) * cw;
    const y = ch - pad - ((p.val - min) / range) * (ch - pad * 2);
    ctx.lineTo(x, y);
  });
  ctx.lineTo(cw, ch - pad);
  ctx.closePath();
  ctx.fillStyle = color + '15';
  ctx.fill();

  // Line
  ctx.beginPath();
  series.forEach((p, i) => {
    const x = (i / (series.length - 1)) * cw;
    const y = ch - pad - ((p.val - min) / range) * (ch - pad * 2);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Last point dot
  if (series.length > 0) {
    const last = series[series.length - 1];
    const x = cw - 2;
    const y = ch - pad - ((last.val - min) / range) * (ch - pad * 2);
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
}

// ===== Dual-line chart (for network in/out) =====
export function drawDualChart(canvasId, series1, series2, color1, color2) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const allVals = [...(series1 || []), ...(series2 || [])].map(p => p.val);
  if (allVals.length === 0) return;

  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const cw = canvas.offsetWidth;
  const ch = canvas.offsetHeight;
  
  if (cw === 0 || ch === 0) return;

  canvas.width = cw * dpr;
  canvas.height = ch * dpr;
  ctx.scale(dpr, dpr);

  ctx.clearRect(0, 0, cw, ch);

  const min = 0;
  const max = Math.max(...allVals);
  const range = max - min || 1;
  const pad = 8;

  // Grid
  ctx.strokeStyle = 'rgba(42, 42, 54, 0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const y = pad + (i / 3) * (ch - pad * 2);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(cw, y);
    ctx.stroke();
  }

  // Draw both series
  [[series1, color1], [series2, color2]].forEach(([series, color]) => {
    if (!series || series.length === 0) return;
    ctx.beginPath();
    series.forEach((p, i) => {
      const x = (i / (series.length - 1)) * cw;
      const y = ch - pad - ((p.val - min) / range) * (ch - pad * 2);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}
