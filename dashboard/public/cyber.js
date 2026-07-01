// ============================================================
// VPS Dashboard — Cybersecurity & Vault Frontend Module
// Sources: awesome-security, sbilly/awesome-security,
//          Lynis (CISOfy), Fail2Ban, CrowdSec, Bitwarden
// ============================================================

// ── API extension ────────────────────────────────────────────
const CYBER_API = {
  async get(path) {
    const res = await fetch('/api/cyber' + path);
    return res.json();
  },
  async post(path, body) {
    const res = await fetch('/api/cyber' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    return res.json();
  },
};

const VAULT_API = {
  _token: null,
  async get(path) {
    const headers = this._token ? { 'x-vault-token': this._token } : {};
    const res = await fetch('/api/vault' + path, { headers });
    return res.json();
  },
  async post(path, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (this._token) headers['x-vault-token'] = this._token;
    const res = await fetch('/api/vault' + path, {
      method: 'POST', headers, body: body ? JSON.stringify(body) : undefined,
    });
    return res.json();
  },
  async put(path, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (this._token) headers['x-vault-token'] = this._token;
    const res = await fetch('/api/vault' + path, {
      method: 'PUT', headers, body: body ? JSON.stringify(body) : undefined,
    });
    return res.json();
  },
  async del(path) {
    const headers = this._token ? { 'x-vault-token': this._token } : {};
    const res = await fetch('/api/vault' + path, { method: 'DELETE', headers });
    return res.json();
  },
};

// ── State ─────────────────────────────────────────────────────
const cyberState = {
  auditData: null,
  attackLogs: [],
  attackStats: null,
  firewallData: null,
  vaultUnlocked: false,
  vaultItems: [],
  vaultFolders: [],
  activeVaultFolder: null,
  vaultSearch: '',
  attackMapInterval: null,
  attackFilter: 'all',
};

// ── Utils ────────────────────────────────────────────────────
function cyberToast(msg, type = 'info') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  document.getElementById('toast-container').appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 4000);
}

function formatTs(ts) {
  if (!ts) return '--';
  const d = new Date(ts);
  return d.toLocaleString();
}

function timeAgo(ts) {
  const diff = Date.now() - new Date(ts).getTime();
  if (diff < 60000) return Math.round(diff / 1000) + 's ago';
  if (diff < 3600000) return Math.round(diff / 60000) + 'm ago';
  if (diff < 86400000) return Math.round(diff / 3600000) + 'h ago';
  return Math.round(diff / 86400000) + 'd ago';
}

function scoreColor(score) {
  if (score >= 80) return '#22c55e';
  if (score >= 60) return '#f59e0b';
  if (score >= 40) return '#f97316';
  return '#ef4444';
}

function gradeClass(grade) {
  if (grade === 'A') return 'grade-a';
  if (grade === 'B') return 'grade-b';
  if (grade === 'C') return 'grade-c';
  return 'grade-f';
}

function drawScoreGauge(canvasId, score) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = canvas.offsetWidth * dpr;
  canvas.height = canvas.offsetHeight * dpr;
  ctx.scale(dpr, dpr);
  const w = canvas.offsetWidth, h = canvas.offsetHeight;
  const cx = w / 2, cy = h * 0.6, r = Math.min(w, h) * 0.4;

  ctx.clearRect(0, 0, w, h);

  // Background arc
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 2 * Math.PI);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Score arc
  const angle = Math.PI + (score / 100) * Math.PI;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, angle);
  ctx.strokeStyle = scoreColor(score);
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.shadowColor = scoreColor(score);
  ctx.shadowBlur = 12;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawBarChart(canvasId, data, color) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || !data.length) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = canvas.offsetWidth * dpr;
  canvas.height = canvas.offsetHeight * dpr;
  ctx.scale(dpr, dpr);
  const w = canvas.offsetWidth, h = canvas.offsetHeight;
  const maxVal = Math.max(...data.map(d => d.count), 1);
  const barW = Math.floor(w / data.length) - 2;

  ctx.clearRect(0, 0, w, h);
  data.forEach((d, i) => {
    const bh = Math.max(2, (d.count / maxVal) * (h - 20));
    const x = i * (barW + 2);
    const y = h - bh;
    const grad = ctx.createLinearGradient(0, y, 0, h);
    grad.addColorStop(0, color + 'cc');
    grad.addColorStop(1, color + '22');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect?.(x, y, barW, bh, 3) || ctx.rect(x, y, barW, bh);
    ctx.fill();
  });
}

// ── SECURITY AUDIT VIEW ───────────────────────────────────────
async function loadCybersecurityView() {
  switchToSubview('cyber', 'cyber-audit');
  await runSecurityAudit(false);
  await loadAttackStats();
}

async function runSecurityAudit(forceNew = false) {
  const btn = document.getElementById('run-audit-btn');
  if (btn) { btn.disabled = true; btn.textContent = '🔍 Running...'; }

  let data;
  if (forceNew) {
    // Full audit (runs system checks live)
    const res = await CYBER_API.get('/audit');
    data = res.data;
    cyberToast('Security audit complete', 'success');
  } else {
    // Try last audit first
    const res = await CYBER_API.get('/audit/last');
    data = res.data;
    if (!data) {
      // No previous audit, run one now
      const fresh = await CYBER_API.get('/audit');
      data = fresh.data;
    }
  }

  cyberState.auditData = data;
  renderAuditResults(data);

  if (btn) { btn.disabled = false; btn.textContent = '🔍 Run Full Audit'; }
}

