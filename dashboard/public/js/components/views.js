import { API } from '../core/api.js';
import { state } from '../core/state.js';
import { $, el, toast, fmtBytes, fmtDate, statusBadge, jsonHighlight } from '../core/utils.js';
import { loadVMDetails } from './vms.js';
import { loadMetrics } from './metrics.js';
import { loadViewData } from './navigation.js';

export function loadMiscView(view) {
  switch (view) {
    case 'security': if (state.get('selectedVmId')) loadSecurity(); break;
    case 'networking': if (state.get('selectedVmId')) loadNetworking(); break;
    case 'snapshots': if (state.get('selectedVmId')) loadSnapshots(); break;
    case 'docker': if (state.get('selectedVmId')) loadDocker(); break;
    case 'templates': loadTemplates(); break;
    case 'scripts': loadScripts(); break;
    case 'actions': if (state.get('selectedVmId')) loadActions(); break;
    case 'ping': loadPingView(); break;
    case 'configs': loadConfigsView(); break;
    case 'minisql': loadMiniSqlView(); break;
    case 'cybersec':
      if (typeof window.loadCybersecurityView === 'function') window.loadCybersecurityView();
      break;
    case 'vault':
      if (typeof window.loadVaultView === 'function') window.loadVaultView();
      break;
  }
}
// ===== New Modules Logic =====

function loadPingView() {
  const btn = $('ping-btn');
  btn.onclick = async () => {
    const host = $('ping-host').value.trim();
    if (!host) return toast('Please enter a host or IP', 'error');
    
    $('ping-result').textContent = 'Pinging ' + host + '...';
    btn.disabled = true;
    
    const res = await API.post('/ping', { host });
    if (res.error) {
      $('ping-result').textContent = 'Error: ' + (res.error || res.message) + '\n\n' + (res.details || '');
    } else {
      $('ping-result').textContent = res.output;
    }
    btn.disabled = false;
  };
}

const configExplanations = {
  '99-tune-sysctl.conf': 'Kernel network & system tuning. Adjust TCP buffers, keepalive, and file descriptors. High values can increase memory usage.',
  '99-tune-limits.conf': 'User and process resource limits. Setting these too high can result in memory exhaustion on smaller VPS plans.',
  '99-tune-sshd.conf': 'SSH configuration for security and connection optimization.',
  'ssh-config-optimized': 'Client-side SSH connection profile settings.',
  '.env': 'Environment variables for the dashboard server and APIs.'
};

async function loadConfigsView() {
  const select = $('config-select');
  const res = await API.get('/configs');
  
  if (res.error) {
    return toast('Failed to load configs', 'error');
  }

  select.innerHTML = '<option value="">Select a config file...</option>';
  res.files.forEach(f => {
    const opt = document.createElement('option');
    opt.value = f;
    opt.textContent = f;
    select.appendChild(opt);
  });

  const loadBtn = $('load-config-btn');
  const saveBtn = $('save-config-btn');
  const editor = $('config-editor');
  const explanation = $('config-explanation');

  loadBtn.onclick = async () => {
    const file = select.value;
    if (!file) return;

    explanation.textContent = configExplanations[file] || '';
    
    const contentRes = await API.get('/configs/' + file);
    if (contentRes.error) {
      toast('Failed to load file content', 'error');
      return;
    }

    editor.value = contentRes.content;
    editor.style.display = 'block';
    saveBtn.style.display = 'inline-flex';
  };

  saveBtn.onclick = async () => {
    const file = select.value;
    if (!file) return;
    
    saveBtn.disabled = true;
    const saveRes = await API.post('/configs/' + file, { content: editor.value });
    saveBtn.disabled = false;

    if (saveRes.error) {
      toast('Failed to save config: ' + saveRes.error, 'error');
    } else {
      toast('Config saved successfully', 'success');
    }
  };
}

function loadMiniSqlView() {
  const btn = $('run-sql-btn');
  btn.onclick = async () => {
    const query = $('sql-query').value.trim();
    if (!query) return toast('Please enter a query', 'error');

    $('sql-result').textContent = 'Executing...';
    btn.disabled = true;

    const res = await API.post('/minisql', { query });
    if (res.error) {
      $('sql-result').textContent = 'Error: ' + res.error + '\n\n' + (res.details || '');
    } else {
      $('sql-result').innerHTML = jsonHighlight(res.result);
    }
    
    btn.disabled = false;
  };
}

// ===== Security =====
async function loadSecurity() {
  if (!state.get('selectedVmId')) return;

  // Monarx
  const monarxData = await API.get(`/vms/${state.get('selectedVmId')}/monarx`);
  const monarxEl = $('monarx-content');
  const monarxBadge = $('monarx-status-badge');
  const monarxActions = $('monarx-actions');

  if (monarxData.error) {
    monarxEl.innerHTML = '<p class="placeholder">Monarx not installed</p>';
    monarxBadge.textContent = 'Not Installed';
    monarxBadge.className = 'badge badge-danger';
    monarxActions.style.display = 'flex';
  } else {
    const m = monarxData.metrics || monarxData;
    monarxBadge.textContent = 'Active';
    monarxBadge.className = 'badge badge-success';
    monarxActions.style.display = 'flex';

    const scans = m.scans ?? m.total_scans ?? 0;
    const threats = m.threats ?? m.detected_threats ?? 0;
    const cleaned = m.cleaned ?? m.threats_cleaned ?? 0;

    monarxEl.innerHTML = `
      <div class="stats-grid" style="margin-bottom:0;">
        <div class="stat-card">
          <div class="stat-icon stat-blue"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg></div>
          <div class="stat-body"><span class="stat-label">Total Scans</span><span class="stat-value">${scans}</span></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon stat-red"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></div>
          <div class="stat-body"><span class="stat-label">Threats Found</span><span class="stat-value">${threats}</span></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon stat-green"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>
          <div class="stat-body"><span class="stat-label">Threats Cleaned</span><span class="stat-value">${cleaned}</span></div>
        </div>
      </div>
    `;
  }

  // Firewall rules
  await loadFirewallRules();

  // SSH keys
  await loadSSHKeys();

  // Backups
  await loadBackups();
}

