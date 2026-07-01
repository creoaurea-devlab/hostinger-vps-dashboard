// js/components/overview.js

import { API } from '../core/api.js';
import { state } from '../core/state.js';
import { $, el, fmtDate, statusBadge, vmStatusDot, getVMHostname, getVMIP, getVMTemplate, getVMStatus } from '../core/utils.js';
import { loadVMDetails } from './vms.js';
import { switchView } from './navigation.js';

export async function loadOverview() {
  const vms = state.get('vms') || [];
  if ($('stat-vms')) $('stat-vms').textContent = vms.length;

  // VMs list
  const vmsList = $('vms-list');
  if (vmsList) {
    vmsList.innerHTML = '';
    if (vms.length === 0) {
      vmsList.appendChild(el('p', 'placeholder', 'No VPS instances found'));
    } else {
      vms.forEach(vm => {
        const item = el('div', 'vm-item');
        item.innerHTML = `
          <div class="vm-item-info">
            <span class="vm-item-name">${getVMHostname(vm)}</span>
            <span class="vm-item-meta">${getVMIP(vm)} - ${getVMTemplate(vm)} - ${vm.cpus || '--'} vCPU / ${vm.memory ? Math.round(vm.memory/1024) : '--'}GB RAM</span>
          </div>
          <div class="vm-status">
            ${vmStatusDot(getVMStatus(vm))}
            <span>${getVMStatus(vm)}</span>
          </div>
        `;
        item.addEventListener('click', () => {
          state.set('selectedVmId', vm.id);
          const vmSelect = $('vm-select');
          if (vmSelect) vmSelect.value = vm.id;
          loadVMDetails();
          switchView('metrics');
        });
        vmsList.appendChild(item);
      });
    }
  }

  if ($('vms-badge')) $('vms-badge').textContent = vms.length;

  // Firewalls count
  const fwData = await API.get('/firewalls');
  const firewalls = fwData.error ? [] : (fwData.data || fwData.firewalls || fwData || []);
  state.set('firewalls', Array.isArray(firewalls) ? firewalls : []);
  if ($('stat-firewalls')) $('stat-firewalls').textContent = state.get('firewalls').length;

  // SSH keys count
  const sshData = await API.get('/ssh-keys');
  const sshKeys = sshData.error ? [] : (sshData.data || sshData.public_keys || sshData || []);
  state.set('sshKeys', Array.isArray(sshKeys) ? sshKeys : []);
  if ($('stat-ssh-keys')) $('stat-ssh-keys').textContent = state.get('sshKeys').length;

  // Docker projects count
  let projectCount = 0;
  const selectedVmId = state.get('selectedVmId');
  if (selectedVmId) {
    const projData = await API.get(`/vms/${selectedVmId}/docker`);
    if (!projData.error) {
      const projects = projData.data || projData.projects || projData || [];
      projectCount = Array.isArray(projects) ? projects.length : 0;
    }
  }
  if ($('stat-projects')) $('stat-projects').textContent = projectCount;

  // Recent actions
  if (selectedVmId) {
    const actionsData = await API.get(`/vms/${selectedVmId}/actions`);
    const actionsEl = $('recent-actions');
    if (actionsEl) {
      actionsEl.innerHTML = '';
      if (actionsData.error) {
        actionsEl.appendChild(el('p', 'placeholder', 'Could not load actions'));
      } else {
        const actions = actionsData.data || actionsData.actions || actionsData || [];
        const list = Array.isArray(actions) ? actions.slice(0, 8) : [];
        if (list.length === 0) {
          actionsEl.appendChild(el('p', 'placeholder', 'No recent actions'));
        } else {
          list.forEach(a => {
            const item = el('div', 'action-item');
            const aState = a.state || a.status || '';
            const iconColor = aState === 'success' || aState === 'completed' ? 'stat-green' : aState === 'failed' ? 'stat-red' : 'stat-blue';
            item.innerHTML = `
              <div class="action-icon ${iconColor}">${(a.name || a.action || '?')[0].toUpperCase()}</div>
              <div class="action-info">
                <div class="action-name">${a.name || a.action || 'Unknown'}</div>
                <div class="action-time">${fmtDate(a.created_at || a.date)}</div>
              </div>
              ${statusBadge(aState)}
            `;
            actionsEl.appendChild(item);
          });
        }
      }
    }
  }
}
