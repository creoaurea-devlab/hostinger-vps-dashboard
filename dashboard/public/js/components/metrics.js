// js/components/metrics.js

import { API } from '../core/api.js';
import { state } from '../core/state.js';
import { $, fmtBytes, fmtUptime, fmtDate, toast, jsonHighlight } from '../core/utils.js';
import { drawSparkline, drawDetailChart, drawDualChart } from './charts.js';

// ===== Metrics Helpers =====
function extractUsageSeries(metricObj) {
  if (!metricObj || typeof metricObj !== 'object') return [];
  const usage = metricObj.usage || metricObj;
  if (!usage || typeof usage !== 'object' || Array.isArray(usage)) return [];
  return Object.entries(usage)
    .map(([ts, val]) => ({ ts: parseInt(ts), val }))
    .sort((a, b) => a.ts - b.ts);
}

function latestVal(series) {
  if (!series || series.length === 0) return null;
  return series[series.length - 1].val;
}

function minVal(series) {
  if (!series || series.length === 0) return null;
  return Math.min(...series.map(p => p.val));
}

function maxVal(series) {
  if (!series || series.length === 0) return null;
  return Math.max(...series.map(p => p.val));
}

function avgVal(series) {
  if (!series || series.length === 0) return null;
  return series.reduce((s, p) => s + p.val, 0) / series.length;
}