function renderAuditResults(data) {
  if (!data) {
    document.getElementById('audit-results').innerHTML = '<p class="placeholder">No audit data. Click "Run Full Audit" to start.</p>';
    return;
  }

  const score = data.score || 0;
  const grade = data.grade || 'F';

  // Score gauge
  drawScoreGauge('security-score-canvas', score);
  const scoreEl = document.getElementById('security-score-num');
  if (scoreEl) {
    scoreEl.textContent = score;
    scoreEl.style.color = scoreColor(score);
  }
  const gradeEl = document.getElementById('security-grade');
  if (gradeEl) {
    gradeEl.textContent = grade;
    gradeEl.className = 'security-grade ' + gradeClass(grade);
  }

  // Last audit time
  const auditTime = document.getElementById('last-audit-time');
  if (auditTime) auditTime.textContent = data.timestamp ? formatTs(data.timestamp) : 'Just now';

  // Render audit sections
  const container = document.getElementById('audit-results');
  if (!container) return;

  const sections = [];

  // Firewall section
  const ufw = data.firewall?.ufw || {};
  const iptables = data.firewall?.iptables || {};
  sections.push(`
    <div class="audit-section">
      <h4 class="audit-section-title">🔥 Firewall</h4>
      <div class="audit-checks">
        ${auditCheck('UFW Status', ufw.active, ufw.active ? 'Active' : (ufw.status || 'Inactive'), 'high')}
        ${auditCheck('iptables', iptables.installed, iptables.installed ? `Policy: ${iptables.input_default_policy || 'UNKNOWN'}` : 'Not installed', 'medium')}
        ${(ufw.rules || []).slice(0, 5).map(r => `<div class="audit-rule"><span class="rule-num">[${r.num}]</span> <code>${r.rule}</code></div>`).join('')}
        ${(ufw.rules || []).length > 5 ? `<p class="placeholder">+${ufw.rules.length - 5} more rules</p>` : ''}
      </div>
    </div>
  `);

  // IDS/IPS section
  const f2b = data.ids_ips?.fail2ban || {};
  const cs = data.ids_ips?.crowdsec || {};
  sections.push(`
    <div class="audit-section">
      <h4 class="audit-section-title">🛡️ IDS / IPS</h4>
      <div class="audit-checks">
        ${auditCheck('Fail2Ban', f2b.installed, f2b.installed ? `v${f2b.version?.split(' ').pop() || '?'} — ${f2b.total_currently_banned || 0} IPs banned` : 'Not installed', 'high')}
        ${f2b.installed && (f2b.jails || []).map(j => `<div class="audit-jail"><span class="jail-name">${j.jail}</span> <span class="badge ${j.currently_banned > 0 ? 'badge-danger' : 'badge-success'}">${j.currently_banned} banned</span></div>`).join('')}
        ${auditCheck('CrowdSec', cs.installed, cs.installed ? `${cs.version || 'installed'} — ${cs.active_decisions || 0} decisions` : 'Not installed', 'high')}
      </div>
    </div>
  `);

  // SSH section
  const ssh = data.ssh || {};
  const sshIssues = ssh.issues || [];
  sections.push(`
    <div class="audit-section">
      <h4 class="audit-section-title">🔑 SSH Hardening</h4>
      <div class="audit-checks">
        ${auditCheck('Port', ssh.port !== 22, `Port ${ssh.port || 22}${ssh.port === 22 ? ' (default — consider changing)' : ' (custom ✓)'}`, 'medium')}
        ${auditCheck('Root Login', ssh.root_login === 'no', `PermitRootLogin: ${ssh.root_login || 'not_set'}`, 'high')}
        ${auditCheck('Password Auth', ssh.password_auth === 'no', `PasswordAuthentication: ${ssh.password_auth || 'not_set'}`, 'high')}
        ${auditCheck('MaxAuthTries', (ssh.max_auth_tries || 6) <= 3, `MaxAuthTries: ${ssh.max_auth_tries || 6}`, 'medium')}
        ${sshIssues.map(i => `<div class="audit-issue ${i.severity}">⚠️ ${i.msg}</div>`).join('')}
      </div>
    </div>
  `);

  // Kernel security section
  const kernel = data.kernel_security || [];
  sections.push(`
    <div class="audit-section">
      <h4 class="audit-section-title">⚙️ Kernel Security</h4>
      <div class="audit-checks">
        ${kernel.map(k => auditCheck(k.name, k.ok, `${k.description} (value: ${k.value ?? 'n/a'})`, k.severity)).join('')}
      </div>
    </div>
  `);

  // Open ports section
  const ports = data.open_ports || [];
  const dangerPorts = [21, 23, 3306, 5432, 6379, 27017];
  sections.push(`
    <div class="audit-section">
      <h4 class="audit-section-title">🔌 Open Ports (${ports.length})</h4>
      <div class="ports-grid">
        ${ports.map(p => `
          <div class="port-badge ${dangerPorts.includes(p.port) ? 'port-danger' : ''}">
            <span class="port-num">${p.port}</span>
            <span class="port-svc">${p.well_known || p.process || '?'}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `);

  // Antivirus / tools
  const clamav = data.antivirus?.clamav || {};
  const lynis = data.audit_tools?.lynis || {};
  const rk = data.audit_tools?.rootkit || {};
  sections.push(`
    <div class="audit-section">
      <h4 class="audit-section-title">🦠 Malware Protection</h4>
      <div class="audit-checks">
        ${auditCheck('ClamAV', clamav.installed, clamav.installed ? clamav.version || 'Installed' : 'Not installed', 'medium')}
        ${auditCheck('Lynis', lynis.installed, lynis.installed ? `Installed ${lynis.hardening_score ? `— score: ${lynis.hardening_score}` : ''}` : 'Not installed', 'medium')}
        ${auditCheck('chkrootkit', rk.chkrootkit, rk.chkrootkit ? 'Installed' : 'Not installed', 'low')}
        ${auditCheck('rkhunter', rk.rkhunter, rk.rkhunter ? 'Installed' : 'Not installed', 'low')}
      </div>
    </div>
  `);

  container.innerHTML = sections.join('');
}

function auditCheck(name, ok, description, severity) {
  const icon = ok ? '✅' : (severity === 'high' ? '🔴' : severity === 'medium' ? '🟡' : '🔵');
  return `
    <div class="audit-check ${ok ? 'ok' : 'fail ' + severity}">
      <span class="audit-check-icon">${icon}</span>
      <div class="audit-check-info">
        <span class="audit-check-name">${name}</span>
        <span class="audit-check-desc">${description}</span>
      </div>
    </div>
  `;
}

// ── ATTACK LOGS VIEW ──────────────────────────────────────────
async function loadAttackLogs(limit = 200) {
  const res = await CYBER_API.get(`/logs?limit=${limit}`);
  cyberState.attackLogs = res.data || [];
  renderAttackLogs();
}

async function loadAttackStats() {
  const res = await CYBER_API.get('/logs/stats');
  cyberState.attackStats = res.data;
  renderAttackStats(res.data);
}

function renderAttackStats(stats) {
  if (!stats) return;

  // Total
  const totalEl = document.getElementById('attack-total');
  if (totalEl) totalEl.textContent = stats.total || 0;

  // Top attacker IPs
  const topIpEl = document.getElementById('top-attacker-ips');
  if (topIpEl && stats.top_attacker_ips) {
    topIpEl.innerHTML = stats.top_attacker_ips.slice(0, 8).map(ip => `
      <div class="attacker-row">
        <div class="attacker-ip">
          <span class="threat-dot"></span>
          <code>${ip.ip}</code>
        </div>
        <div class="attacker-stats">
          <span class="attack-count">${ip.count}</span>
          <button class="btn btn-danger btn-xs" onclick="banIp('${ip.ip}')">🚫 Ban</button>
        </div>
      </div>
    `).join('') || '<p class="placeholder">No attack data yet</p>';
  }

  // Attack types breakdown
  const typesEl = document.getElementById('attack-types');
  if (typesEl && stats.by_type) {
    typesEl.innerHTML = stats.by_type.slice(0, 8).map(t => `
      <div class="attack-type-row">
        <span class="attack-type-name">${formatAttackType(t.type)}</span>
        <div class="attack-type-bar-wrap">
          <div class="attack-type-bar" style="width:${Math.round((t.count / (stats.total || 1)) * 100)}%;background:${attackTypeColor(t.type)};"></div>
        </div>
        <span class="attack-type-count">${t.count}</span>
      </div>
    `).join('') || '<p class="placeholder">No attack types logged</p>';
  }
}

function renderAttackLogs() {
  const container = document.getElementById('attack-log-list');
  if (!container) return;

  let logs = cyberState.attackLogs;
  if (cyberState.attackFilter !== 'all') {
    logs = logs.filter(e => e.type === cyberState.attackFilter);
  }

  if (logs.length === 0) {
    container.innerHTML = '<p class="placeholder">No attack events logged yet. Traffic monitor will populate this.</p>';
    return;
  }

  container.innerHTML = logs.slice(0, 100).map(event => `
    <div class="attack-event ${attackSeverityClass(event.type)}" data-ts="${event.ts}">
      <div class="event-time">${timeAgo(event.ts)}</div>
      <div class="event-type-badge" style="background:${attackTypeColor(event.type)}22;color:${attackTypeColor(event.type)}">
        ${attackTypeIcon(event.type)} ${formatAttackType(event.type)}
      </div>
      <div class="event-ip"><code>${event.ip || '--'}</code>${event.port ? `:${event.port}` : ''}</div>
      <div class="event-details">${event.details || ''}</div>
      <div class="event-action ${event.action}">
        ${actionBadge(event.action)}
      </div>
      <div class="event-actions-btns">
        ${event.action !== 'banned' ? `<button class="btn btn-danger btn-xs" onclick="banIp('${event.ip}')">Ban</button>` : ''}
        <button class="btn btn-ghost btn-xs" onclick="lookupIp('${event.ip}')">Lookup</button>
      </div>
    </div>
  `).join('');
}

function formatAttackType(type) {
  const map = {
    ssh_bruteforce: 'SSH Brute Force',
    ufw_block: 'UFW Block',
    ssh_login: 'SSH Login',
    manual_ban: 'Manual Ban',
    port_scan: 'Port Scan',
    brute_force: 'Brute Force',
  };
  return map[type] || type?.replace(/_/g, ' ') || 'Unknown';
}

function attackTypeColor(type) {
  const map = {
    ssh_bruteforce: '#ef4444',
    ufw_block: '#f97316',
    ssh_login: '#22c55e',
    manual_ban: '#a855f7',
    port_scan: '#f59e0b',
    brute_force: '#ef4444',
  };
  return map[type] || '#6b7280';
}

function attackTypeIcon(type) {
  const map = {
    ssh_bruteforce: '🔨',
    ufw_block: '🔥',
    ssh_login: '🔑',
    manual_ban: '🚫',
    port_scan: '🔭',
    brute_force: '💣',
  };
  return map[type] || '⚠️';
}

function attackSeverityClass(type) {
  if (['ssh_bruteforce', 'brute_force', 'port_scan'].includes(type)) return 'severity-high';
  if (['ufw_block', 'manual_ban'].includes(type)) return 'severity-medium';
  return 'severity-low';
}

function actionBadge(action) {
  const map = {
    banned: '<span class="badge badge-danger">Banned</span>',
    blocked: '<span class="badge badge-warning">Blocked</span>',
    allowed: '<span class="badge badge-success">Allowed</span>',
    detected: '<span class="badge badge-info">Detected</span>',
  };
  return map[action] || `<span class="badge">${action}</span>`;
}

async function banIp(ip) {
  if (!ip || ip === '--') return;
  if (!confirm(`Ban IP ${ip} via Fail2Ban?`)) return;
  const res = await CYBER_API.post('/fail2ban/ban', { ip });
  if (res.success) {
    cyberToast(`IP ${ip} banned successfully`, 'success');
    await loadAttackStats();
  } else {
    cyberToast(`Failed to ban ${ip}: ${res.error}`, 'error');
  }
}

async function lookupIp(ip) {
  if (!ip || ip === '--') return;
  window.open(`https://www.abuseipdb.com/check/${ip}`, '_blank');
}

// ── FIREWALL MANAGER ──────────────────────────────────────────
async function loadFirewallView() {
  const res = await CYBER_API.get('/firewall');
  if (!res.success) return cyberToast('Failed to load firewall data', 'error');
  cyberState.firewallData = res.data;
  renderFirewallData(res.data);
}

function renderFirewallData(data) {
  const container = document.getElementById('firewall-detail');
  if (!container) return;

  const ufw = data.ufw || {};
  const iptables = data.iptables || {};
  const f2b = data.fail2ban || {};
  const cs = data.crowdsec || {};

  const allJailBans = (f2b.jails || []).flatMap(j => (j.banned_ips || []).map(ip => ({ ip, jail: j.jail, count: j.currently_banned })));

  container.innerHTML = `
    <!-- UFW Status -->
    <div class="fw-section">
      <div class="fw-section-header">
        <span class="fw-section-icon">🔥</span>
        <h4>UFW — ${ufw.active ? '<span class="badge badge-success">Active</span>' : '<span class="badge badge-danger">Inactive</span>'}</h4>
        ${!ufw.active ? `<button class="btn btn-success btn-sm" id="ufw-enable-btn" onclick="enableUfw()">Enable UFW</button>` : ''}
      </div>
      <div class="fw-rules-list">
        ${(ufw.rules || []).length === 0 ? '<p class="placeholder">No UFW rules found</p>' : ''}
        ${(ufw.rules || []).map(r => `<div class="fw-rule"><span class="rule-num">[${r.num}]</span><code class="rule-text">${r.rule}</code></div>`).join('')}
      </div>
    </div>

    <!-- Add UFW Rule -->
    <div class="fw-section">
      <div class="fw-section-header">
        <span class="fw-section-icon">➕</span>
        <h4>Add UFW Rule</h4>
      </div>
      <div class="fw-add-rule">
        <select id="ufw-action" class="form-control" style="width:100px">
          <option value="allow">allow</option>
          <option value="deny">deny</option>
          <option value="reject">reject</option>
        </select>
        <input id="ufw-port" type="number" class="form-control" placeholder="Port" style="width:100px">
        <select id="ufw-proto" class="form-control" style="width:80px">
          <option value="tcp">tcp</option>
          <option value="udp">udp</option>
        </select>
        <input id="ufw-from" type="text" class="form-control" placeholder="From IP (any)" style="width:150px">
        <button class="btn btn-primary btn-sm" onclick="addUfwRule()">Add Rule</button>
      </div>
    </div>

    <!-- Fail2Ban Bans -->
    <div class="fw-section">
      <div class="fw-section-header">
        <span class="fw-section-icon">🛡️</span>
        <h4>Fail2Ban — ${f2b.installed ? `<span class="badge badge-success">Active</span>` : '<span class="badge badge-danger">Not Installed</span>'}</h4>
      </div>
      ${f2b.installed ? `
        <div class="f2b-jails">
          ${(f2b.jails || []).map(j => `
            <div class="f2b-jail">
              <div class="f2b-jail-header">
                <span class="jail-name">${j.jail}</span>
                <span class="badge ${j.currently_banned > 0 ? 'badge-danger' : 'badge-success'}">${j.currently_banned} currently banned</span>
                <span class="badge badge-info">${j.total_banned} total</span>
              </div>
              <div class="f2b-banned-ips">
                ${(j.banned_ips || []).slice(0, 10).map(ip => `
                  <div class="banned-ip">
                    <code>${ip}</code>
                    <button class="btn btn-ghost btn-xs" onclick="unbanIp('${ip}', '${j.jail}')">Unban</button>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('') || '<p class="placeholder">No jails configured</p>'}
        </div>
        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
          <input id="ban-ip-input" class="form-control" placeholder="IP to ban" style="width:160px">
          <select id="ban-jail-select" class="form-control" style="width:120px">
            ${(f2b.jails || [{ jail: 'sshd' }]).map(j => `<option>${j.jail}</option>`).join('')}
          </select>
          <button class="btn btn-danger btn-sm" onclick="manualBan()">🚫 Ban IP</button>
        </div>
      ` : '<p class="placeholder">Install Fail2Ban: sudo apt install fail2ban</p>'}
    </div>

    <!-- CrowdSec -->
    <div class="fw-section">
      <div class="fw-section-header">
        <span class="fw-section-icon">🌐</span>
        <h4>CrowdSec — ${cs.installed ? `<span class="badge badge-success">Installed</span> <span style="color:var(--text-muted);font-size:12px">${cs.version || ''}</span>` : '<span class="badge badge-danger">Not Installed</span>'}</h4>
      </div>
      ${cs.installed ? `<p style="color:var(--text-muted);font-size:13px">Active decisions: <strong>${cs.active_decisions || 0}</strong></p>` : '<p class="placeholder">Install CrowdSec: curl -s https://install.crowdsec.net | sudo sh</p>'}
    </div>
  `;
}

async function enableUfw() {
  const res = await CYBER_API.post('/ufw/enable');
  if (res.success) { cyberToast('UFW enabled!', 'success'); loadFirewallView(); }
  else cyberToast('Failed: ' + res.error, 'error');
}

async function addUfwRule() {
  const action = document.getElementById('ufw-action')?.value;
  const port = document.getElementById('ufw-port')?.value;
  const proto = document.getElementById('ufw-proto')?.value;
  const from = document.getElementById('ufw-from')?.value || 'any';
  if (!port) return cyberToast('Port required', 'error');
  const res = await CYBER_API.post('/ufw/rule', { action, port, proto, from });
  if (res.success) { cyberToast(`UFW rule added: ${action} ${port}/${proto}`, 'success'); loadFirewallView(); }
  else cyberToast('Failed: ' + res.error, 'error');
}

async function unbanIp(ip, jail) {
  const res = await CYBER_API.post('/fail2ban/unban', { ip, jail });
  if (res.success) { cyberToast(`${ip} unbanned from ${jail}`, 'success'); loadFirewallView(); }
  else cyberToast('Failed: ' + res.error, 'error');
}

async function manualBan() {
  const ip = document.getElementById('ban-ip-input')?.value?.trim();
  const jail = document.getElementById('ban-jail-select')?.value;
  if (!ip) return cyberToast('Enter an IP address', 'error');
  await banIp(ip);
  await loadFirewallView();
}

// ── SECURITY VAULT ────────────────────────────────────────────
async function loadVaultView() {
  const statusRes = await VAULT_API.get('/status');
  const status = statusRes.data || {};

  if (!status.initialized) {
    renderVaultSetup();
  } else if (!cyberState.vaultUnlocked) {
    renderVaultLock(status);
  } else {
    renderVaultDashboard();
    await loadVaultItems();
  }
}

function renderVaultSetup() {
  const container = document.getElementById('vault-content');
  if (!container) return;
  container.innerHTML = `
    <div class="vault-init">
      <div class="vault-init-icon">🔐</div>
      <h3>Initialize Security Vault</h3>
      <p style="color:var(--text-muted);margin-bottom:24px">Set a master password to create your encrypted local vault.<br>All credentials are encrypted with AES-256-GCM + PBKDF2.</p>
      <div class="vault-init-form">
        <input type="password" id="vault-master-pw" class="form-control" placeholder="Master Password (min 8 chars)" style="margin-bottom:12px">
        <input type="password" id="vault-master-pw2" class="form-control" placeholder="Confirm Master Password" style="margin-bottom:16px">
        <div class="pw-strength-bar" id="vault-pw-strength-bar"></div>
        <div id="vault-pw-strength-label" style="color:var(--text-muted);font-size:12px;margin-bottom:16px"></div>
        <button class="btn btn-primary btn-block" onclick="initVault()">Create Vault</button>
      </div>
    </div>
  `;

  document.getElementById('vault-master-pw')?.addEventListener('input', async (e) => {
    const pw = e.target.value;
    if (pw.length > 2) {
      const res = await fetch('/api/vault/check/strength', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) });
      const data = await res.json();
      const s = data.data;
      const bar = document.getElementById('vault-pw-strength-bar');
      const label = document.getElementById('vault-pw-strength-label');
      if (bar) { bar.style.width = s.score + '%'; bar.style.background = scoreColor(s.score); }
      if (label) label.textContent = `Strength: ${s.strength} (entropy: ${s.entropy} bits)`;
    }
  });
}

