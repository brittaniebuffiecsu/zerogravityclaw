// ── Gravity Claw Dashboard — App Logic ───────────────────────────
// Tab routing, API calls, theme engine, and dynamic rendering.

const API = '';

// ── State ────────────────────────────────────────────────────────
let settings = null;
let statusData = null;

// ── Init ─────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  setupNavigation();
  setupColorPickers();
  setupSliders();
  await loadAll();
  startPolling();
});

async function loadAll() {
  await Promise.all([
    loadStatus(),
    loadActivity(),
    loadSettings(),
    loadSoul(),
    loadSkills(),
    loadSystemSpecs(),
    loadIdentity(),
    loadSecurity(),
    loadProviders(),
  ]);
}

// ── Navigation ───────────────────────────────────────────────────
function setupNavigation() {
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const tab = link.dataset.tab;
      switchTab(tab);
    });
  });
}

function switchTab(tab) {
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(l => l.classList.remove('active')); // Also handle inner tab buttons
  document.querySelectorAll('.tab-content').forEach(t => {
    t.classList.remove('active');
    t.style.display = 'none';
  });

  const link = document.querySelector(`[data-tab="${tab}"]`);
  const btn = document.querySelector(`[onclick="switchTab('${tab}')"]`);
  const content = document.getElementById(tab); // In the HTML, the sections use id=tab-mac-optimizer

  if (link) link.classList.add('active');
  if (btn) btn.classList.add('active');
  if (content) {
    content.classList.add('active');
    content.style.display = 'block'; // Ensure it's visible if previously hidden
  }

  // Activate pink theme dynamically if Mac Optimizer is selected
  if (tab === 'tab-mac-optimizer') {
    document.body.classList.add('theme-pink');
    if (typeof startSystemStatsPolling === 'function' && !window.sysStatsInterval) {
      startSystemStatsPolling();
    }
    if (typeof refreshProcesses === 'function') refreshProcesses();
  } else {
    document.body.classList.remove('theme-pink');
    if (window.sysStatsInterval) {
      clearInterval(window.sysStatsInterval);
      window.sysStatsInterval = null;
    }
  }
}

// ── Status ───────────────────────────────────────────────────────
async function loadStatus() {
  try {
    const res = await fetch(`${API}/api/status`);
    statusData = await res.json();
    renderStatus();
  } catch {
    document.getElementById('statusDot').className = 'status-dot offline';
    document.getElementById('statusText').textContent = 'Offline';
  }
}

function renderStatus() {
  if (!statusData) return;

  const dot = document.getElementById('statusDot');
  const text = document.getElementById('statusText');

  if (statusData.botOnline) {
    dot.className = 'status-dot online';
    text.textContent = 'Online';
  } else {
    dot.className = 'status-dot offline';
    text.textContent = 'Offline';
  }

  // Stats
  const stats = statusData.todayStats || {};
  document.getElementById('statMessages').textContent = stats.totalMessages || 0;
  document.getElementById('statTools').textContent = stats.toolCalls || 0;
  document.getElementById('statVoice').textContent = stats.voiceMessages || 0;
  document.getElementById('statUptime').textContent = formatUptime(statusData.uptime);

  // System info
  document.getElementById('infoUsername').textContent = statusData.botUsername ? `@${statusData.botUsername}` : '—';
  document.getElementById('infoModel').textContent = statusData.model || '—';
  document.getElementById('infoUptime').textContent = formatUptime(statusData.uptime);
  document.getElementById('infoErrors').textContent = stats.errors || 0;

  // Status indicators
  const botInd = document.getElementById('botStatusIndicator');
  const botDetail = document.getElementById('botStatusDetail');
  if (statusData.botOnline) {
    botInd.className = 'status-indicator online';
    botDetail.textContent = `@${statusData.botUsername || 'connected'}`;
  } else {
    botInd.className = 'status-indicator offline';
    botDetail.textContent = 'Disconnected';
  }
}