// ===== Load Metrics =====
export async function loadMetrics() {
  const selectedVmId = state.get('selectedVmId');
  if (!selectedVmId) return;
  
  // Use a shorter timeout for polling to avoid piling up requests
  const data = await API.fetchWithTimeout(`${API.base}/vms/${selectedVmId}/metrics`, { timeout: 5000 });

  if (data.error) {
    // Only toast if it's not a background poll or handle it gracefully
    console.warn('Metrics fetch error:', data.message);
    return;
  }

  state.set('lastMetrics', data);
  const vm = state.get('selectedVm') || {};
  const totalMemMB = vm.memory || 0;
  const totalDiskMB = vm.disk || 0;

  // Extract series from actual API field names
  const cpuSeries = extractUsageSeries(data.cpu_usage);
  const ramSeries = extractUsageSeries(data.ram_usage);
  const diskSeries = extractUsageSeries(data.disk_space);
  const netInSeries = extractUsageSeries(data.incoming_traffic);
  const netOutSeries = extractUsageSeries(data.outgoing_traffic);
  const uptimeSeries = extractUsageSeries(data.uptime);

  // === Update Widget Bar ===
  if (cpuSeries.length > 0) {
    const now = latestVal(cpuSeries);
    const min = minVal(cpuSeries);
    const avg = avgVal(cpuSeries);
    const max = maxVal(cpuSeries);
    if ($('w-cpu-val')) $('w-cpu-val').innerHTML = `${now.toFixed(1)}<span class="unit">%</span>`;
    if ($('w-cpu-min')) $('w-cpu-min').textContent = min.toFixed(0) + '%';
    if ($('w-cpu-avg')) $('w-cpu-avg').textContent = avg.toFixed(0) + '%';
    if ($('w-cpu-max')) $('w-cpu-max').textContent = max.toFixed(0) + '%';
    drawSparkline('w-cpu-spark', cpuSeries.map(p => p.val), '#a78bfa', '20');
  }

  if (ramSeries.length > 0 && totalMemMB > 0) {
    const nowBytes = latestVal(ramSeries);
    const pct = (nowBytes / (totalMemMB * 1024 * 1024)) * 100;
    if ($('w-ram-val')) $('w-ram-val').innerHTML = `${pct.toFixed(1)}<span class="unit">%</span>`;
    if ($('w-ram-detail')) $('w-ram-detail').textContent = `${fmtBytes(nowBytes)} / ${fmtBytes(totalMemMB * 1024 * 1024)}`;
    drawSparkline('w-ram-spark', ramSeries.map(p => (p.val / (totalMemMB * 1024 * 1024)) * 100), '#22c55e', '20');
  }

  if (diskSeries.length > 0 && totalDiskMB > 0) {
    const nowBytes = latestVal(diskSeries);
    const pct = (nowBytes / (totalDiskMB * 1024 * 1024)) * 100;
    if ($('w-disk-val')) $('w-disk-val').innerHTML = `${pct.toFixed(1)}<span class="unit">%</span>`;
    if ($('w-disk-detail')) $('w-disk-detail').textContent = `${fmtBytes(nowBytes)} / ${fmtBytes(totalDiskMB * 1024 * 1024)}`;
    drawSparkline('w-disk-spark', diskSeries.map(p => (p.val / (totalDiskMB * 1024 * 1024)) * 100), '#f59e0b', '20');
  }

  if (netInSeries.length > 0) {
    const now = latestVal(netInSeries);
    const peak = maxVal(netInSeries);
    if ($('w-netin-val')) $('w-netin-val').innerHTML = `${fmtBytes(now)}<span class="unit">/s</span>`;
    if ($('w-netin-detail')) $('w-netin-detail').textContent = `peak: ${fmtBytes(peak)}/s`;
    drawSparkline('w-netin-spark', netInSeries.map(p => p.val), '#3b82f6', '20');
  }

  if (netOutSeries.length > 0) {
    const now = latestVal(netOutSeries);
    const peak = maxVal(netOutSeries);
    if ($('w-netout-val')) $('w-netout-val').innerHTML = `${fmtBytes(now)}<span class="unit">/s</span>`;
    if ($('w-netout-detail')) $('w-netout-detail').textContent = `peak: ${fmtBytes(peak)}/s`;
    drawSparkline('w-netout-spark', netOutSeries.map(p => p.val), '#eab308', '20');
  }

  if (uptimeSeries.length > 0) {
    const now = latestVal(uptimeSeries);
    if ($('w-uptime-val')) $('w-uptime-val').textContent = fmtUptime(now);
    if ($('w-uptime-detail')) $('w-uptime-detail').textContent = `since ${fmtDate(new Date(Date.now() - now * 1000).toISOString())}`;
    if ($('w-uptime-status')) $('w-uptime-status').textContent = vm.state === 'running' ? 'Running' : 'Stopped';
  } else if (vm.state) {
    if ($('w-uptime-val')) $('w-uptime-val').textContent = vm.state === 'running' ? 'Active' : '--';
    if ($('w-uptime-status')) $('w-uptime-status').textContent = vm.state;
  }

  // === Update Metrics Detail View ===
  if (cpuSeries.length > 0) {
    const now = latestVal(cpuSeries);
    if ($('md-cpu-val')) $('md-cpu-val').textContent = `${now.toFixed(1)}%`;
    if ($('md-cpu-min')) $('md-cpu-min').textContent = minVal(cpuSeries).toFixed(1) + '%';
    if ($('md-cpu-avg')) $('md-cpu-avg').textContent = avgVal(cpuSeries).toFixed(1) + '%';
    if ($('md-cpu-max')) $('md-cpu-max').textContent = maxVal(cpuSeries).toFixed(1) + '%';
    if ($('md-cpu-now')) $('md-cpu-now').textContent = now.toFixed(1) + '%';
    drawDetailChart('md-cpu-chart', cpuSeries, '#a78bfa');
  }

  if (ramSeries.length > 0 && totalMemMB > 0) {
    const pctSeries = ramSeries.map(p => ({ ts: p.ts, val: (p.val / (totalMemMB * 1024 * 1024)) * 100 }));
    const now = latestVal(pctSeries);
    if ($('md-ram-val')) $('md-ram-val').textContent = `${now.toFixed(1)}%`;
    if ($('md-ram-min')) $('md-ram-min').textContent = minVal(pctSeries).toFixed(1) + '%';
    if ($('md-ram-avg')) $('md-ram-avg').textContent = avgVal(pctSeries).toFixed(1) + '%';
    if ($('md-ram-max')) $('md-ram-max').textContent = maxVal(pctSeries).toFixed(1) + '%';
    if ($('md-ram-now')) $('md-ram-now').textContent = now.toFixed(1) + '%';
    drawDetailChart('md-ram-chart', pctSeries, '#22c55e');
  }

  if (diskSeries.length > 0 && totalDiskMB > 0) {
    const pctSeries = diskSeries.map(p => ({ ts: p.ts, val: (p.val / (totalDiskMB * 1024 * 1024)) * 100 }));
    const now = latestVal(pctSeries);
    if ($('md-disk-val')) $('md-disk-val').textContent = `${now.toFixed(1)}%`;
    if ($('md-disk-min')) $('md-disk-min').textContent = minVal(pctSeries).toFixed(1) + '%';
    if ($('md-disk-avg')) $('md-disk-avg').textContent = avgVal(pctSeries).toFixed(1) + '%';
    if ($('md-disk-max')) $('md-disk-max').textContent = maxVal(pctSeries).toFixed(1) + '%';
    if ($('md-disk-now')) $('md-disk-now').textContent = now.toFixed(1) + '%';
    drawDetailChart('md-disk-chart', pctSeries, '#f59e0b');
  }

  if (netInSeries.length > 0 || netOutSeries.length > 0) {
    const inNow = netInSeries.length > 0 ? latestVal(netInSeries) : 0;
    const outNow = netOutSeries.length > 0 ? latestVal(netOutSeries) : 0;
    const inPeak = netInSeries.length > 0 ? maxVal(netInSeries) : 0;
    const outPeak = netOutSeries.length > 0 ? maxVal(netOutSeries) : 0;
    if ($('md-net-val')) $('md-net-val').textContent = `${fmtBytes(inNow)}/s ↓ ${fmtBytes(outNow)}/s ↑`;
    if ($('md-net-in-peak')) $('md-net-in-peak').textContent = fmtBytes(inPeak) + '/s';
    if ($('md-net-out-peak')) $('md-net-out-peak').textContent = fmtBytes(outPeak) + '/s';
    if ($('md-net-in-now')) $('md-net-in-now').textContent = fmtBytes(inNow) + '/s';
    if ($('md-net-out-now')) $('md-net-out-now').textContent = fmtBytes(outNow) + '/s';
    drawDualChart('md-net-chart', netInSeries, netOutSeries, '#3b82f6', '#eab308');
  }

  // Raw
  if ($('metrics-raw')) $('metrics-raw').innerHTML = jsonHighlight(data);

  // Update last refresh time
  if ($('last-refresh')) $('last-refresh').textContent = `Updated ${new Date().toLocaleTimeString()}`;
}