function renderVaultLock(status) {
  const container = document.getElementById('vault-content');
  if (!container) return;
  container.innerHTML = `
    <div class="vault-init">
      <div class="vault-init-icon">🔒</div>
      <h3>Vault Locked</h3>
      <p style="color:var(--text-muted);margin-bottom:8px">${status.item_count} encrypted items</p>
      <p style="color:var(--text-muted);margin-bottom:24px;font-size:12px">Created ${status.created_at ? formatTs(status.created_at) : 'unknown'}</p>
      <div class="vault-init-form">
        <input type="password" id="vault-unlock-pw" class="form-control" placeholder="Master Password" style="margin-bottom:16px">
        <button class="btn btn-primary btn-block" onclick="unlockVault()">🔓 Unlock Vault</button>
      </div>
    </div>
  `;
}

function renderVaultDashboard() {
  const container = document.getElementById('vault-content');
  if (!container) return;
  container.innerHTML = `
    <div class="vault-dashboard">
      <!-- Sidebar -->
      <div class="vault-sidebar">
        <div class="vault-search">
          <input type="text" id="vault-search-input" class="form-control" placeholder="🔍 Search..." oninput="searchVault(this.value)">
        </div>
        <div class="vault-folders">
          <div class="vault-folder ${!cyberState.activeVaultFolder ? 'active' : ''}" onclick="filterVault(null)">
            <span>🏠 All Items</span>
            <span class="folder-count" id="vault-all-count">0</span>
          </div>
          <div class="vault-folder-group-label">TYPES</div>
          <div class="vault-folder" onclick="filterVaultType('login')"><span>🔑 Logins</span></div>
          <div class="vault-folder" onclick="filterVaultType('api_key')"><span>🔐 API Keys</span></div>
          <div class="vault-folder" onclick="filterVaultType('ssh_key')"><span>🖥️ SSH Keys</span></div>
          <div class="vault-folder" onclick="filterVaultType('note')"><span>📝 Secure Notes</span></div>
          <div class="vault-folder" onclick="filterVaultType('server')"><span>🖧 Servers</span></div>
        </div>
        <div style="margin-top:auto;padding:12px">
          <button class="btn btn-ghost btn-sm btn-block" onclick="lockVault()">🔒 Lock Vault</button>
        </div>
      </div>

      <!-- Main vault area -->
      <div class="vault-main">
        <div class="vault-toolbar">
          <button class="btn btn-primary btn-sm" onclick="openAddItemModal()">➕ Add Item</button>
          <button class="btn btn-ghost btn-sm" onclick="openPasswordGenerator()">⚡ Generate</button>
          <button class="btn btn-ghost btn-sm" onclick="loadVaultItems()">↻ Refresh</button>
        </div>
        <div id="vault-items-list" class="vault-items-list"></div>
      </div>
    </div>
  `;
}