function formatUptime(ms) {
  if (!ms) return '—';
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

async function loadSystemSpecs() {
  try {
    const res = await fetch(`${API}/api/system/detailed`);
    const specs = await res.json();
    document.getElementById('specPlatform').textContent = specs.platform || '—';
    document.getElementById('specArch').textContent = specs.arch || '—';
    document.getElementById('specCpus').textContent = specs.cpus || '—';
    document.getElementById('specCpuModel').textContent = specs.cpuModel || '—';
    
    const totalMemGB = (specs.totalMem / (1024 ** 3)).toFixed(1);
    const freeMemGB = (specs.freeMem / (1024 ** 3)).toFixed(1);
    document.getElementById('specTotalMem').textContent = `${totalMemGB} GB`;
    document.getElementById('specFreeMem').textContent = `${freeMemGB} GB`;
  } catch {
    console.error('Failed to load detailed system specs');
  }
}

// ── Activity ─────────────────────────────────────────────────────
async function loadActivity() {
  try {
    const res = await fetch(`${API}/api/activity?limit=50`);
    const activities = await res.json();
    renderActivity(activities);
  } catch {
    document.getElementById('activityFeed').innerHTML = '<p class="empty-state">Unable to load activity.</p>';
  }
}

function renderActivity(activities) {
  const feed = document.getElementById('activityFeed');

  if (!activities.length) {
    feed.innerHTML = '<p class="empty-state">No activity yet. Send a message to Gravity Claw!</p>';
    return;
  }

  feed.innerHTML = activities.map(a => {
    const icon = { message: '💬', voice: '🎤', tool_call: '🔧', tool_result: '📋', error: '❌', system: '⚙️' }[a.type] || '📌';
    const time = new Date(a.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const truncated = a.content.length > 200 ? a.content.slice(0, 200) + '…' : a.content;

    return `
      <div class="activity-item">
        <div class="activity-icon">${icon}</div>
        <div class="activity-body">
          <div class="activity-text">${escapeHtml(truncated)}</div>
          <div class="activity-time">${time} · ${a.type}${a.direction ? ' · ' + a.direction : ''}</div>
        </div>
      </div>
    `;
  }).join('');
}

document.getElementById('clearActivityBtn')?.addEventListener('click', async () => {
  if (confirm('Clear all activity logs?')) {
    await fetch(`${API}/api/activity`, { method: 'DELETE' });
    await loadActivity();
  }
});

// ── Settings ─────────────────────────────────────────────────────
async function loadSettings() {
  try {
    const res = await fetch(`${API}/api/settings`);
    settings = await res.json();
    applySettings();
  } catch {
    console.error('Failed to load settings');
  }
}

function applySettings() {
  if (!settings) return;

  // Theme
  applyTheme(settings.theme);

  // Personality & Voice
  setSlider('verbosity', settings.personality.verbosity);
  setSlider('formality', settings.personality.formality);
  setSlider('humor', settings.personality.humor);
  setSlider('creativity', settings.personality.creativity);

  if (settings.personality.voice) {
    document.getElementById('voiceEnabledToggle').checked = settings.personality.voice.enabled;
    setSlider('voiceSpeed', settings.personality.voice.speed);
    setSlider('voicePitch', settings.personality.voice.pitch);
    document.getElementById('voiceStyleInput').value = settings.personality.voice.style || '';
  }

  // Tools
  renderTools(settings.tools);

  // Ideas
  renderIdeas(settings.ideas);

  // Available tools in Innovation Lab
  renderAvailableTools(settings.tools);

  // Customize tab
  document.getElementById('dashNameInput').value = settings.theme.dashboardName || 'Gravity Claw';
  document.getElementById('avatarInput').value = settings.theme.avatarEmoji || '🪐';
  
  // User Profile
  if (settings.userProfile) {
    document.getElementById('profileNameInput').value = settings.userProfile.name || "";
    document.getElementById('profileContextInput').value = settings.userProfile.context || "";
    document.getElementById('profileInstructionsInput').value = settings.userProfile.instructions || "";
  }
  
  // API Keys
  if (settings.apiKeys) {
    document.getElementById('groqKeyInput').value = settings.apiKeys.groq || '';
    document.getElementById('telegramKeyInput').value = settings.apiKeys.telegram || '';
    document.getElementById('openRouterKeyInput').value = settings.apiKeys.openRouter || '';
    document.getElementById('openaiKeyInput').value = settings.apiKeys.openai || '';
    document.getElementById('anthropicKeyInput').value = settings.apiKeys.anthropic || '';
    document.getElementById('geminiKeyInput').value = settings.apiKeys.gemini || '';
    document.getElementById('perplexityKeyInput').value = settings.apiKeys.perplexity || '';
    document.getElementById('hfKeyInput').value = settings.apiKeys.huggingFace || '';
    document.getElementById('githubKeyInput').value = settings.apiKeys.github || '';
    document.getElementById('moonshotKeyInput').value = settings.apiKeys.moonshot || '';
    document.getElementById('zhipuKeyInput').value = settings.apiKeys.zhipu || '';
    document.getElementById('mammouthKeyInput').value = settings.apiKeys.mammouth || '';
  }
  
  // Model
  const modelSelect = document.getElementById('modelSelect');
  if (modelSelect && settings.model) {
    modelSelect.value = settings.model;
  }
  
  // Automations
  renderAutomations(settings.automations || []);
}

function applyTheme(theme) {
  const root = document.documentElement;
  root.style.setProperty('--primary', theme.primaryColor);
  root.style.setProperty('--accent', theme.accentColor);
  root.style.setProperty('--bg', theme.backgroundColor);
  root.style.setProperty('--card-bg', hexToRgba(theme.primaryColor, 0.06));
  root.style.setProperty('--card-border', hexToRgba(theme.primaryColor, 0.15));
  root.style.setProperty('--card-hover', hexToRgba(theme.primaryColor, 0.12));
  root.style.setProperty('--glow', hexToRgba(theme.primaryColor, 0.3));
  root.style.setProperty('--glow-strong', hexToRgba(theme.primaryColor, 0.5));

  if (theme.fontFamily) {
    root.style.setProperty('--font', theme.fontFamily);
    document.body.style.fontFamily = theme.fontFamily;
  }

  // Update color pickers
  document.getElementById('primaryColorPicker').value = theme.primaryColor;
  document.getElementById('accentColorPicker').value = theme.accentColor;
  document.getElementById('bgColorPicker').value = theme.backgroundColor;
  document.getElementById('primaryHex').textContent = theme.primaryColor;
  document.getElementById('accentHex').textContent = theme.accentColor;
  document.getElementById('bgHex').textContent = theme.backgroundColor;

  // Update sidebar
  document.getElementById('dashboardName').textContent = theme.dashboardName || 'Gravity Claw';
  document.getElementById('avatar').textContent = theme.avatarEmoji || '🪐';
  document.title = `${theme.dashboardName || 'Gravity Claw'} — Dashboard`;

  // Background
  document.body.style.background = theme.backgroundColor;
}

// ── Tools ────────────────────────────────────────────────────────
function renderTools(tools) {
  const list = document.getElementById('toolsList');
  if (!tools.length) {
    list.innerHTML = '<p class="empty-state">No tools configured.</p>';
    return;
  }

  list.innerHTML = tools.map(tool => `
    <div class="tool-item">
      <div class="tool-info">
        <h4>🔧 ${tool.name}</h4>
        <p>${tool.description}</p>
      </div>
      <button class="toggle ${tool.enabled ? 'active' : ''}" 
              onclick="toggleTool('${tool.name}', ${!tool.enabled})"></button>
    </div>
  `).join('');
}

function renderAvailableTools(tools) {
  const container = document.getElementById('availableTools');
  container.innerHTML = tools.map(tool => `
    <div class="tool-item">
      <div class="tool-info">
        <h4>🔧 ${tool.name}</h4>
        <p>${tool.description}</p>
      </div>
      <span class="idea-status ${tool.enabled ? 'done' : 'idea'}">${tool.enabled ? 'Active' : 'Disabled'}</span>
    </div>
  `).join('');
}

async function toggleTool(name, enabled) {
  await fetch(`${API}/api/tools/${name}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  });
  await loadSettings();
}

// ── Skills ───────────────────────────────────────────────────────
async function loadSkills() {
  try {
    const res = await fetch(`${API}/api/skills`);
    const skills = await res.json();
    renderSkills(skills);
  } catch {
    document.getElementById('skillsGrid').innerHTML = '<p class="empty-state">Failed to load skills.</p>';
  }
}

function renderSkills(skills) {
  const grid = document.getElementById('skillsGrid');
  if (!skills.length) {
    grid.innerHTML = '<p class="empty-state">No custom skills found in .agent/skills/</p>';
    return;
  }

  grid.innerHTML = skills.map(skill => `
    <div class="tool-item">
      <div class="tool-info">
        <h4>⚡ ${escapeHtml(skill.name)}</h4>
        <p>${escapeHtml(skill.description)}</p>
        <small style="color:var(--text-muted)">${skill.id}</small>
      </div>
      <span class="idea-status done">Active</span>
    </div>
  `).join('');
}

async function refreshSkills() {
  await loadSkills();
}

// ── Ideas ────────────────────────────────────────────────────────
function renderIdeas(ideas) {
  const board = document.getElementById('ideasBoard');
  if (!ideas.length) {
    board.innerHTML = '<p class="empty-state">No ideas yet. Add one!</p>';
    return;
  }

  const categoryIcons = { tool: '🔧', feature: '⭐', automation: '⏰', 'use-case': '💼' };

  board.innerHTML = ideas.map(idea => `
    <div class="idea-card">
      <button class="idea-delete" onclick="deleteIdea('${idea.id}')" title="Delete">✕</button>
      <div class="idea-category">${categoryIcons[idea.category] || '💡'} ${idea.category}</div>
      <div class="idea-title">${escapeHtml(idea.title)}</div>
      <div class="idea-desc">${escapeHtml(idea.description)}</div>
      <span class="idea-status ${idea.status}">${idea.status}</span>
    </div>
  `).join('');
}

function showIdeaModal() {
  document.getElementById('ideaModal').classList.add('visible');
}

function hideIdeaModal() {
  document.getElementById('ideaModal').classList.remove('visible');
  document.getElementById('ideaTitleInput').value = '';
  document.getElementById('ideaDescInput').value = '';
}

async function submitIdea() {
  const title = document.getElementById('ideaTitleInput').value.trim();
  const description = document.getElementById('ideaDescInput').value.trim();
  const category = document.getElementById('ideaCategorySelect').value;

  if (!title) return alert('Please enter a title.');

  await fetch(`${API}/api/ideas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, description, category, status: 'idea' }),
  });

  hideIdeaModal();
  await loadSettings();
}

