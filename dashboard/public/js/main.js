// js/main.js

import { API } from './core/api.js';
import { state } from './core/state.js';
import { $ } from './core/utils.js';
import { initVMSelect, loadVMs } from './components/vms.js';
import { initNavigation, switchView } from './components/navigation.js';
import { loadOverview } from './components/overview.js';
import { loadMetrics } from './components/metrics.js';
import { initSettings, loadSettings } from './components/settings.js';

// ===== Auto-refresh =====
function startAutoRefresh() {
  const currentTimer = state.get('refreshTimer');
  if (currentTimer) clearInterval(currentTimer);
  
  const settings = state.get('settings') || {};
  const interval = settings.refreshInterval || 30000;
  
  const timer = setInterval(() => {
    if (state.get('selectedVmId') && state.get('currentView') !== 'settings') {
      loadMetrics();
    }
  }, interval);
  state.set('refreshTimer', timer);
}

window.addEventListener('settingsUpdated', () => {
  startAutoRefresh();
});

// ===== Init =====
async function init() {
  try {
    const health = await API.get('/health');
    if (health.error) throw new Error(health.message);

    const connStatus = $('conn-status');
    if (connStatus) {
      const dot = connStatus.querySelector('.status-dot');
      const text = connStatus.querySelector('.status-text');
      if (dot) dot.className = 'status-dot connected';
      if (text) text.textContent = 'Connected';
    }

    // Initialize Navigation and Dropdowns
    // Initialize Navigation and Dropdowns
    initNavigation();
    initVMSelect();
    initSettings();

    // Fetch initial data
    await loadSettings();
    await loadVMs();
    
    if ($('loading')) $('loading').style.display = 'none';
    if ($('view-overview')) $('view-overview').style.display = 'block';
    
    // Start with overview
    state.set('currentView', 'overview');
    loadOverview();
    startAutoRefresh();
  } catch (err) {
    if ($('loading')) $('loading').style.display = 'none';
    if ($('error-screen')) $('error-screen').style.display = 'flex';
    if ($('error-message')) $('error-message').textContent = err.message || 'Unknown error';
    
    const connStatus = $('conn-status');
    if (connStatus) {
      const dot = connStatus.querySelector('.status-dot');
      const text = connStatus.querySelector('.status-text');
      if (dot) dot.className = 'status-dot error';
      if (text) text.textContent = 'Error';
    }
  }
}

// Start application
document.addEventListener('DOMContentLoaded', init);

// Make globals for legacy functions if they are called directly from inline event handlers
import { loadViewData } from './components/navigation.js';
import { el, toast, statusBadge, fmtBytes, fmtDate, jsonHighlight } from './core/utils.js';

window.loadViewData = loadViewData;
window.switchView = switchView;
window.API = API;
window.state = state;
window.$ = $;
window.el = el;
window.toast = toast;
window.statusBadge = statusBadge;
window.fmtBytes = fmtBytes;
window.fmtDate = fmtDate;
window.jsonHighlight = jsonHighlight;