async function initVault() {
  const pw = document.getElementById('vault-master-pw')?.value;
  const pw2 = document.getElementById('vault-master-pw2')?.value;
  if (!pw || pw.length < 8) return cyberToast('Password must be at least 8 characters', 'error');
  if (pw !== pw2) return cyberToast('Passwords do not match', 'error');
  const res = await VAULT_API.post('/init', { master_password: pw });
  if (res.success) {
    cyberToast('Vault initialized! Now unlock it.', 'success');
    loadVaultView();
  } else {
    cyberToast('Error: ' + res.error, 'error');
  }
}

async function unlockVault() {
  const pw = document.getElementById('vault-unlock-pw')?.value;
  if (!pw) return cyberToast('Enter master password', 'error');
  const res = await VAULT_API.post('/unlock', { master_password: pw });
  if (res.success) {
    VAULT_API._token = res.data.token;
    cyberState.vaultUnlocked = true;
    cyberToast('Vault unlocked!', 'success');
    renderVaultDashboard();
    await loadVaultItems();
  } else {
    cyberToast('Invalid password: ' + res.error, 'error');
  }
}

async function lockVault() {
  await VAULT_API.post('/lock');
  VAULT_API._token = null;
  cyberState.vaultUnlocked = false;
  cyberState.vaultItems = [];
  cyberToast('Vault locked', 'info');
  loadVaultView();
}