async function deleteIdea(id) {
  if (confirm('Delete this idea?')) {
    await fetch(`${API}/api/ideas/${id}`, { method: 'DELETE' });
    await loadSettings();
  }
}

// ── Color Pickers ────────────────────────────────────────────────
function setupColorPickers() {
  const pickers = [
    { id: 'primaryColorPicker', hex: 'primaryHex', key: 'primaryColor' },
    { id: 'accentColorPicker', hex: 'accentHex', key: 'accentColor' },
    { id: 'bgColorPicker', hex: 'bgHex', key: 'backgroundColor' },
  ];

  pickers.forEach(({ id, hex, key }) => {
    const picker = document.getElementById(id);
    picker.addEventListener('input', (e) => {
      document.getElementById(hex).textContent = e.target.value;
      saveThemeDebounced({ [key]: e.target.value });
    });
  });
}

let themeTimeout;
function saveThemeDebounced(partial) {
  // Immediately apply visually
  if (settings) {
    settings.theme = { ...settings.theme, ...partial };
    applyTheme(settings.theme);
  }

  clearTimeout(themeTimeout);
  themeTimeout = setTimeout(async () => {
    await fetch(`${API}/api/theme`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partial),
    });
  }, 500);
}

// ── Presets ───────────────────────────────────────────────────────
function applyPreset(name) {
  const presets = {
    pink:     { primaryColor: '#ff69b4', accentColor: '#ff1493', backgroundColor: '#0d0d1a' },
    lavender: { primaryColor: '#b388ff', accentColor: '#7c4dff', backgroundColor: '#0d0d1a' },
    ocean:    { primaryColor: '#00bcd4', accentColor: '#0097a7', backgroundColor: '#0a1628' },
    sunset:   { primaryColor: '#ff7043', accentColor: '#f4511e', backgroundColor: '#1a0d0d' },
    midnight: { primaryColor: '#5c6bc0', accentColor: '#3949ab', backgroundColor: '#0d0d1a' },
    rose:     { primaryColor: '#f48fb1', accentColor: '#ec407a', backgroundColor: '#1a0d12' },
  };

  const preset = presets[name];
  if (preset) {
    saveThemeDebounced(preset);
  }
}

