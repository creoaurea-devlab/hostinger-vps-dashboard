// js/components/navigation.js

import { state } from '../core/state.js';
import { $, toast } from '../core/utils.js';
import { loadOverview } from './overview.js';
import { loadMetrics } from './metrics.js';
// We will import the rest of the views from a legacy/misc module
import { loadMiscView } from './views.js';

export function initNavigation() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const view = item.dataset.view;
      switchView(view);
    });
  });
}

export function switchView(view) {
  state.set('currentView', view);
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.view === view));
  document.querySelectorAll('.view').forEach(v => v.style.display = 'none');
  const viewEl = $(`view-${view}`);
  if (viewEl) viewEl.style.display = 'block';

  const titles = {
    overview: 'Overview', metrics: 'Metrics', security: 'Security',
    networking: 'Networking', snapshots: 'Snapshots & Recovery',
    docker: 'Docker Projects', templates: 'OS Templates',
    scripts: 'Post-Install Scripts', actions: 'Action History',
    ping: 'Ping Speed Test', configs: 'Server Configurations', minisql: 'MiniSQL Editor',
    cybersec: '🛡️ CyberSec Dashboard', vault: '🔐 Security Vault',
  };
  if ($('page-title')) $('page-title').textContent = titles[view] || view;

  loadViewData(view);
}

export function loadViewData(view) {
  const selectedVmId = state.get('selectedVmId');
  switch (view) {
    case 'overview': loadOverview(); break;
    case 'metrics': if (selectedVmId) loadMetrics(); break;
    default:
      if (!selectedVmId && !['overview', 'templates', 'cybersec', 'vault'].includes(view)) {
        toast('Please select a VPS instance first', 'info');
      } else {
        // Delegate to other views
        loadMiscView(view);
      }
  }
}