async function loadVaultItems(filter = {}) {
  const params = new URLSearchParams(filter).toString();
  const res = await VAULT_API.get('/items' + (params ? '?' + params : ''));
  if (!res.success) {
    if (res.error?.includes('token') || res.error?.includes('expired')) {
      cyberState.vaultUnlocked = false;
      VAULT_API._token = null;
      loadVaultView();
    }
    return;
  }
  cyberState.vaultItems = res.data || [];
  renderVaultItems(cyberState.vaultItems);

  const countEl = document.getElementById('vault-all-count');
  if (countEl) countEl.textContent = cyberState.vaultItems.length;
}

function renderVaultItems(items) {
  const container = document.getElementById('vault-items-list');
  if (!container) return;

  if (items.length === 0) {
    container.innerHTML = '<p class="placeholder">No items yet. Click "+ Add Item" to get started.</p>';
    return;
  }

  container.innerHTML = items.map(item => `
    <div class="vault-item" onclick="openViewItemModal('${item.id}')">
      <div class="vault-item-icon">${vaultTypeIcon(item.type)}</div>
      <div class="vault-item-info">
        <span class="vault-item-name">${escHtml(item.name)}</span>
        <span class="vault-item-type">${item.type?.replace(/_/g, ' ')}</span>
        ${item.data?.username ? `<span class="vault-item-user">${escHtml(item.data.username)}</span>` : ''}
        ${item.data?.url ? `<span class="vault-item-url">${escHtml(item.data.url)}</span>` : ''}
      </div>
      <div class="vault-item-actions">
        ${item.data?.password || item.data?.token || item.data?.key ? `<button class="btn btn-ghost btn-xs" onclick="event.stopPropagation();copySecret('${item.id}')">📋 Copy</button>` : ''}
        <button class="btn btn-ghost btn-xs" onclick="event.stopPropagation();editVaultItem('${item.id}')">✏️</button>
        <button class="btn btn-danger btn-xs" onclick="event.stopPropagation();deleteVaultItem('${item.id}')">🗑️</button>
      </div>
    </div>
  `).join('');
}