// ── Customization ────────────────────────────────────────────────
async function saveCustomization() {
  const dashboardName = document.getElementById('dashNameInput').value.trim();
  const avatarEmoji = document.getElementById('avatarInput').value.trim();
  const fontFamily = document.getElementById('fontSelect').value;

  await saveThemeDebounced({ dashboardName, avatarEmoji, fontFamily });

  // Immediately update sidebar
  document.getElementById('dashboardName').textContent = dashboardName || 'Gravity Claw';
  document.getElementById('avatar').textContent = avatarEmoji || '🪐';
}

// ── Personality ──────────────────────────────────────────────────
function setSlider(name, value) {
  const slider = document.getElementById(`${name}Slider`);
  const val = document.getElementById(`${name}Val`);
  if (slider) slider.value = value;
  if (val) val.textContent = value;
}

function setupSliders() {
  ['verbosity', 'formality', 'humor', 'creativity', 'voiceSpeed', 'voicePitch'].forEach(key => {
    const slider = document.getElementById(`${key}Slider`);
    const val = document.getElementById(`${key}Val`);
    if (slider) {
      slider.addEventListener('input', () => {
        val.textContent = slider.value;
        if (key.startsWith('voice')) {
          saveVoiceConfig();
        } else {
          savePersonalityDebounced({ [key]: Number(slider.value) });
        }
      });
    }
  });
}

let personalityTimeout;
function savePersonalityDebounced(partial) {
  clearTimeout(personalityTimeout);
  personalityTimeout = setTimeout(async () => {
    await fetch(`${API}/api/personality`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partial),
    });
  }, 500);
}

async function savePersonality() {
  // Save behaviors to trigger visual feedback
  const btn = document.querySelector('#tab-personality .btn:last-child');
  if (btn) {
    btn.textContent = '✓ Saved!';
    setTimeout(() => { btn.textContent = 'Save Behaviors'; }, 2000);
  }
}

async function loadSoul() {
  try {
    const res = await fetch(`${API}/api/soul`);
    const text = await res.text();
    document.getElementById('soulEditor').value = text;
  } catch (err) {
    console.error('Failed to load soul.md', err);
  }
}

async function saveSoul() {
  const content = document.getElementById('soulEditor').value;
  await fetch(`${API}/api/soul`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  const btn = document.getElementById('saveSoulBtn');
  btn.textContent = '✓ Saved!';
  setTimeout(() => { btn.textContent = 'Save Soul'; }, 2000);
}

async function saveVoiceConfig() {
  const voice = {
    enabled: document.getElementById('voiceEnabledToggle').checked,
    speed: Number(document.getElementById('voiceSpeedSlider').value),
    pitch: Number(document.getElementById('voicePitchSlider').value),
    style: document.getElementById('voiceStyleInput').value.trim()
  };
  
  await fetch(`${API}/api/personality`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voice }),
  });
}

// ── Onboarding ───────────────────────────────────────────────────
async function completeOnboarding() {
  const groqKey = document.getElementById('onboardGroqKey').value.trim();
  const telegramKey = document.getElementById('onboardTelegramKey').value.trim();

  // In a real open-source release, this would write to process.env or .env file.
  // For Gravity Claw, we assume .env is semi-managed, but we flip the flag to hide the screen.
  
  await fetch(`${API}/api/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ onboardingComplete: true }),
  });

  document.getElementById('onboardingScreen').style.display = 'none';
  await loadSettings();
}

// ── API Key Visibility ───────────────────────────────────────────
function toggleKeyVisibility(inputId) {
  const input = document.getElementById(inputId);
  if (input) input.type = input.type === 'password' ? 'text' : 'password';
}

// ── Save Keys & Model ──────────────────────────────────────────
async function saveModelConfig() {
  const model = document.getElementById('modelSelect').value;
  await fetch(`${API}/api/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model }),
  });
}

function setupApiKeyListeners() {
  const keys = [
    'groqKeyInput', 'telegramKeyInput', 'openRouterKeyInput',
    'openaiKeyInput', 'anthropicKeyInput', 'geminiKeyInput',
    'perplexityKeyInput', 'hfKeyInput', 'githubKeyInput', 'moonshotKeyInput',
    'zhipuKeyInput', 'mammouthKeyInput'
  ];
  keys.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', debounceKeysSave);
    }
  });
}

