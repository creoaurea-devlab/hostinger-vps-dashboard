// js/core/utils.js

export function $(id) { return document.getElementById(id); }

export function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
}

export function toast(message, type = 'info') {
  const t = el('div', `toast ${type}`, message);
  const container = $('toast-container');
  if (!container) return; // Fail gracefully if container doesn't exist
  container.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 4000);
}

export function fmtBytes(bytes) {
  if (bytes === undefined || bytes === null || isNaN(bytes)) return '--';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let size = parseFloat(bytes);
  while (size >= 1024 && i < units.length - 1) { size /= 1024; i++; }
  return `${size.toFixed(1)} ${units[i]}`;
}

export function fmtUptime(seconds) {
  if (!seconds) return '--';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function fmtDate(dateStr) {
  if (!dateStr) return '--';
  const d = new Date(dateStr);
  return d.toLocaleString();
}

export function statusBadge(status) {
  const map = {
    running: { class: 'badge-success', text: 'Running' },
    stopped: { class: 'badge-danger', text: 'Stopped' },
    success: { class: 'badge-success', text: 'Success' },
    completed: { class: 'badge-success', text: 'Completed' },
    failed: { class: 'badge-danger', text: 'Failed' },
    pending: { class: 'badge-warning', text: 'Pending' },
    installing: { class: 'badge-info', text: 'Installing' },
    in_progress: { class: 'badge-warning', text: 'In Progress' },
    active: { class: 'badge-success', text: 'Active' },
    inactive: { class: 'badge-info', text: 'Inactive' },
    available: { class: 'badge-success', text: 'Available' },
    creating: { class: 'badge-warning', text: 'Creating' },
    deleting: { class: 'badge-warning', text: 'Deleting' },
    restoring: { class: 'badge-warning', text: 'Restoring' },
  };
  const s = map[status?.toLowerCase()] || { class: 'badge-info', text: status || 'Unknown' };
  return `<span class="badge ${s.class}">${s.text}</span>`;
}

export function vmStatusDot(status) {
  const cls = status === 'running' ? 'running' : status === 'stopped' ? 'stopped' : 'other';
  return `<span class="vm-status-dot ${cls}"></span>`;
}

export function getVMStatus(vm) { return vm.state || vm.status || 'unknown'; }
export function getVMIP(vm) { return (vm.ipv4 && vm.ipv4[0]?.address) || vm.ipv4_address || vm.ip || '--'; }
export function getVMHostname(vm) { return vm.hostname || 'VPS-' + vm.id; }
export function getVMTemplate(vm) { return vm.template?.name || vm.os || 'Unknown OS'; }

export function jsonHighlight(obj) {
  if (!obj) return 'No data';
  const json = JSON.stringify(obj, null, 2);
  return json
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"(\w+)":/g, '<span style="color:var(--accent)">"$1"</span>:')
    .replace(/: "(.*?)"/g, ': <span style="color:var(--green)">"$1"</span>')
    .replace(/: (\d+)/g, ': <span style="color:var(--orange)">$1</span>')
    .replace(/: (true|false|null)/g, ': <span style="color:var(--blue)">$1</span>');
}