function vaultTypeIcon(type) {
  const map = { login: '🔑', api_key: '🔐', ssh_key: '🖥️', note: '📝', server: '🖧', card: '💳', identity: '👤' };
  return map[type] || '🔒';
}

function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function filterVault(folder) {
  cyberState.activeVaultFolder = folder;
  loadVaultItems(folder ? { folder } : {});
}

function filterVaultType(type) {
  loadVaultItems({ type });
}

function searchVault(query) {
  cyberState.vaultSearch = query;
  loadVaultItems(query ? { search: query } : {});
}

function copySecret(id) {
  const item = cyberState.vaultItems.find(i => i.id === id);
  if (!item) return;
  const secret = item.data?.password || item.data?.token || item.data?.key || item.data?.secret;
  if (!secret) return cyberToast('No secret to copy', 'info');
  navigator.clipboard.writeText(secret).then(() => cyberToast('Copied to clipboard', 'success'));
}

async function deleteVaultItem(id) {
  if (!confirm('Delete this vault item?')) return;
  const res = await VAULT_API.del(`/items/${id}`);
  if (res.success) { cyberToast('Item deleted', 'success'); loadVaultItems(); }
  else cyberToast('Failed: ' + res.error, 'error');
}

function editVaultItem(id) {
  const item = cyberState.vaultItems.find(i => i.id === id);
  if (!item) return;
  openAddItemModal(item);
}

function openViewItemModal(id) {
  const item = cyberState.vaultItems.find(i => i.id === id);
  if (!item) return;
  openAddItemModal(item);
}

async function openAddItemModal(editItem = null) {
  const modal = document.getElementById('modal-overlay');
  const title = document.getElementById('modal-title');
  const body = document.getElementById('modal-body');
  const footer = document.getElementById('modal-footer');
  if (!modal) return;

  title.textContent = editItem ? '✏️ Edit Item' : '➕ Add Vault Item';
  body.innerHTML = `
    <div class="vault-form">
      <div class="form-row">
        <label>Type</label>
        <select id="vi-type" class="form-control" onchange="updateVaultFields()">
          <option value="login" ${editItem?.type === 'login' ? 'selected' : ''}>🔑 Login</option>
          <option value="api_key" ${editItem?.type === 'api_key' ? 'selected' : ''}>🔐 API Key</option>
          <option value="ssh_key" ${editItem?.type === 'ssh_key' ? 'selected' : ''}>🖥️ SSH Key</option>
          <option value="note" ${editItem?.type === 'note' ? 'selected' : ''}>📝 Secure Note</option>
          <option value="server" ${editItem?.type === 'server' ? 'selected' : ''}>🖧 Server</option>
        </select>
      </div>
      <div class="form-row">
        <label>Name</label>
        <input id="vi-name" type="text" class="form-control" placeholder="e.g. My Server SSH" value="${escHtml(editItem?.name || '')}">
      </div>
      <div id="vault-dynamic-fields"></div>
      ${editItem ? '' : `
        <div style="margin-top:8px">
          <button class="btn btn-ghost btn-sm" onclick="fillGeneratedPassword()">⚡ Generate Password</button>
        </div>
      `}
    </div>
  `;
  updateVaultFields(editItem?.data);
  footer.innerHTML = `
    <button class="btn btn-ghost" id="modal-close-btn">Cancel</button>
    <button class="btn btn-primary" onclick="${editItem ? `saveEditVaultItem('${editItem.id}')` : 'saveVaultItem()'}">
      ${editItem ? 'Update' : 'Save'}
    </button>
  `;
  modal.style.display = 'flex';
  document.getElementById('modal-close-btn').onclick = () => { modal.style.display = 'none'; };
  document.getElementById('modal-close').onclick = () => { modal.style.display = 'none'; };
}