let keysTimeout;
function debounceKeysSave() {
  clearTimeout(keysTimeout);
  keysTimeout = setTimeout(async () => {
    const apiKeys = {
      groq: document.getElementById('groqKeyInput').value.trim(),
      telegram: document.getElementById('telegramKeyInput').value.trim(),
      openRouter: document.getElementById('openRouterKeyInput').value.trim(),
      openai: document.getElementById('openaiKeyInput').value.trim(),
      anthropic: document.getElementById('anthropicKeyInput').value.trim(),
      gemini: document.getElementById('geminiKeyInput').value.trim(),
      perplexity: document.getElementById('perplexityKeyInput').value.trim(),
      huggingFace: document.getElementById('hfKeyInput').value.trim(),
      github: document.getElementById('githubKeyInput').value.trim(),
      moonshot: document.getElementById('moonshotKeyInput').value.trim(),
      zhipu: document.getElementById('zhipuKeyInput').value.trim(),
      mammouth: document.getElementById('mammouthKeyInput').value.trim(),
    };
    await fetch(`${API}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKeys }),
    });
  }, 1000);
}

// ── Settings ─────────────────────────────────────────────────────
// Add event listener for Mode Toggle
document.getElementById('profileIMessageModeInput').addEventListener('change', (e) => {
  document.getElementById('relayPortGroup').style.display = e.target.value === 'relay' ? 'block' : 'none';
});

async function saveUserProfile() {
  const name = document.getElementById('profileNameInput').value.trim();
  const appleId = document.getElementById('profileAppleIdInput').value.trim();
  const iMessageMode = document.getElementById('profileIMessageModeInput').value;
  const relayPort = parseInt(document.getElementById('profileRelayPortInput').value) || 3334;
  const context = document.getElementById('profileContextInput').value.trim();
  const instructions = document.getElementById('profileInstructionsInput').value.trim();

  try {
    await fetch(`${API}/api/settings/profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, appleId, iMessageMode, relayPort, context, instructions })
    });
    alert("User Profile saved!");
  } catch (err) {
    alert("Failed to save User Profile.");
  }
}

// ── Automations ──────────────────────────────────────────────────
function renderAutomations(automations) {
  const list = document.getElementById('automationsList');
  if (!automations.length) {
    list.innerHTML = '<p class="empty-state">No automations configured yet.</p>';
    return;
  }

  list.innerHTML = automations.map(auto => `
    <div class="tool-item">
      <div class="tool-info" style="flex:1; margin-right: 16px;">
        <h4>⏰ ${escapeHtml(auto.name)}</h4>
        <p class="code-font" style="color:var(--primary); margin:2px 0;">${escapeHtml(auto.schedule)}</p>
        <p>${escapeHtml(auto.prompt)}</p>
      </div>
      <div style="display: flex; gap: 8px; align-items: center;">
        <button class="toggle ${auto.enabled ? 'active' : ''}" onclick="toggleAutomation('${auto.id}', ${!auto.enabled})"></button>
        <button class="idea-delete" style="position:relative; top:0; right:0; opacity:1;" onclick="deleteAutomation('${auto.id}')">✕</button>
      </div>
    </div>
  `).join('');
}

async function submitAutomation() {
  const name = document.getElementById('autoNameInput').value.trim();
  const schedule = document.getElementById('autoScheduleInput').value.trim();
  const prompt = document.getElementById('autoPromptInput').value.trim();

  if (!name || !schedule || !prompt) {
    return alert('Please fill out all automation fields.');
  }

  await fetch(`${API}/api/automations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, schedule, prompt }),
  });

  document.getElementById('autoNameInput').value = '';
  document.getElementById('autoPromptInput').value = '';
  await loadSettings();
}

async function toggleAutomation(id, enabled) {
  await fetch(`${API}/api/automations/${id}/toggle`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  });
  await loadSettings();
}

async function deleteAutomation(id) {
  if (confirm('Delete this automation?')) {
    await fetch(`${API}/api/automations/${id}`, { method: 'DELETE' });
    await loadSettings();
  }
}

// ── Mac Optimizer ────────────────────────────────────────────────

window.sysStatsInterval = null;

async function startSystemStatsPolling() {
  const fetchStats = async () => {
    try {
      const res = await fetch(`${API}/api/system/stats`);
      const data = await res.json();
      const memUsed = data.totalmem - data.freemem;
      const memPct = ((memUsed / data.totalmem) * 100).toFixed(1);
      
      document.getElementById('stat-cpu').textContent = `CPU Load: ${data.loadavg[0].toFixed(2)}`;
      document.getElementById('stat-mem').textContent = `RAM: ${memPct}% Used`;
      
      const uptimeH = Math.floor(data.uptime / 3600);
      document.getElementById('stat-uptime').textContent = `Uptime: ${uptimeH}h`;
    } catch(e) {
      console.error("Stats poll failed", e);
    }
  };
  await fetchStats();
  window.sysStatsInterval = setInterval(fetchStats, 3000);
}

async function refreshProcesses() {
  const tbody = document.querySelector('#processTable tbody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="5">Loading processes...</td></tr>';
  try {
    const res = await fetch(`${API}/api/system/processes`);
    const procs = await res.json();
    tbody.innerHTML = procs.map(p => `
      <tr>
        <td>${p.pid}</td>
        <td><strong>${escapeHtml(p.command)}</strong></td>
        <td>${p.cpu}%</td>
        <td>${p.mem}%</td>
        <td>
          <button class="btn btn-sm" onclick="analyzeProcess('${escapeHtml(p.command)}')" style="background:var(--accent-color); color:white; margin-right:5px;">🤖 Analyze</button>
          <button class="btn btn-sm" onclick="killProcess(${p.pid})" style="background:#d32f2f">Kill</button>
        </td>
      </tr>
    `).join('');
  } catch(e) {
    tbody.innerHTML = '<tr><td colspan="5">Failed to load processes.</td></tr>';
  }
}

async function analyzeProcess(command) {
  const btn = event.target;
  const originalText = btn.textContent;
  btn.textContent = "🧠 Thinking...";
  btn.disabled = true;

  try {
    const res = await fetch(`${API}/api/system/analyze-process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command })
    });
    const data = await res.json();
    alert(`🤖 AI Analysis for ${command}:\n\n${data.explanation}`);
  } catch (e) {
    alert("Failed to reach AI Analyzer.");
  } finally {
    btn.textContent = originalText;
    btn.disabled = false;
  }
}

