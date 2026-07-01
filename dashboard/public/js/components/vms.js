// js/components/vms.js

import { API } from '../core/api.js';
import { state } from '../core/state.js';
import { $, getVMHostname, getVMIP, getVMStatus } from '../core/utils.js';
import { loadMetrics } from './metrics.js';
import { loadViewData } from './navigation.js';

export async function loadVMs() {
  const data = await API.get('/vms');
  if (data.error) throw new Error(data.message);

  const vms = data.data || data.virtual_machines || data || [];
  state.set('vms', Array.isArray(vms) ? vms : []);

  const select = $('vm-select');
  if (!select) return;

  select.innerHTML = '';
  if (state.get('vms').length === 0) {
    select.innerHTML = '<option value="">No VPS instances</option>';
    return;
  }

  state.get('vms').forEach(vm => {
    const opt = document.createElement('option');
    opt.value = vm.id;
    opt.textContent = `${getVMHostname(vm)} (${getVMIP(vm)})`;
    select.appendChild(opt);
  });

  state.set('selectedVmId', state.get('vms')[0].id);
  select.value = state.get('selectedVmId');
  await loadVMDetails();
}

export async function loadVMDetails() {
  const selectedVmId = state.get('selectedVmId');
  if (!selectedVmId) return;
  const data = await API.get(`/vms/${selectedVmId}`);
  if (!data.error) {
    state.set('selectedVm', data);
    updateVMActionButtons(data);
    // Update VM badge in topbar
    const badge = $('vm-badge-name');
    if (badge) {
      badge.textContent = getVMHostname(data) + ' (' + getVMIP(data) + ')';
      badge.style.display = 'inline-flex';
    }
    // Load metrics immediately for widget bar
    loadMetrics();
  }
}

function updateVMActionButtons(vm) {
  const isRunning = getVMStatus(vm) === 'running';
  if ($('start-btn')) $('start-btn').style.display = isRunning ? 'none' : 'inline-flex';
  if ($('stop-btn')) $('stop-btn').style.display = isRunning ? 'inline-flex' : 'none';
  if ($('restart-btn')) $('restart-btn').style.display = isRunning ? 'inline-flex' : 'none';
  if ($('recreate-btn')) $('recreate-btn').style.display = 'inline-flex';
}

export function initVMSelect() {
  const select = $('vm-select');
  if (!select) return;
  select.addEventListener('change', async (e) => {
    state.set('selectedVmId', e.target.value);
    await loadVMDetails();
    loadViewData(state.get('currentView'));
  });
}