function updateVaultFields(prefill = null) {
  const type = document.getElementById('vi-type')?.value || 'login';
  const container = document.getElementById('vault-dynamic-fields');
  if (!container) return;

  const fieldTemplates = {
    login: `
      <div class="form-row"><label>URL</label><input id="vi-url" class="form-control" placeholder="https://..." value="${escHtml(prefill?.url || '')}"></div>
      <div class="form-row"><label>Username</label><input id="vi-username" class="form-control" placeholder="username" value="${escHtml(prefill?.username || '')}"></div>
      <div class="form-row"><label>Password</label><div class="pw-field-wrap"><input id="vi-password" type="password" class="form-control" value="${escHtml(prefill?.password || '')}"><button class="btn btn-ghost btn-xs" onclick="togglePwVisibility('vi-password')">👁</button></div></div>
      <div class="form-row"><label>Notes</label><textarea id="vi-notes" class="form-control">${escHtml(prefill?.notes || '')}</textarea></div>
    `,
    api_key: `
      <div class="form-row"><label>Service</label><input id="vi-service" class="form-control" value="${escHtml(prefill?.service || '')}"></div>
      <div class="form-row"><label>Token / Key</label><div class="pw-field-wrap"><input id="vi-token" type="password" class="form-control" value="${escHtml(prefill?.token || '')}"><button class="btn btn-ghost btn-xs" onclick="togglePwVisibility('vi-token')">👁</button></div></div>
      <div class="form-row"><label>Expires</label><input id="vi-expires" type="date" class="form-control" value="${escHtml(prefill?.expires || '')}"></div>
      <div class="form-row"><label>Notes</label><textarea id="vi-notes" class="form-control">${escHtml(prefill?.notes || '')}</textarea></div>
    `,
    ssh_key: `
      <div class="form-row"><label>Host</label><input id="vi-host" class="form-control" value="${escHtml(prefill?.host || '')}"></div>
      <div class="form-row"><label>Port</label><input id="vi-ssh-port" type="number" class="form-control" value="${escHtml(prefill?.port || '22')}"></div>
      <div class="form-row"><label>Username</label><input id="vi-username" class="form-control" value="${escHtml(prefill?.username || '')}"></div>
      <div class="form-row"><label>Private Key Path</label><input id="vi-key-path" class="form-control" placeholder="~/.ssh/id_rsa" value="${escHtml(prefill?.key_path || '')}"></div>
      <div class="form-row"><label>Key Passphrase</label><div class="pw-field-wrap"><input id="vi-passphrase" type="password" class="form-control" value="${escHtml(prefill?.passphrase || '')}"><button class="btn btn-ghost btn-xs" onclick="togglePwVisibility('vi-passphrase')">👁</button></div></div>
    `,
    note: `
      <div class="form-row"><label>Note</label><textarea id="vi-content" class="form-control" style="height:150px">${escHtml(prefill?.content || '')}</textarea></div>
    `,
    server: `
      <div class="form-row"><label>IP / Host</label><input id="vi-host" class="form-control" value="${escHtml(prefill?.host || '')}"></div>
      <div class="form-row"><label>Root Password</label><div class="pw-field-wrap"><input id="vi-password" type="password" class="form-control" value="${escHtml(prefill?.password || '')}"><button class="btn btn-ghost btn-xs" onclick="togglePwVisibility('vi-password')">👁</button></div></div>
      <div class="form-row"><label>Control Panel URL</label><input id="vi-url" class="form-control" value="${escHtml(prefill?.url || '')}"></div>
      <div class="form-row"><label>Provider</label><input id="vi-provider" class="form-control" value="${escHtml(prefill?.provider || '')}"></div>
      <div class="form-row"><label>Notes</label><textarea id="vi-notes" class="form-control">${escHtml(prefill?.notes || '')}</textarea></div>
    `,
  };

  container.innerHTML = fieldTemplates[type] || '';
}

function togglePwVisibility(id) {
  const el = document.getElementById(id);
  if (el) el.type = el.type === 'password' ? 'text' : 'password';
}

async function fillGeneratedPassword() {
  const res = await VAULT_API.get('/generate/password');
  if (res.success) {
    const pwEl = document.getElementById('vi-password') || document.getElementById('vi-token') || document.getElementById('vi-passphrase');
    if (pwEl) { pwEl.value = res.data.password; pwEl.type = 'text'; }
    cyberToast(`Generated: ${res.data.strength} (${res.data.score}/100)`, 'success');
  }
}

function collectVaultItemData() {
  const type = document.getElementById('vi-type')?.value;
  const name = document.getElementById('vi-name')?.value?.trim();
  if (!name) throw new Error('Name is required');

  const data = {};
  ['url', 'username', 'password', 'notes', 'service', 'token', 'expires', 'host', 'port', 'key-path', 'passphrase', 'content', 'provider', 'ssh-port'].forEach(f => {
    const el = document.getElementById('vi-' + f);
    if (el && el.value) data[f.replace('-', '_')] = el.value;
  });

  return { type, name, data };
}

async function saveVaultItem() {
  try {
    const payload = collectVaultItemData();
    const res = await VAULT_API.post('/items', payload);
    if (res.success) {
      cyberToast('Item saved!', 'success');
      document.getElementById('modal-overlay').style.display = 'none';
      loadVaultItems();
    } else throw new Error(res.error);
  } catch (err) {
    cyberToast('Error: ' + err.message, 'error');
  }
}

async function saveEditVaultItem(id) {
  try {
    const payload = collectVaultItemData();
    const res = await VAULT_API.put(`/items/${id}`, payload);
    if (res.success) {
      cyberToast('Item updated!', 'success');
      document.getElementById('modal-overlay').style.display = 'none';
      loadVaultItems();
    } else throw new Error(res.error);
  } catch (err) {
    cyberToast('Error: ' + err.message, 'error');
  }
}