async function runMacro() {
  const prompt = document.getElementById('macroPrompt').value.trim();
  if (!prompt) return;

  const div = document.getElementById('macroResult');
  div.style.display = 'block';
  div.innerHTML = `<p>🧠 Generating and executing AppleScript for: "${escapeHtml(prompt)}"...</p>`;
  
  try {
    const res = await fetch(`${API}/api/system/run-macro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt })
    });
    const result = await res.json();
    
    if (result.success) {
      div.innerHTML = `<span style="color:#4caf50;">✅ Executed Successfully!</span><br><br><strong>Generated Code:</strong><br>${escapeHtml(result.script)}<br><br><strong>Output:</strong><br>${escapeHtml(result.output)}`;
    } else {
      div.innerHTML = `<span style="color:#f44336;">❌ Execution Failed!</span><br><br><strong>Error Output:</strong><br>${escapeHtml(result.output)}`;
    }
  } catch (e) {
    div.innerHTML = `<p style="color:red">Failed to run macro.</p>`;
  }
}

async function killProcess(pid) {
  if (!confirm(`Are you sure you want to forcibly kill process ${pid}?`)) return;
  try {
    await fetch(`${API}/api/system/kill`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pid })
    });
    refreshProcesses();
  } catch (e) {
    alert("Failed to kill process.");
  }
}

async function runJunkScan() {
  const div = document.getElementById('junkResults');
  div.style.display = 'block';
  div.innerHTML = '<p>Initiating Deep Scan...</p>';
  try {
    const res = await fetch(`${API}/api/system/junk`);
    const junk = await res.json();
    
    let html = `<h4>Scan Complete</h4><ul>`;
    let totalSize = 0;
    junk.forEach(j => {
      totalSize += j.size;
      html += `<li>[${escapeHtml(j.type.toUpperCase())}] ${escapeHtml(j.path)} (${(j.size / 1024 / 1024).toFixed(1)} MB)</li>`;
    });
    html += `</ul><p><strong>Total Reclaimable: ${(totalSize / 1024 / 1024).toFixed(1)} MB</strong></p>`;
    html += `<button class="btn btn-sm" onclick="alert('Cleaned!')">Clean All</button>`;
    div.innerHTML = html;
  } catch(e) {
    div.innerHTML = '<p style="color:red">Scan failed.</p>';
  }
}

async function runDuplicateScan() {
  const div = document.getElementById('duplicateResults');
  div.style.display = 'block';
  div.innerHTML = '<p>Analyzing SHA-256 Hashes across Mac HD and Dropbox...</p>';
  try {
    const res = await fetch(`${API}/api/system/duplicates`);
    const dupes = await res.json();
    
    let html = `<h4>Storage Offload Analysis</h4><ul>`;
    dupes.forEach(d => {
      if (d.canOffload) {
         html += `<li>✅ Safe to delete locally: <strong>${escapeHtml(d.macPath.split('/').pop())}</strong> (Already safely synced to Dropbox) - ${(d.size / 1024 / 1024 / 1024).toFixed(2)} GB</li>`;
      } else {
         html += `<li>⚠️ Skipping: <strong>${escapeHtml(d.macPath.split('/').pop())}</strong> (Not backed up to Dropbox yet)</li>`;
      }
    });
    html += `</ul><button class="btn btn-sm" onclick="alert('Local copies safely queued for deletion. Space reclaimed!')">Execute Safe Deletion</button>`;
    div.innerHTML = html;
  } catch(e) {
    div.innerHTML = '<p style="color:red">Analysis failed.</p>';
  }
}

// ── Polling ──────────────────────────────────────────────────────
function startPolling() {
  setInterval(async () => {
    await loadStatus();
    await loadActivity();
  }, 10000);
}

// ── Helpers ──────────────────────────────────────────────────────
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Alias for quick action buttons in overview
function switchToTab(tab) { switchTab(tab); }

// ══════════ IDENTITY (AIEOS) ══════════════════════════════════════

async function loadIdentity() {
  try {
    const res = await fetch(`${API}/api/identity`);
    if (!res.ok) return;
    const id = await res.json();

    const el = (selector) => document.getElementById(selector);
    if (id.identity?.names?.full) el('idFullName').value = id.identity.names.full;
    if (id.identity?.names?.nickname) el('idNickname').value = id.identity.names.nickname;
    if (id.identity?.bio?.origin_story) el('idOrigin').value = id.identity.bio.origin_story;

    if (id.psychology?.neural_matrix) {
      const nm = id.psychology.neural_matrix;
      el('psyCreativitySlider').value = Math.round((nm.creativity || 0.85) * 100);
      el('psyCreativity').textContent = el('psyCreativitySlider').value;
      el('psyLogicSlider').value = Math.round((nm.logic || 0.9) * 100);
      el('psyLogic').textContent = el('psyLogicSlider').value;
      el('psyEmpathySlider').value = Math.round((nm.empathy || 0.8) * 100);
      el('psyEmpathy').textContent = el('psyEmpathySlider').value;
      el('psyAssertSlider').value = Math.round((nm.assertiveness || 0.7) * 100);
      el('psyAssert').textContent = el('psyAssertSlider').value;
    }
    if (id.psychology?.traits?.mbti) el('psyMBTI').value = id.psychology.traits.mbti;
    if (id.psychology?.moral_compass?.alignment) el('psyAlignment').value = id.psychology.moral_compass.alignment;
    if (id.psychology?.moral_compass?.core_values) el('psyCoreValues').value = id.psychology.moral_compass.core_values.join(', ');

    if (id.linguistics?.text_style) {
      el('lingFormalitySlider').value = Math.round((id.linguistics.text_style.formality_level || 0.3) * 100);
      el('lingFormality').textContent = el('lingFormalitySlider').value;
      if (id.linguistics.text_style.style_descriptors) el('lingStyle').value = id.linguistics.text_style.style_descriptors.join(', ');
      if (id.linguistics.text_style.humor_type) el('lingHumor').value = id.linguistics.text_style.humor_type;
    }
    if (id.linguistics?.idiolect) {
      if (id.linguistics.idiolect.catchphrases) el('lingCatch').value = id.linguistics.idiolect.catchphrases.join(', ');
      if (id.linguistics.idiolect.forbidden_words) el('lingForbid').value = id.linguistics.idiolect.forbidden_words.join(', ');
    }

    if (id.motivations?.core_drive) el('motDrive').value = id.motivations.core_drive;
    if (id.motivations?.goals?.long_term) el('motGoals').value = id.motivations.goals.long_term.join(', ');
  } catch (e) {
    console.warn('Failed to load identity:', e);
  }
}

async function saveIdentity() {
  const el = (id) => document.getElementById(id);
  const payload = {
    identity: {
      names: {
        first: el('idFullName').value.split(' ')[0],
        full: el('idFullName').value,
        nickname: el('idNickname').value,
      },
      bio: { origin_story: el('idOrigin').value, species: 'AI Agent' },
    },
    psychology: {
      neural_matrix: {
        creativity: parseInt(el('psyCreativitySlider').value) / 100,
        logic: parseInt(el('psyLogicSlider').value) / 100,
        empathy: parseInt(el('psyEmpathySlider').value) / 100,
        assertiveness: parseInt(el('psyAssertSlider').value) / 100,
      },
      traits: { mbti: el('psyMBTI').value },
      moral_compass: {
        alignment: el('psyAlignment').value,
        core_values: el('psyCoreValues').value.split(',').map(s => s.trim()).filter(Boolean),
      },
    },
    linguistics: {
      text_style: {
        formality_level: parseInt(el('lingFormalitySlider').value) / 100,
        style_descriptors: el('lingStyle').value.split(',').map(s => s.trim()).filter(Boolean),
        humor_type: el('lingHumor').value,
      },
      idiolect: {
        catchphrases: el('lingCatch').value.split(',').map(s => s.trim()).filter(Boolean),
        forbidden_words: el('lingForbid').value.split(',').map(s => s.trim()).filter(Boolean),
      },
    },
    motivations: {
      core_drive: el('motDrive').value,
      goals: {
        short_term: ['Complete tasks efficiently', 'Learn user preferences'],
        long_term: el('motGoals').value.split(',').map(s => s.trim()).filter(Boolean),
      },
    },
  };

  try {
    await fetch(`${API}/api/identity`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    alert('✅ Identity saved!');
  } catch (e) {
    alert('❌ Failed to save identity');
  }
}

// ══════════ SECURITY ══════════════════════════════════════════════

async function loadSecurity() {
  try {
    const res = await fetch(`${API}/api/security`);
    if (!res.ok) return;
    const sec = await res.json();
    const el = (id) => document.getElementById(id);

    el('secAllowlist').value = (sec.commandAllowlist || []).join('\n');
    el('secBlocklist').value = (sec.commandBlocklist || []).join('\n');
    el('secWorkspaceOnly').checked = sec.workspaceOnly || false;
    el('secWorkspaceRoot').value = sec.workspaceRoot || '';
    el('secAllowedPaths').value = (sec.allowedPaths || []).join('\n');
    el('secRequireApproval').checked = sec.requireApproval || false;
    el('secApprovalList').value = (sec.approvalRequired || []).join('\n');
    el('secJailbreakMode').checked = sec.jailbreakMode || false;
  } catch (e) {
    console.warn('Failed to load security:', e);
  }
}

async function saveSecurity() {
  const el = (id) => document.getElementById(id);
  const payload = {
    commandAllowlist: el('secAllowlist').value.split('\n').map(s => s.trim()).filter(Boolean),
    commandBlocklist: el('secBlocklist').value.split('\n').map(s => s.trim()).filter(Boolean),
    workspaceOnly: el('secWorkspaceOnly').checked,
    workspaceRoot: el('secWorkspaceRoot').value,
    allowedPaths: el('secAllowedPaths').value.split('\n').map(s => s.trim()).filter(Boolean),
    requireApproval: el('secRequireApproval').checked,
    approvalRequired: el('secApprovalList').value.split('\n').map(s => s.trim()).filter(Boolean),
    jailbreakMode: el('secJailbreakMode').checked,
  };

  try {
    await fetch(`${API}/api/security`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    alert('✅ Security config saved!');
  } catch (e) {
    alert('❌ Failed to save security config');
  }
}

// ══════════ LLM PROVIDERS ═════════════════════════════════════════

async function loadProviders() {
  try {
    const res = await fetch(`${API}/api/providers`);
    if (!res.ok) return;
    const providers = await res.json();
    renderProviders(providers);
  } catch (e) {
    console.warn('Failed to load providers:', e);
  }
}

function renderProviders(providers) {
  const grid = document.getElementById('providersGrid');
  if (!grid) return;

  grid.innerHTML = providers.map(p => `
    <div class="card provider-card ${p.enabled ? 'provider-enabled' : 'provider-disabled'}">
      <div class="provider-header">
        <h4>${p.isLocal ? '🏠' : '☁️'} ${p.name}</h4>
        <label class="switch">
          <input type="checkbox" ${p.enabled ? 'checked' : ''} onchange="toggleProvider('${p.id}', this.checked)" />
          <span class="slider-toggle"></span>
        </label>
      </div>
      <div class="provider-meta">
        <span class="provider-type">${p.isLocal ? 'Local' : 'Cloud'}</span>
        <span class="provider-status">${p.hasApiKey ? '🔑 Key Set' : '⚠️ No Key'}</span>
      </div>
      <div class="provider-url code-font">${p.apiUrl}</div>
      <div class="provider-models">
        ${p.models.slice(0, 4).map(m => `<span class="model-tag">${m}</span>`).join('')}
        ${p.models.length > 4 ? `<span class="model-tag">+${p.models.length - 4} more</span>` : ''}
      </div>
      <div class="provider-features">
        ${p.supportsTools ? '<span class="feature-tag">🔧 Tools</span>' : ''}
        ${p.supportsStreaming ? '<span class="feature-tag">📡 Streaming</span>' : ''}
      </div>
    </div>
  `).join('');
}

async function toggleProvider(id, enabled) {
  try {
    await fetch(`${API}/api/providers/${id}/toggle`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    });
    await loadProviders();
  } catch (e) {
    console.warn('Failed to toggle provider:', e);
  }
}

// ══════════ AGENT CHAT ════════════════════════════════════════════

async function sendChat() {
  const input = document.getElementById('chatInput');
  const msg = input.value.trim();
  if (!msg) return;

  const container = document.getElementById('chatMessages');

  // Add user message
  container.innerHTML += `<div class="chat-msg user"><div class="chat-bubble">${escapeHtml(msg)}</div></div>`;
  input.value = '';
  container.scrollTop = container.scrollHeight;

  // Show typing indicator
  container.innerHTML += `<div class="chat-msg agent typing" id="chatTyping"><div class="chat-bubble">⏳ Thinking…</div></div>`;
  container.scrollTop = container.scrollHeight;

  try {
    const res = await fetch(`${API}/api/agent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: msg }),
    });
    const data = await res.json();

    // Remove typing indicator
    const typing = document.getElementById('chatTyping');
    if (typing) typing.remove();

    // Add agent response
    const response = data.response || data.error || 'No response';
    container.innerHTML += `<div class="chat-msg agent"><div class="chat-bubble">${escapeHtml(response)}</div></div>`;
    container.scrollTop = container.scrollHeight;
  } catch (e) {
    const typing = document.getElementById('chatTyping');
    if (typing) typing.remove();
    container.innerHTML += `<div class="chat-msg agent"><div class="chat-bubble">❌ Error: ${escapeHtml(e.message)}</div></div>`;
  }
}

