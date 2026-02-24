// ── Voice Call Mode Logic ──────────────────────────────────────────

const pttBtn = document.getElementById("pttBtn");
const statusMsg = document.getElementById("statusMessage");
const orb = document.getElementById("avatarOrb");
const orbContainer = document.getElementById("callOrbContainer");
const transcriptBox = document.getElementById("transcriptBox");

let recognition = null;
let finalTranscript = "";
let isRecording = false;
let isProcessing = false;

// Audio context for playback
const audioContext = new (window.AudioContext || window.webkitAudioContext)();
let currentSource = null;

// Initialize Microphone & Speech Recognition
async function initAudio() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  
  if (!SpeechRecognition) {
    statusMsg.textContent = "BROWSER UNSUPPORTED";
    statusMsg.style.color = "#ff3366";
    transcriptBox.textContent = "Your browser does not support the free Web Speech API. Please use Chrome or Safari.";
    return;
  }

  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';

  recognition.onresult = (event) => {
    let interimTranscript = "";
    for (let i = event.resultIndex; i < event.results.length; ++i) {
      if (event.results[i].isFinal) {
        finalTranscript += event.results[i][0].transcript;
      } else {
        interimTranscript += event.results[i][0].transcript;
      }
    }
    transcriptBox.innerHTML = `
      <div style="color:white">${finalTranscript}</div>
      <div style="color:var(--text-muted)">${interimTranscript}</div>
    `;
  };

  recognition.onerror = (event) => {
    console.error("Speech recognition error", event.error);
    if (event.error !== 'no-speech') {
      stopRecording();
    }
  };

  recognition.onend = async () => {
    if (isRecording) {
      // Auto-restart if we hit the silence timeout but the user is still holding the button
      recognition.start();
    } else if (finalTranscript.trim() !== "") {
      const textToProcess = finalTranscript.trim();
      finalTranscript = "";
      await sendTextToServer(textToProcess);
    }
  };

  try {
    // Just request permission to turn the light on so the user knows they are good
    await navigator.mediaDevices.getUserMedia({ audio: true });
    
    statusMsg.textContent = "CONNECTED (ZERO-API)";
    statusMsg.style.color = "#00ffcc";
    
    // Load avatar emoji from settings
    const res = await fetch("/api/settings");
    const set = await res.json();
    if (set && set.theme && set.theme.avatarEmoji) {
      orb.textContent = set.theme.avatarEmoji;
      document.documentElement.style.setProperty('--primary', set.theme.primaryColor || '#ff69b4');
      document.documentElement.style.setProperty('--accent', set.theme.accentColor || '#ff1493');
    }

  } catch (err) {
    console.error("Mic access denied:", err);
    statusMsg.textContent = "MICROPHONE BLOCKED";
    statusMsg.style.color = "#ff3366";
    transcriptBox.textContent = "Permission to use the microphone is required for voice calls.";
  }
}

// Actions
function startRecording() {
  if (!recognition || isRecording || isProcessing) return;
  
  if (audioContext.state === 'suspended') {
      audioContext.resume();
  }

  if (currentSource) {
    currentSource.stop();
    currentSource.disconnect();
    currentSource = null;
    orb.classList.remove("speaking");
  }

  isRecording = true;
  finalTranscript = "";
  transcriptBox.innerHTML = "";
  
  try {
    recognition.start();
  } catch(e) {}
  
  pttBtn.classList.add("recording");
  orb.classList.add("listening");
  orbContainer?.classList.add("listening");
  statusMsg.textContent = "LISTENING... (LOCAL STT)";
  statusMsg.style.color = "#ff3366";
}

function stopRecording() {
  if (!recognition || !isRecording) return;
  isRecording = false;
  pttBtn.classList.remove("recording");
  orb.classList.remove("listening");
  orbContainer?.classList.remove("listening");
  
  statusMsg.textContent = "PROCESSING...";
  statusMsg.style.color = "#f39c12";
  
  recognition.stop();
}

async function sendTextToServer(text) {
  if (!text) {
    resetState();
    return;
  }
  
  isProcessing = true;
  transcriptBox.innerHTML = `
    <div style="color:var(--text-muted); margin-bottom:10px; font-size:0.9rem">You: "${text}"</div>
    <div style="color:white">Agent is thinking...</div>
  `;
  
  try {
    const response = await fetch("/api/call/speak-text", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text })
    });

    if (!response.ok) throw new Error("Server error");

    const agentTextB64 = response.headers.get("X-Agent-Text");
    
    if (agentTextB64) {
      const agentText = decodeURIComponent(escape(atob(agentTextB64)));
      transcriptBox.innerHTML = `
        <div style="color:var(--text-muted); margin-bottom:10px; font-size:0.9rem">You: "${text}"</div>
        <div style="color:white">Agent: "${agentText}"</div>
      `;
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > 0) {
      await playAudioBuffer(arrayBuffer);
    } else {
      resetState();
    }

  } catch (err) {
    console.error(err);
    transcriptBox.textContent = "Error communicating with agent. Please try again.";
    resetState();
  }
}

async function playAudioBuffer(arrayBuffer) {
  try {
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
    currentSource = audioContext.createBufferSource();
    currentSource.buffer = audioBuffer;
    currentSource.connect(audioContext.destination);
    
    currentSource.onended = () => {
      orb.classList.remove("speaking");
      orbContainer?.classList.remove("speaking");
      resetState();
    };

    orb.classList.add("speaking");
    orbContainer?.classList.add("speaking");
    statusMsg.textContent = "SPEAKING";
    statusMsg.style.color = "var(--primary)";
    
    currentSource.start(0);
  } catch (err) {
    console.error("Audio decoding failed:", err);
    resetState();
  }
}

function resetState() {
  isProcessing = false;
  orbContainer?.classList.remove("listening");
  orbContainer?.classList.remove("speaking");
  statusMsg.textContent = "CONNECTED (ZERO-API)";
  statusMsg.style.color = "#00ffcc";
}


// Event Listeners (Hold to talk)
pttBtn.addEventListener("mousedown", startRecording);
pttBtn.addEventListener("mouseup", stopRecording);
pttBtn.addEventListener("mouseleave", stopRecording); // If dragged out
pttBtn.addEventListener("touchstart", (e) => { e.preventDefault(); startRecording(); });
pttBtn.addEventListener("touchend", (e) => { e.preventDefault(); stopRecording(); });

// Spacebar push to talk
window.addEventListener("keydown", (e) => {
  if (e.code === "Space" && !e.repeat && !isRecording && !isProcessing) {
    startRecording();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "Space" && isRecording) {
    stopRecording();
  }
});

// Init
window.addEventListener("load", initAudio);