async function loadFirewallRules() {
  const fwEl = $('firewall-rules-list');
  if (state.get('firewalls').length === 0) {
    fwEl.innerHTML = '<p class="placeholder">No firewalls configured</p>';
    return;
  }

  fwEl.innerHTML = '';
  for (const fw of state.get('firewalls')) {
    const details = await API.get(`/firewalls/${fw.id}`);
    if (details.error) continue;

    const rules = details.data?.rules || details.rules || fw.rules || [];
    const fwBlock = el('div', '', '');
    fwBlock.innerHTML = `
      <div style="margin-bottom:12px;font-weight:600;font-size:14px;">${fw.name || 'Firewall ' + fw.id}</div>
      ${rules.length === 0 ? '<p class="placeholder">No rules</p>' : `
        <table class="data-table">
          <thead><tr><th>Port</th><th>Protocol</th><th>Source</th><th>Action</th><th></th></tr></thead>
          <tbody>
            ${rules.map(r => `
              <tr>
                <td>${r.port || 'All'}</td>
                <td>${r.protocol || '--'}</td>
                <td>${r.source || 'Any'}</td>
                <td><span class="badge ${r.action === 'accept' ? 'badge-success' : 'badge-danger'}">${r.action || 'drop'}</span></td>
                <td><button class="btn btn-danger btn-sm" onclick="deleteFirewallRule(${fw.id}, ${r.id})">Delete</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `}
    `;
    fwEl.appendChild(fwBlock);
  }
}

async function loadSSHKeys() {
  const sshEl = $('ssh-keys-list');
  if (state.get('sshKeys').length === 0) {
    sshEl.innerHTML = '<p class="placeholder">No SSH keys found</p>';
    return;
  }

  sshEl.innerHTML = `
    <table class="data-table">
      <thead><tr><th>Name</th><th>Fingerprint</th><th>Created</th><th></th></tr></thead>
      <tbody>
        ${state.get('sshKeys').map(k => `
          <tr>
            <td>${k.name || 'Unnamed'}</td>
            <td style="font-family:monospace;font-size:11px;">${(k.fingerprint || k.public_key || '').substring(0, 40)}...</td>
            <td>${fmtDate(k.created_at)}</td>
            <td><button class="btn btn-danger btn-sm" onclick="deleteSSHKey(${k.id})">Delete</button></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

async function loadBackups() {
  const backupEl = $('backups-list');
  if (!state.get('selectedVmId')) return;

  const data = await API.get(`/vms/${state.get('selectedVmId')}/backups`);
  if (data.error) {
    backupEl.innerHTML = '<p class="placeholder">No backups available</p>';
    return;
  }

  const backups = data.data || data.backups || data || [];
  if (!Array.isArray(backups) || backups.length === 0) {
    backupEl.innerHTML = '<p class="placeholder">No backups available</p>';
    return;
  }

  backupEl.innerHTML = `
    <table class="data-table">
      <thead><tr><th>Backup ID</th><th>Date</th><th>Size</th><th>Status</th><th></th></tr></thead>
      <tbody>
        ${backups.map(b => `
          <tr>
            <td>${b.id || '--'}</td>
            <td>${fmtDate(b.created_at || b.date)}</td>
            <td>${fmtBytes(b.size * 1024 * 1024 * 1024) || '--'}</td>
            <td>${statusBadge(b.state || b.status)}</td>
            <td><button class="btn btn-warning btn-sm" onclick="restoreBackup('${b.id}')">Restore</button></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

// ===== Networking =====
async function loadNetworking() {
  if (!state.get('selectedVmId') || !state.selectedVm) return;
  const vm = state.selectedVm;

  // Network config
  const ipv4 = vm.ipv4 || [];
  const ipv6 = vm.ipv6 || [];
  const ipv4Str = ipv4.map(ip => ip.address).join(', ') || '--';
  const ipv6Str = ipv6.map(ip => ip.address).join(', ') || '--';
  $('network-config').innerHTML = `
    <table class="data-table">
      <tr><td><strong>IPv4 Address</strong></td><td>${ipv4Str}</td></tr>
      <tr><td><strong>IPv6 Address</strong></td><td>${ipv6Str}</td></tr>
      <tr><td><strong>Hostname</strong></td><td>${vm.hostname || '--'}</td></tr>
      <tr><td><strong>Plan</strong></td><td>${vm.plan || '--'}</td></tr>
      <tr><td><strong>CPUs</strong></td><td>${vm.cpus || '--'} vCPU</td></tr>
      <tr><td><strong>Memory</strong></td><td>${vm.memory ? Math.round(vm.memory/1024) + ' GB' : '--'}</td></tr>
      <tr><td><strong>Disk</strong></td><td>${vm.disk ? Math.round(vm.disk/1024) + ' GB' : '--'}</td></tr>
      <tr><td><strong>Template</strong></td><td>${vm.template?.name || vm.os || '--'}</td></tr>
    </table>
  `;

  // PTR records
  const ptrEl = $('ptr-records');
  const allIPs = [...(vm.ipv4 || []), ...(vm.ipv6 || [])];
  if (allIPs.length === 0) {
    ptrEl.innerHTML = '<p class="placeholder">No IP addresses found</p>';
  } else {
    ptrEl.innerHTML = `
      <table class="data-table">
        <thead><tr><th>IP Address</th><th>PTR / Reverse DNS</th><th></th></tr></thead>
        <tbody>
          ${allIPs.map(ip => `
            <tr>
              <td>${ip.address || '--'}</td>
              <td>${ip.ptr || 'Not set'}</td>
              <td>
                ${ip.ptr
                  ? `<button class="btn btn-danger btn-sm" onclick="deletePTR('${ip.id}')">Delete PTR</button>`
                  : `<button class="btn btn-primary btn-sm" onclick="createPTR('${ip.id}')">Set PTR</button>`
                }
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  // Hostname & Nameservers
  const nsList = [vm.ns1, vm.ns2].filter(Boolean);
  $('hostname-info').innerHTML = `
    <table class="data-table">
      <tr><td><strong>Hostname</strong></td><td>${vm.hostname || '--'}</td></tr>
      <tr><td><strong>Nameservers</strong></td><td>${nsList.length ? nsList.join(', ') : 'Default'}</td></tr>
      <tr><td><strong>State</strong></td><td>${statusBadge(getVMStatus(vm))}</td></tr>
      <tr><td><strong>Action Lock</strong></td><td>${vm.actions_lock || '--'}</td></tr>
    </table>
  `;

  // Firewalls list
  const fwEl = $('firewalls-list');
  if (state.get('firewalls').length === 0) {
    fwEl.innerHTML = '<p class="placeholder">No firewalls found</p>';
  } else {
    fwEl.innerHTML = `
      <table class="data-table">
        <thead><tr><th>Name</th><th>Rules</th><th>Active VMs</th><th></th></tr></thead>
        <tbody>
          ${state.get('firewalls').map(fw => `
            <tr>
              <td>${fw.name || 'Firewall ' + fw.id}</td>
              <td>${(fw.rules || []).length}</td>
              <td>${fw.is_synced ? '<span class="badge badge-success">Synced</span>' : '<span class="badge badge-warning">Not Synced</span>'}</td>
              <td>
                <button class="btn btn-success btn-sm" onclick="activateFirewall(${fw.id})">Activate</button>
                <button class="btn btn-ghost btn-sm" onclick="syncFirewall(${fw.id})">Sync</button>
                <button class="btn btn-danger btn-sm" onclick="deleteFirewall(${fw.id})">Delete</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }
}

// ===== Docker =====
async function loadDocker() {
  if (!state.get('selectedVmId')) return;

  const data = await API.get(`/vms/${state.get('selectedVmId')}/docker`);
  const projEl = $('docker-projects');

  if (data.error) {
    projEl.innerHTML = '<p class="placeholder">Could not load Docker projects</p>';
    return;
  }

  const projects = data.data || data.projects || data || [];
  if (!Array.isArray(projects) || projects.length === 0) {
    projEl.innerHTML = '<p class="placeholder">No Docker Compose projects deployed</p>';
    return;
  }

  projEl.innerHTML = '';
  projects.forEach(p => {
    const item = el('div', 'vm-item');
    const containers = p.containers || [];
    const running = containers.filter(c => (c.state || c.status) === 'running').length;
    const pName = p.name || p.project_name || 'Unnamed';
    item.innerHTML = `
      <div class="vm-item-info">
        <span class="vm-item-name">${pName}</span>
        <span class="vm-item-meta">${containers.length} containers - ${running} running</span>
      </div>
      <div style="display:flex;gap:6px;">
        <button class="btn btn-success btn-sm" onclick="dockerAction('${pName}', 'start')">Start</button>
        <button class="btn btn-warning btn-sm" onclick="dockerAction('${pName}', 'stop')">Stop</button>
        <button class="btn btn-ghost btn-sm" onclick="dockerAction('${pName}', 'restart')">Restart</button>
        <button class="btn btn-primary btn-sm" onclick="dockerAction('${pName}', 'update')">Update</button>
        <button class="btn btn-danger btn-sm" onclick="dockerDelete('${pName}')">Delete</button>
        <button class="btn btn-ghost btn-sm" onclick="showProjectDetails('${pName}')">Details</button>
      </div>
    `;
    projEl.appendChild(item);
  });
}

async function showProjectDetails(projectName) {
  const [containers, logs] = await Promise.all([
    API.get(`/vms/${state.get('selectedVmId')}/docker/${projectName}/containers`),
    API.get(`/vms/${state.get('selectedVmId')}/docker/${projectName}/logs`),
  ]);

  $('docker-containers-panel').style.display = 'block';
  $('docker-logs-panel').style.display = 'block';

  const contEl = $('docker-containers');
  if (containers.error) {
    contEl.innerHTML = '<p class="placeholder">Could not load containers</p>';
  } else {
    const list = containers.data || containers.containers || containers || [];
    if (!Array.isArray(list) || list.length === 0) {
      contEl.innerHTML = '<p class="placeholder">No containers</p>';
    } else {
      contEl.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Name</th><th>Image</th><th>Status</th><th>Ports</th></tr></thead>
          <tbody>
            ${list.map(c => `
              <tr>
                <td>${c.name || '--'}</td>
                <td style="font-size:12px;">${c.image || '--'}</td>
                <td>${statusBadge(c.state || c.status)}</td>
                <td style="font-size:11px;">${(c.ports || []).join(', ') || '--'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }
  }

  $('docker-logs').innerHTML = logs.error ? 'Could not load logs' : jsonHighlight(logs);
}

// ===== Snapshots & Recovery =====
async function loadSnapshots() {
  if (!state.get('selectedVmId')) return;

  // Load snapshot status
  const snapData = await API.get(`/vms/${state.get('selectedVmId')}/snapshot`);
  const snapEl = $('snapshot-content');
  const restoreBtn = $('restore-snapshot-btn');
  const deleteBtn = $('delete-snapshot-btn');

  if (snapData.error) {
    snapEl.innerHTML = '<p class="placeholder">Could not load snapshot status</p>';
    restoreBtn.style.display = 'none';
    deleteBtn.style.display = 'none';
  } else {
    const snap = snapData.snapshot || snapData.data || snapData;
    if (snap && (snap.id || snap.created_at || snap.status)) {
      snapEl.innerHTML = `
        <div class="info-grid">
          <div class="info-item"><span class="info-label">Status</span><span class="info-value">${statusBadge(snap.state || snap.status || 'available')}</span></div>
          <div class="info-item"><span class="info-label">Created</span><span class="info-value">${fmtDate(snap.created_at || snap.date)}</span></div>
          <div class="info-item"><span class="info-label">Size</span><span class="info-value">${snap.size ? formatBytes(snap.size) : '--'}</span></div>
          <div class="info-item"><span class="info-label">Description</span><span class="info-value">${snap.description || 'N/A'}</span></div>
        </div>
      `;
      restoreBtn.style.display = 'inline-flex';
      deleteBtn.style.display = 'inline-flex';
    } else {
      snapEl.innerHTML = '<p class="placeholder">No snapshot available. Create one to enable quick restore.</p>';
      restoreBtn.style.display = 'none';
      deleteBtn.style.display = 'none';
    }
  }

  // Load backups
  const backupData = await API.get(`/vms/${state.get('selectedVmId')}/backups`);
  const backupEl = $('backups-list-snapshots');
  if (backupData.error) {
    backupEl.innerHTML = '<p class="placeholder">Could not load backups</p>';
  } else {
    const backups = backupData.backups || backupData.data || backupData || [];
    if (!Array.isArray(backups) || backups.length === 0) {
      backupEl.innerHTML = '<p class="placeholder">No backups available</p>';
    } else {
      backupEl.innerHTML = `
        <table class="data-table">
          <thead><tr><th>ID</th><th>Created</th><th>Size</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            ${backups.map(b => `
              <tr>
                <td>${b.id || '--'}</td>
                <td>${fmtDate(b.created_at || b.date)}</td>
                <td>${b.size ? formatBytes(b.size) : '--'}</td>
                <td>${statusBadge(b.state || b.status || 'available')}</td>
                <td><button class="btn btn-warning btn-sm" onclick="restoreBackup('${b.id}')">Restore</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }
  }

  // Recovery mode status (from VM details)
  const vmData = await API.get(`/vms/${state.get('selectedVmId')}`);
  const recEl = $('recovery-content');
  const startRecBtn = $('start-recovery-btn');
  const stopRecBtn = $('stop-recovery-btn');
  if (vmData.error) {
    recEl.innerHTML = '<p class="placeholder">Could not load recovery status</p>';
  } else {
    const inRecovery = vmData.recovery_mode || vmData.recovery || false;
    recEl.innerHTML = `
      <div class="info-grid">
        <div class="info-item"><span class="info-label">Recovery Mode</span><span class="info-value">${statusBadge(inRecovery ? 'active' : 'inactive')}</span></div>
      </div>
      <p style="font-size:13px;color:var(--text-muted);margin-top:8px;">Recovery mode boots the VPS into a minimal environment for troubleshooting.</p>
    `;
    startRecBtn.style.display = inRecovery ? 'none' : 'inline-flex';
    stopRecBtn.style.display = inRecovery ? 'inline-flex' : 'none';
  }
}

$('create-snapshot-btn')?.addEventListener('click', async () => {
  if (!state.get('selectedVmId')) return;
  toast('Creating snapshot...', 'info');
  const data = await API.post(`/vms/${state.get('selectedVmId')}/snapshot`);
  if (data.error) { toast(data.message || 'Failed to create snapshot', 'error'); }
  else { toast('Snapshot creation initiated', 'success'); setTimeout(loadSnapshots, 3000); }
});

$('restore-snapshot-btn')?.addEventListener('click', async () => {
  if (!state.get('selectedVmId')) return;
  if (!confirm('Restore from snapshot? Current state will be lost.')) return;
  toast('Restoring snapshot...', 'info');
  const data = await API.post(`/vms/${state.get('selectedVmId')}/snapshot/restore`);
  if (data.error) { toast(data.message || 'Restore failed', 'error'); }
  else { toast('Snapshot restore initiated', 'success'); setTimeout(loadSnapshots, 3000); }
});

$('delete-snapshot-btn')?.addEventListener('click', async () => {
  if (!state.get('selectedVmId')) return;
  if (!confirm('Delete snapshot? This cannot be undone.')) return;
  toast('Deleting snapshot...', 'info');
  const data = await API.del(`/vms/${state.get('selectedVmId')}/snapshot`);
  if (data.error) { toast(data.message || 'Delete failed', 'error'); }
  else { toast('Snapshot deleted', 'success'); setTimeout(loadSnapshots, 2000); }
});

$('start-recovery-btn')?.addEventListener('click', async () => {
  if (!state.get('selectedVmId')) return;
  if (!confirm('Start recovery mode? The VPS will reboot into recovery environment.')) return;
  toast('Starting recovery mode...', 'info');
  const data = await API.post(`/vms/${state.get('selectedVmId')}/recovery`);
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else { toast('Recovery mode started', 'success'); setTimeout(loadSnapshots, 3000); }
});

$('stop-recovery-btn')?.addEventListener('click', async () => {
  if (!state.get('selectedVmId')) return;
  if (!confirm('Stop recovery mode? The VPS will reboot normally.')) return;
  toast('Stopping recovery mode...', 'info');
  const data = await API.del(`/vms/${state.get('selectedVmId')}/recovery`);
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else { toast('Recovery mode stopped', 'success'); setTimeout(loadSnapshots, 3000); }
});

// ===== Templates =====
async function loadTemplates() {
  const [tplData, dcData] = await Promise.all([
    API.get('/templates'),
    API.get('/data-centers'),
  ]);

  const tplEl = $('templates-list');
  if (tplData.error) {
    tplEl.innerHTML = '<p class="placeholder">Could not load templates</p>';
  } else {
    const templates = tplData.templates || tplData.data || tplData || [];
    if (!Array.isArray(templates) || templates.length === 0) {
      tplEl.innerHTML = '<p class="placeholder">No templates available</p>';
    } else {
      tplEl.innerHTML = `
        <table class="data-table">
          <thead><tr><th>ID</th><th>Name</th><th>OS</th><th>Version</th><th>Arch</th></tr></thead>
          <tbody>
            ${templates.map(t => `
              <tr>
                <td>${t.id || '--'}</td>
                <td>${t.name || '--'}</td>
                <td>${t.os || t.operating_system || '--'}</td>
                <td>${t.version || '--'}</td>
                <td>${t.architecture || '--'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }
  }

  const dcEl = $('data-centers-list');
  if (dcData.error) {
    dcEl.innerHTML = '<p class="placeholder">Could not load data centers</p>';
  } else {
    const centers = dcData.data_centers || dcData.data || dcData || [];
    if (!Array.isArray(centers) || centers.length === 0) {
      dcEl.innerHTML = '<p class="placeholder">No data centers available</p>';
    } else {
      dcEl.innerHTML = `
        <table class="data-table">
          <thead><tr><th>ID</th><th>Name</th><th>Country</th><th>City</th></tr></thead>
          <tbody>
            ${centers.map(dc => `
              <tr>
                <td>${dc.id || '--'}</td>
                <td>${dc.name || '--'}</td>
                <td>${dc.country || '--'}</td>
                <td>${dc.city || '--'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }
  }
}

// ===== Scripts =====
async function loadScripts() {
  const data = await API.get('/post-install-scripts');
  const el2 = $('scripts-list');

  if (data.error) {
    el2.innerHTML = '<p class="placeholder">Could not load scripts</p>';
    return;
  }

  const scripts = data.scripts || data.data || data || [];
  if (!Array.isArray(scripts) || scripts.length === 0) {
    el2.innerHTML = '<p class="placeholder">No post-install scripts configured</p>';
    return;
  }

  el2.innerHTML = `
    <table class="data-table">
      <thead><tr><th>ID</th><th>Name</th><th>Created</th><th>Actions</th></tr></thead>
      <tbody>
        ${scripts.map(s => `
          <tr>
            <td>${s.id || '--'}</td>
            <td>${s.name || 'Unnamed'}</td>
            <td>${fmtDate(s.created_at || s.date)}</td>
            <td>
              <button class="btn btn-ghost btn-sm" onclick="viewScript(${s.id})">View</button>
              <button class="btn btn-danger btn-sm" onclick="deleteScript(${s.id})">Delete</button>
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

async function viewScript(id) {
  const data = await API.get(`/post-install-scripts/${id}`);
  if (data.error) { toast('Could not load script', 'error'); return; }
  const s = data.script || data.data || data;
  showModal('Script Details', `
    <div class="info-grid">
      <div class="info-item"><span class="info-label">Name</span><span class="info-value">${s.name || '--'}</span></div>
      <div class="info-item"><span class="info-label">Created</span><span class="info-value">${fmtDate(s.created_at)}</span></div>
    </div>
    <div class="form-group" style="margin-top:12px;"><label>Script Content</label><pre class="json-viewer" style="white-space:pre-wrap;">${s.content || s.script || 'N/A'}</pre></div>
  `, `<button class="btn btn-ghost" onclick="document.getElementById('modal-overlay').style.display='none'">Close</button>`);
}

async function deleteScript(id) {
  if (!confirm('Delete this script?')) return;
  const data = await API.del(`/post-install-scripts/${id}`);
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else { toast('Script deleted', 'success'); loadScripts(); }
}

$('create-script-btn')?.addEventListener('click', () => {
  showModal('New Post-Install Script', `
    <div class="form-group"><label>Name</label><input type="text" id="script-name" placeholder="My Setup Script" /></div>
    <div class="form-group"><label>Script Content (bash)</label><textarea id="script-content" rows="8" placeholder="#!/bin/bash&#10;apt update && apt upgrade -y"></textarea></div>
  `, `<button class="btn btn-ghost" onclick="document.getElementById('modal-overlay').style.display='none'">Cancel</button><button class="btn btn-primary" onclick="submitCreateScript()">Create</button>`);
});

async function submitCreateScript() {
  const name = $('script-name').value;
  const content = $('script-content').value;
  if (!name || !content) { toast('Name and content are required', 'error'); return; }
  const data = await API.post('/post-install-scripts', { name, content });
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else { toast('Script created', 'success'); $('modal-overlay').style.display = 'none'; loadScripts(); }
}

$('refresh-actions-btn')?.addEventListener('click', () => loadActions());

// ===== Actions History =====
async function loadActions() {
  if (!state.get('selectedVmId')) return;

  const data = await API.get(`/vms/${state.get('selectedVmId')}/actions`);
  const el2 = $('actions-list');

  if (data.error) {
    el2.innerHTML = '<p class="placeholder">Could not load action history</p>';
    return;
  }

  const actions = data.data || data.actions || data || [];
  if (!Array.isArray(actions) || actions.length === 0) {
    el2.innerHTML = '<p class="placeholder">No actions recorded</p>';
    return;
  }

  el2.innerHTML = '';
  actions.forEach(a => {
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
    el2.appendChild(item);
  });
}

// ===== VM Actions =====
async function vmAction(action) {
  if (!state.get('selectedVmId')) return;
  toast(`${action}ing VPS...`, 'info');
  const data = await API.post(`/vms/${state.get('selectedVmId')}/${action}`);
  if (data.error) {
    toast(data.message || `Failed to ${action} VPS`, 'error');
  } else {
    toast(`VPS ${action} command sent successfully`, 'success');
    setTimeout(() => { loadVMDetails(); loadViewData(state.get('currentView')); }, 2000);
  }
}

$('start-btn').addEventListener('click', () => vmAction('start'));
$('stop-btn').addEventListener('click', () => vmAction('stop'));
$('restart-btn').addEventListener('click', () => vmAction('restart'));

$('recreate-btn').addEventListener('click', () => {
  if (!state.get('selectedVmId')) return;
  const vm = state.selectedVm;
  if (!confirm(`Recreate VPS "${getVMHostname(vm)}"? This will wipe all data and reinstall the OS.`)) return;
  showModal('Recreate Virtual Machine', `
    <div class="form-group"><label>Template ID</label><input type="number" id="recreate-template-id" placeholder="${vm.template?.id || ''}" value="${vm.template?.id || ''}" /></div>
    <div class="form-group"><label>Public Key IDs (comma-separated, optional)</label><input type="text" id="recreate-keys" placeholder="325,326" /></div>
    <div class="form-group"><label>Post-install Script IDs (comma-separated, optional)</label><input type="text" id="recreate-scripts" placeholder="" /></div>
    <p style="color:var(--red);font-size:13px;">⚠ This will destroy all data on the VM and reinstall from scratch.</p>
  `, `<button class="btn btn-ghost" onclick="document.getElementById('modal-overlay').style.display='none'">Cancel</button><button class="btn btn-danger" onclick="submitRecreate()">Recreate</button>`);
});

async function submitRecreate() {
  const templateId = $('recreate-template-id').value;
  const body = { template_id: parseInt(templateId) };
  const keys = $('recreate-keys').value.trim();
  if (keys) body.public_key_ids = keys.split(',').map(s => parseInt(s.trim()));
  const scripts = $('recreate-scripts').value.trim();
  if (scripts) body.post_install_script_ids = scripts.split(',').map(s => parseInt(s.trim()));
  toast('Recreating VPS...', 'info');
  const data = await API.post(`/vms/${state.get('selectedVmId')}/recreate`, body);
  if (data.error) { toast(data.message || 'Recreate failed', 'error'); }
  else { toast('VPS recreate initiated', 'success'); $('modal-overlay').style.display = 'none'; setTimeout(() => { loadVMDetails(); loadViewData(state.get('currentView')); }, 3000); }
}

// ===== Refresh =====
$('refresh-btn').addEventListener('click', () => {
  loadVMs().then(() => {
    loadViewData(state.get('currentView'));
    if (state.get('selectedVmId')) loadMetrics();
  });
  toast('Data refreshed', 'success');
});

// ===== Widget Mode Toggle =====
$('widget-toggle').addEventListener('click', () => {
  state.widgetMode = !state.widgetMode;
  document.body.classList.toggle('widget-mode', state.widgetMode);
  $('widget-toggle').classList.toggle('btn-primary', state.widgetMode);
  if (state.widgetMode && state.get('selectedVmId')) {
    loadMetrics();
  }
});

// ===== Sidebar Toggle =====
$('sidebar-toggle').addEventListener('click', () => {
  $('sidebar').classList.toggle('collapsed');
});

// ===== Docker Actions =====
async function dockerAction(project, action) {
  toast(`${action}ing project "${project}"...`, 'info');
  const data = await API.post(`/vms/${state.get('selectedVmId')}/docker/${project}/${action}`);
  if (data.error) {
    toast(data.message || `Failed to ${action} project`, 'error');
  } else {
    toast(`Project ${action} command sent`, 'success');
    setTimeout(() => loadDocker(), 2000);
  }
}

async function dockerDelete(project) {
  if (!confirm(`Delete project "${project}"? This is irreversible.`)) return;
  const data = await API.del(`/vms/${state.get('selectedVmId')}/docker/${project}/down`);
  if (data.error) {
    toast(data.message || 'Failed to delete project', 'error');
  } else {
    toast('Project deleted', 'success');
    setTimeout(() => loadDocker(), 2000);
  }
}

// ===== Security Actions =====
$('monarx-install-btn')?.addEventListener('click', async () => {
  toast('Installing Monarx...', 'info');
  const data = await API.post(`/vms/${state.get('selectedVmId')}/monarx`);
  if (data.error) { toast(data.message || 'Install failed', 'error'); }
  else { toast('Monarx installed', 'success'); setTimeout(loadSecurity, 2000); }
});

$('monarx-uninstall-btn')?.addEventListener('click', async () => {
  if (!confirm('Uninstall Monarx malware scanner?')) return;
  const data = await API.del(`/vms/${state.get('selectedVmId')}/monarx`);
  if (data.error) { toast(data.message || 'Uninstall failed', 'error'); }
  else { toast('Monarx uninstalled', 'success'); setTimeout(loadSecurity, 2000); }
});

async function deleteFirewallRule(fwId, ruleId) {
  if (!confirm('Delete this firewall rule?')) return;
  const data = await API.del(`/firewalls/${fwId}/rules/${ruleId}`);
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else { toast('Rule deleted', 'success'); loadFirewallRules(); }
}

async function deleteSSHKey(keyId) {
  if (!confirm('Delete this SSH key?')) return;
  const data = await API.del(`/ssh-keys/${keyId}`);
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else { toast('SSH key deleted', 'success'); state.set('sshKeys', state.get('sshKeys').filter(k => k.id !== keyId)); loadSSHKeys(); }
}

async function restoreBackup(backupId) {
  if (!confirm('Restore this backup? All current data will be overwritten.')) return;
  toast('Restoring backup...', 'info');
  const data = await API.post(`/vms/${state.get('selectedVmId')}/backups/${backupId}/restore`);
  if (data.error) { toast(data.message || 'Restore failed', 'error'); }
  else { toast('Backup restore initiated', 'success'); }
}

// ===== Networking Actions =====
async function activateFirewall(fwId) {
  toast('Activating firewall...', 'info');
  const data = await API.post(`/firewalls/${fwId}/activate/${state.get('selectedVmId')}`);
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else { toast('Firewall activated', 'success'); }
}

async function syncFirewall(fwId) {
  toast('Syncing firewall...', 'info');
  const data = await API.post(`/firewalls/${fwId}/sync/${state.get('selectedVmId')}`);
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else { toast('Firewall synced', 'success'); }
}

async function deleteFirewall(fwId) {
  if (!confirm('Delete this firewall?')) return;
  const data = await API.del(`/firewalls/${fwId}`);
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else { toast('Firewall deleted', 'success'); state.set('firewalls', state.get('firewalls').filter(f => f.id !== fwId)); loadNetworking(); }
}

async function createPTR(ipId) {
  const hostname = prompt('Enter hostname for PTR record:');
  if (!hostname) return;
  const data = await API.post(`/vms/${state.get('selectedVmId')}/ptr/${ipId}`, { hostname });
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else { toast('PTR record created', 'success'); loadVMDetails().then(loadNetworking); }
}

async function deletePTR(ipId) {
  if (!confirm('Delete PTR record?')) return;
  const data = await API.del(`/vms/${state.get('selectedVmId')}/ptr/${ipId}`);
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else { toast('PTR record deleted', 'success'); loadVMDetails().then(loadNetworking); }
}

// ===== Modal =====
function showModal(title, bodyHtml, footerHtml) {
  $('modal-title').textContent = title;
  $('modal-body').innerHTML = bodyHtml;
  $('modal-footer').innerHTML = footerHtml || '';
  $('modal-overlay').style.display = 'flex';
}

$('modal-close').addEventListener('click', () => { $('modal-overlay').style.display = 'none'; });
$('modal-overlay').addEventListener('click', (e) => {
  if (e.target === $('modal-overlay')) $('modal-overlay').style.display = 'none';
});

// Add Firewall Rule
$('add-firewall-rule-btn')?.addEventListener('click', () => {
  const fwOptions = state.get('firewalls').map(fw => `<option value="${fw.id}">${fw.name || 'Firewall ' + fw.id}</option>`).join('');
  showModal('Add Firewall Rule', `
    <div class="form-group"><label>Firewall</label><select id="rule-fw-id">${fwOptions}</select></div>
    <div class="form-group"><label>Port</label><input type="number" id="rule-port" placeholder="443" /></div>
    <div class="form-group"><label>Protocol</label><select id="rule-protocol"><option value="tcp">TCP</option><option value="udp">UDP</option><option value="tcp/udp">TCP/UDP</option></select></div>
    <div class="form-group"><label>Source IP (optional)</label><input type="text" id="rule-source" placeholder="0.0.0.0/0" /></div>
    <div class="form-group"><label>Action</label><select id="rule-action"><option value="accept">Accept</option><option value="drop">Drop</option></select></div>
  `, `<button class="btn btn-ghost" onclick="document.getElementById('modal-overlay').style.display='none'">Cancel</button><button class="btn btn-primary" onclick="submitFirewallRule()">Add Rule</button>`);
});

async function submitFirewallRule() {
  const fwId = $('rule-fw-id').value;
  const port = $('rule-port').value;
  const protocol = $('rule-protocol').value;
  const source = $('rule-source').value;
  const action = $('rule-action').value;

  if (!fwId || !port) { toast('Firewall and port are required', 'error'); return; }

  const body = { port: parseInt(port), protocol, action };
  if (source) body.source = source;

  const data = await API.post(`/firewalls/${fwId}/rules`, body);
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else { toast('Firewall rule added', 'success'); $('modal-overlay').style.display = 'none'; loadFirewallRules(); }
}

// Add SSH Key
$('add-ssh-key-btn')?.addEventListener('click', () => {
  showModal('Add SSH Public Key', `
    <div class="form-group"><label>Name</label><input type="text" id="ssh-key-name" placeholder="My Laptop Key" /></div>
    <div class="form-group"><label>Public Key</label><textarea id="ssh-key-value" placeholder="ssh-rsa AAAAB3NzaC1yc2E..."></textarea></div>
  `, `<button class="btn btn-ghost" onclick="document.getElementById('modal-overlay').style.display='none'">Cancel</button><button class="btn btn-primary" onclick="submitSSHKey()">Add Key</button>`);
});

async function submitSSHKey() {
  const name = $('ssh-key-name').value;
  const key = $('ssh-key-value').value;
  if (!name || !key) { toast('Name and key are required', 'error'); return; }

  const data = await API.post('/ssh-keys', { name, public_key: key });
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else {
    toast('SSH key added', 'success');
    $('modal-overlay').style.display = 'none';
    const sshData = await API.get('/ssh-keys');
    state.set('sshKeys', sshData.error ? [] : (sshData.public_keys || sshData || []));
    loadSSHKeys();
  }
}

// Create Firewall
$('create-firewall-btn')?.addEventListener('click', () => {
  showModal('Create Firewall', `
    <div class="form-group"><label>Name</label><input type="text" id="fw-name" placeholder="My Firewall" /></div>
  `, `<button class="btn btn-ghost" onclick="document.getElementById('modal-overlay').style.display='none'">Cancel</button><button class="btn btn-primary" onclick="submitCreateFirewall()">Create</button>`);
});

async function submitCreateFirewall() {
  const name = $('fw-name').value;
  if (!name) { toast('Name is required', 'error'); return; }

  const data = await API.post('/firewalls', { name });
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else {
    toast('Firewall created', 'success');
    $('modal-overlay').style.display = 'none';
    const fwData = await API.get('/firewalls');
    state.set('firewalls', fwData.error ? [] : (fwData.firewalls || fwData || []));
    loadNetworking();
  }
}

// Edit Hostname
$('edit-hostname-btn')?.addEventListener('click', () => {
  const current = state.selectedVm?.hostname || '';
  showModal('Edit Hostname', `
    <div class="form-group"><label>Hostname</label><input type="text" id="hostname-value" value="${current}" /></div>
  `, `<button class="btn btn-ghost" onclick="document.getElementById('modal-overlay').style.display='none'">Cancel</button><button class="btn btn-primary" onclick="submitHostname()">Save</button>`);
});

async function submitHostname() {
  const hostname = $('hostname-value').value;
  if (!hostname) { toast('Hostname is required', 'error'); return; }

  const data = await API.put(`/vms/${state.get('selectedVmId')}/hostname`, { hostname });
  if (data.error) { toast(data.message || 'Failed', 'error'); }
  else { toast('Hostname updated', 'success'); $('modal-overlay').style.display = 'none'; loadVMDetails().then(loadNetworking); }
}

// Open Portainer
$('open-portainer-btn')?.addEventListener('click', () => {
  if (!state.selectedVm) return;
  const ip = state.selectedVm.ipv4?.[0]?.address;
  if (!ip) return toast('No IPv4 address found for Portainer', 'error');
  window.open(`https://${ip}:9443`, '_blank');
});

// Deploy Project
$('deploy-project-btn')?.addEventListener('click', () => {
  showModal('Deploy Docker Compose Project', `
    <div class="form-group"><label>Project Name</label><input type="text" id="project-name" placeholder="myapp" /></div>
    <div class="form-group"><label>Deploy from URL</label><input type="text" id="project-url" placeholder="https://github.com/user/repo" /></div>
    <div class="form-group"><label>Or paste docker-compose.yml</label><textarea id="project-compose" placeholder="version: '3'&#10;services:&#10;  web:&#10;    image: nginx"></textarea></div>
  `, `<button class="btn btn-ghost" onclick="document.getElementById('modal-overlay').style.display='none'">Cancel</button><button class="btn btn-primary" onclick="submitDeployProject()">Deploy</button>`);
});

async function submitDeployProject() {
  const name = $('project-name').value;
  const url = $('project-url').value;
  const compose = $('project-compose').value;

  if (!name) { toast('Project name is required', 'error'); return; }
  if (!url && !compose) { toast('Either URL or compose content is required', 'error'); return; }

  const body = { project_name: name };
  if (url) body.url = url;
  if (compose) body.docker_compose = compose;

  toast('Deploying project...', 'info');
  const data = await API.post(`/vms/${state.get('selectedVmId')}/docker`, body);
  if (data.error) { toast(data.message || 'Deploy failed', 'error'); }
  else { toast('Project deployed', 'success'); $('modal-overlay').style.display = 'none'; setTimeout(loadDocker, 3000); }
}


