const state = {
  socket: null,
  connected: false,
  reconnectAttempts: 0,
};

const el = {
  history: document.getElementById('chatHistory'),
  input: document.getElementById('chatInput'),
  form: document.getElementById('chatForm'),
  status: document.getElementById('connectionStatus'),
};

function addMessage(content, role = 'agent') {
  const msg = document.createElement('div');
  msg.className = `message ${role}`;
  msg.textContent = content;
  el.history.appendChild(msg);
  el.history.scrollTop = el.history.scrollHeight;
}

function connect() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  const wsUrl = `${protocol}//${host}/ws`;

  console.log(`📡 Connecting to ${wsUrl}...`);
  state.socket = new WebSocket(wsUrl);

  state.socket.onopen = () => {
    state.connected = true;
    state.reconnectAttempts = 0;
    el.status.textContent = 'Operational';
    el.status.className = 'pill ok';
    console.log('✅ Connected to Gravity Hub');
  };

  state.socket.onmessage = (event) => {
    try {
      const payload = JSON.parse(event.data);
      if (payload.type === 'agent_message') {
        addMessage(payload.data.message, 'agent');
      } else if (payload.type === 'error') {
        console.error('Hub Error:', payload.data);
      }
    } catch (err) {
      console.error('Failed to parse message:', err);
    }
  };

  state.socket.onclose = () => {
    state.connected = false;
    el.status.textContent = 'Disconnected';
    el.status.className = 'pill danger';
    
    const delay = Math.min(1000 * Math.pow(2, state.reconnectAttempts), 30000);
    state.reconnectAttempts++;
    console.log(`❌ Connection lost. Retrying in ${delay / 1000}s...`);
    setTimeout(connect, delay);
  };
}

el.form.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = el.input.value.trim();
  if (!text || !state.connected) return;

  addMessage(text, 'user');
  state.socket.send(JSON.stringify({
    type: 'chat_message',
    data: { message: text }
  }));
  
  el.input.value = '';
});

// Start connection
connect();