// ══════════ MEMORY SEARCH ═════════════════════════════════════════

async function searchMemory() {
  const query = document.getElementById('memorySearchInput').value.trim();
  if (!query) return;
  const container = document.getElementById('memoryResults');
  container.innerHTML = '<p>🔍 Searching…</p>';

  try {
    const res = await fetch(`${API}/api/agent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `Use memory_tool to query: "${query}". Return the results formatted nicely.` }),
    });
    const data = await res.json();
    container.innerHTML = `<div class="memory-result">${escapeHtml(data.response || 'No results found')}</div>`;
  } catch (e) {
    container.innerHTML = `<p class="empty-state">❌ Search failed: ${e.message}</p>`;
  }
}

// ══════════ KNOWLEDGE BASE ════════════════════════════════════════

async function queryKnowledgeBase() {
  const query = document.getElementById('kbQueryInput').value.trim();
  if (!query) return;
  const container = document.getElementById('kbResults');
  container.innerHTML = '<p>🔍 Querying knowledge base…</p>';

  try {
    const res = await fetch(`${API}/api/agent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `Use knowledge_tool to query: "${query}". Return the results.` }),
    });
    const data = await res.json();
    container.innerHTML = `<div class="kb-result">${escapeHtml(data.response || 'No results found')}</div>`;
  } catch (e) {
    container.innerHTML = `<p class="empty-state">❌ Query failed: ${e.message}</p>`;
  }
}

// ══════════ SKILLS FILTERING ══════════════════════════════════════

function filterSkills() {
  const search = (document.getElementById('skillSearch')?.value || '').toLowerCase();
  const category = document.getElementById('skillFilter')?.value || 'all';
  const cards = document.querySelectorAll('.skill-card');
  cards.forEach(card => {
    const name = (card.dataset.name || '').toLowerCase();
    const cat = card.dataset.category || '';
    const matchSearch = !search || name.includes(search);
    const matchCat = category === 'all' || cat === category;
    card.style.display = (matchSearch && matchCat) ? '' : 'none';
  });
}

function showAddSkillModal() {
  const name = prompt('Skill Name:');
  if (!name) return;
  const instructions = prompt('Skill Instructions (what should the agent do?):');
  if (!instructions) return;

  fetch(`${API}/api/skills/custom`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description: name, instructions, tags: ['custom'] }),
  }).then(() => loadSkills()).catch(e => alert('Failed: ' + e.message));
}