// ── Password Generator Modal ───────────────────────────────────
async function openPasswordGenerator() {
  const modal = document.getElementById('modal-overlay');
  if (!modal) return;
  document.getElementById('modal-title').textContent = '⚡ Password Generator';
  document.getElementById('modal-body').innerHTML = `
    <div class="pw-gen-modal">
      <div class="form-row"><label>Length: <span id="pw-len-val">20</span></label>
        <input type="range" id="pw-len" min="8" max="64" value="20" oninput="document.getElementById('pw-len-val').textContent=this.value;generatePassword()">
      </div>
      <div class="pw-gen-options">
        <label><input type="checkbox" id="pw-upper" checked onchange="generatePassword()"> Uppercase</label>
        <label><input type="checkbox" id="pw-lower" checked onchange="generatePassword()"> Lowercase</label>
        <label><input type="checkbox" id="pw-nums" checked onchange="generatePassword()"> Numbers</label>
        <label><input type="checkbox" id="pw-syms" checked onchange="generatePassword()"> Symbols</label>
      </div>
      <div class="pw-gen-result">
        <input type="text" id="pw-gen-output" class="form-control" readonly style="font-family:monospace;font-size:14px;letter-spacing:1px">
        <button class="btn btn-ghost btn-sm" onclick="copyGenPassword()">📋 Copy</button>
        <button class="btn btn-ghost btn-sm" onclick="generatePassword()">↻</button>
      </div>
      <div class="pw-strength-bar" id="gen-strength-bar" style="height:4px;border-radius:2px;margin-top:8px"></div>
      <p id="gen-strength-label" style="color:var(--text-muted);font-size:12px;margin-top:4px"></p>
      
      <hr style="border-color:rgba(255,255,255,0.08);margin:16px 0">
      <h4 style="margin-bottom:12px">Passphrase</h4>
      <div style="display:flex;gap:8px;align-items:center;margin-bottom:12px">
        <label>Words: </label>
        <select id="pp-words" class="form-control" style="width:80px" onchange="generatePassphrase()">
          <option value="3">3</option>
          <option value="4" selected>4</option>
          <option value="5">5</option>
          <option value="6">6</option>
        </select>
        <button class="btn btn-ghost btn-sm" onclick="generatePassphrase()">Generate</button>
      </div>
      <div class="pw-gen-result">
        <input type="text" id="pp-gen-output" class="form-control" readonly style="font-family:monospace">
        <button class="btn btn-ghost btn-sm" onclick="copyPassphrase()">📋 Copy</button>
      </div>
    </div>
  `;
  document.getElementById('modal-footer').innerHTML = `<button class="btn btn-ghost" onclick="document.getElementById('modal-overlay').style.display='none'">Close</button>`;
  modal.style.display = 'flex';
  document.getElementById('modal-close').onclick = () => { modal.style.display = 'none'; };
  generatePassword();
  generatePassphrase();
}

async function generatePassword() {
  const length = document.getElementById('pw-len')?.value || 20;
  const upper = document.getElementById('pw-upper')?.checked !== false;
  const lower = document.getElementById('pw-lower')?.checked !== false;
  const numbers = document.getElementById('pw-nums')?.checked !== false;
  const symbols = document.getElementById('pw-syms')?.checked !== false;
  const params = new URLSearchParams({ length, upper, lower, numbers, symbols });
  const res = await VAULT_API.get('/generate/password?' + params);
  if (res.success) {
    const out = document.getElementById('pw-gen-output');
    if (out) out.value = res.data.password;
    const bar = document.getElementById('gen-strength-bar');
    if (bar) { bar.style.width = res.data.score + '%'; bar.style.background = scoreColor(res.data.score); }
    const lbl = document.getElementById('gen-strength-label');
    if (lbl) lbl.textContent = `Strength: ${res.data.strength} (${res.data.score}/100) — entropy: ${res.data.entropy} bits`;
  }
}

async function generatePassphrase() {
  const words = document.getElementById('pp-words')?.value || 4;
  const res = await VAULT_API.get('/generate/passphrase?words=' + words);
  if (res.success) {
    const out = document.getElementById('pp-gen-output');
    if (out) out.value = res.data.passphrase;
  }
}

function copyGenPassword() {
  const val = document.getElementById('pw-gen-output')?.value;
  if (val) { navigator.clipboard.writeText(val); cyberToast('Copied!', 'success'); }
}

function copyPassphrase() {
  const val = document.getElementById('pp-gen-output')?.value;
  if (val) { navigator.clipboard.writeText(val); cyberToast('Copied!', 'success'); }
}

// ── Sub-view navigation ────────────────────────────────────────
function switchToSubview(view, subview) {
  document.querySelectorAll('.cyber-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.subview === subview);
  });
  document.querySelectorAll('.cyber-subview').forEach(sv => {
    sv.style.display = sv.id === subview ? 'block' : 'none';
  });
}

// ── Hook into existing switchView ─────────────────────────────
const _origLoadViewData = window.loadViewData;
if (typeof loadViewData === 'function') {
  const _orig = loadViewData;
  window.loadViewData = function(view) {
    if (view === 'cybersec') { loadCybersecurityView(); return; }
    if (view === 'vault') { loadVaultView(); return; }
    _orig(view);
  };
}

// ── Auto-init on first load ────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Cyber tabs
  document.querySelectorAll('.cyber-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const subview = tab.dataset.subview;
      switchToSubview('cyber', subview);
      if (subview === 'cyber-audit') { runSecurityAudit(false); loadAttackStats(); }
      if (subview === 'cyber-logs') loadAttackLogs();
      if (subview === 'cyber-firewall') loadFirewallView();
    });
  });

  // Vault nav
  document.querySelectorAll('.nav-item').forEach(item => {
    if (item.dataset.view === 'cybersec') {
      item.addEventListener('click', () => loadCybersecurityView());
    }
    if (item.dataset.view === 'vault') {
      item.addEventListener('click', () => loadVaultView());
    }
  });
});
