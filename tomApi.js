// Vapi Credentials & Assistant Configuration
const VAPI_PUBLIC_KEY = "b5c072fc-4ef4-4a36-9dda-4d9fa51ee769";
const ASSISTANT_ID = "6d7ad8a0-696e-4010-805f-696c081661af";

// Dual Webhook Configuration for Fallback
const N8N_PROD_WEBHOOK_URL = "https://purity-geek-union.ngrok-free.dev/webhook/tom-assistant";
const N8N_TEST_WEBHOOK_URL = "https://purity-geek-union.ngrok-free.dev/webhook-test/tom-assistant";

let vapi = null;
let isCallActive = false;

/* ==========================================================================
   1. Vapi Web SDK Resolver & Diagnostic Event Subscriptions
   ========================================================================== */
function getVapiConstructor() {
  if (window.VapiSDK && typeof window.VapiSDK.default === 'function') return window.VapiSDK.default;
  if (typeof window.VapiSDK === 'function') return window.VapiSDK;
  if (typeof window.Vapi === 'function') return window.Vapi;
  if (window.vapiSDK && typeof window.vapiSDK.Vapi === 'function') return window.vapiSDK.Vapi;
  if (window.vapiSDK && typeof window.vapiSDK.default === 'function') return window.vapiSDK.default;
  if (typeof window.vapiSDK === 'function') return window.vapiSDK;
  if (window.vapi && typeof window.vapi.default === 'function') return window.vapi.default;
  if (typeof window.vapi === 'function') return window.vapi;
  return null;
}

function initVapi() {
  if (vapi) return vapi;

  const VapiCtor = getVapiConstructor();
  if (!VapiCtor) {
    if (window.vapiSDK && typeof window.vapiSDK.run === 'function') {
      try {
        vapi = window.vapiSDK.run({ apiKey: VAPI_PUBLIC_KEY });
        return setupVapiListeners(vapi);
      } catch (e) {}
    }
    console.error("Vapi SDK library not loaded on page.");
    return null;
  }

  try {
    vapi = new VapiCtor(VAPI_PUBLIC_KEY);
    return setupVapiListeners(vapi);
  } catch (err) {
    console.error("Failed to initialize Vapi instance:", err);
    return null;
  }
}

function setupVapiListeners(instance) {
  if (!instance) return null;

  // 1. Connection Event Listeners
  instance.on("call-start", () => {
    console.log("Vapi call connected successfully!");
    isCallActive = true;
    const voiceBtn = document.querySelector('.voice-btn');
    if (voiceBtn) voiceBtn.classList.add('listening');
  });

  instance.on("speech-start", () => {
    console.log("TOM started speaking in TOM's Vapi voice");
    if (typeof window.setAISpeaking === 'function') window.setAISpeaking(true);
  });

  instance.on("speech-end", () => {
    console.log("TOM stopped speaking");
    if (typeof window.setAISpeaking === 'function') window.setAISpeaking(false);
  });

  instance.on("volume-level", (level) => {
    console.log("Audio volume level:", level);
  });

  instance.on("error", (error) => {
    console.error("Vapi error:", error);
    if (error && (error.type === 'audio-start-failed' || String(error).includes('audio'))) {
      alert("Browser blocked audio. Please click anywhere on the page to allow sound.");
    }
  });

  instance.on("call-end", () => {
    console.log("Vapi call ended");
    isCallActive = false;
    const voiceBtn = document.querySelector('.voice-btn');
    if (voiceBtn) voiceBtn.classList.remove('listening');
    if (typeof window.setAISpeaking === 'function') window.setAISpeaking(false);
  });

  instance.on("message", (message) => {
    console.log("Vapi Message:", message);

    if (message.type === 'transcript') {
      if (message.role === 'user' && message.transcriptType === 'final') {
        appendUserMessage(message.transcript);
      } else if (message.role === 'assistant' && message.transcriptType === 'final') {
        renderAIMessage(message.transcript);
      }
    }

    if (message.type === 'tool-calls') {
      const toolCalls = message.toolCallList || [];
      toolCalls.forEach((toolCall) => {
        const functionName = toolCall.function?.name;
        let parameters = {};
        try {
          const args = toolCall.function?.arguments;
          if (typeof args === 'string') {
            parameters = JSON.parse(args || '{}');
          } else if (typeof args === 'object' && args !== null) {
            parameters = args;
          }
        } catch (err) {}

        if (functionName === 'updateUI' && parameters.message) {
          renderAIMessage(parameters.message);
        }
      });
    }
  });

  return instance;
}

// Start Voice Session in TOM's Native Vapi Voice (Neil / 11Labs)
async function startVoiceCall() {
  const voiceBtn = document.querySelector('.voice-btn');
  if (voiceBtn) voiceBtn.classList.add('listening');

  const instance = initVapi();
  if (!instance) {
    if (voiceBtn) voiceBtn.classList.remove('listening');
    alert("Vapi SDK library is still loading. Please wait 2 seconds and click the microphone again.");
    return;
  }

  const overrides = {
    serverUrl: N8N_PROD_WEBHOOK_URL
  };

  try {
    console.log("Starting Vapi voice call with Assistant ID:", ASSISTANT_ID, "and serverUrl:", N8N_PROD_WEBHOOK_URL);
    await instance.start(ASSISTANT_ID, overrides);
    console.log("Vapi call started successfully with n8n serverUrl override!");
  } catch (err) {
    console.warn("Starting with Assistant ID string failed, trying assistant object payload:", err);
    try {
      // Fallback: Start with assistant configuration object payload
      await instance.start({
        assistantId: ASSISTANT_ID,
        name: "TOM Voice Assistant",
        assistantOverrides: overrides
      });
      console.log("Vapi call started successfully via assistant object payload!");
    } catch (fallbackErr) {
      console.error("Failed to start Vapi call:", fallbackErr);
      if (voiceBtn) voiceBtn.classList.remove('listening');
      alert("Voice Call Error: " + (fallbackErr.message || fallbackErr));
    }
  }
}

function stopVoiceCall() {
  if (vapi) {
    vapi.stop();
  }
}

async function toggleVoiceCall() {
  if (!isCallActive) {
    await startVoiceCall();
  } else {
    stopVoiceCall();
  }
}

// Send Text Message (Strictly routed through Vapi session for TOM's native voice)
async function sendMessageToTOM(userMessage) {
  if (!userMessage || !userMessage.trim()) return;

  appendUserMessage(userMessage);
  const instance = initVapi();

  // Helper to send user message to active Vapi instance
  const sendToVapi = (vapiInst, msgText) => {
    if (!vapiInst) return false;
    try {
      if (typeof vapiInst.addMessage === 'function') {
        vapiInst.addMessage({ role: 'user', content: msgText });
        return true;
      }
      if (typeof vapiInst.send === 'function') {
        vapiInst.send({ type: 'add-message', message: { role: 'user', content: msgText } });
        return true;
      }
      if (typeof vapiInst.say === 'function') {
        vapiInst.say(msgText);
        return true;
      }
    } catch (e) {
      console.warn("Vapi message send failed:", e);
    }
    return false;
  };

  // If a Vapi voice call is active, route text directly to Vapi
  if (isCallActive && instance) {
    sendToVapi(instance, userMessage);
    return;
  }

  // If no Vapi call is active, start Vapi voice session first so TOM speaks
  try {
    await startVoiceCall();
    if (vapi) {
      sendToVapi(vapi, userMessage);
      return;
    }
  } catch (e) {
    console.warn("Could not auto-start Vapi call for text input, using n8n text fallback:", e);
  }

  // Fallback to n8n Webhook text rendering if Vapi call cannot connect
  try {
    const data = await fetchN8N(userMessage);
    const responseText = extractResponseText(data);
    renderAIMessage(responseText);
  } catch (error) {
    console.error("Error communicating with TOM:", error);
    renderAIMessage("Apologies, I encountered an issue connecting to TOM.");
  }
}

/* ==========================================================================
   2. Dual-Webhook Fallback Dispatcher
   ========================================================================== */
async function fetchN8N(userMessage) {
  const urls = [N8N_PROD_WEBHOOK_URL, N8N_TEST_WEBHOOK_URL];
  let lastError = null;

  for (const url of urls) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-session-id": "web_ui_client",
          "ngrok-skip-browser-warning": "69420"
        },
        body: JSON.stringify({ message: userMessage })
      });

      if (response.ok) {
        const data = await response.json();
        console.log(`Successfully communicated via ${url}:`, data);
        return data;
      }
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("All webhook endpoints failed.");
}

function extractResponseText(data) {
  if (!data) return '';
  if (typeof data === 'string') {
    try {
      return extractResponseText(JSON.parse(data));
    } catch (e) {
      return data;
    }
  }
  if (Array.isArray(data) && data.length > 0) return extractResponseText(data[0]);
  if (typeof data === 'object') {
    return data.reply || data.output || data.message || data.text || data.response || data.content || JSON.stringify(data);
  }
  return String(data);
}

/* ==========================================================================
   3. UI Rendering Functions
   ========================================================================== */
function appendUserMessage(text) {
  const history = document.getElementById('chat-history');
  if (!history) return;

  const welcomeText = document.getElementById('welcome-text');
  if (welcomeText) welcomeText.style.display = 'none';

  const msgDiv = document.createElement('div');
  msgDiv.className = 'msg user';
  msgDiv.textContent = text;
  history.appendChild(msgDiv);
  history.scrollTop = history.scrollHeight;
}

function renderAIMessage(text) {
  const history = document.getElementById('chat-history');
  if (!history) return;

  const msgDiv = document.createElement('div');
  msgDiv.className = 'msg ai';
  history.appendChild(msgDiv);

  const textToRender = typeof text === 'string' ? text : extractResponseText(text);
  const lines = textToRender.trim().split('\n');
  let wordIndex = 0;

  for (let l = 0; l < lines.length; l++) {
    const line = lines[l];
    if (line.trim() === '') {
      msgDiv.appendChild(document.createElement('br'));
      continue;
    }
    const words = line.split(/\s+/);
    for (let i = 0; i < words.length; i++) {
      if (!words[i]) continue;
      const wordSpan = document.createElement('span');
      wordSpan.className = 'word-glowing';
      wordSpan.textContent = words[i];
      wordSpan.style.animationDelay = `${Math.min(wordIndex * 0.03, 1.2)}s`;
      msgDiv.appendChild(wordSpan);
      wordIndex++;
    }
    if (l < lines.length - 1) {
      msgDiv.appendChild(document.createElement('br'));
    }
  }
  history.scrollTop = history.scrollHeight;
}

document.addEventListener("DOMContentLoaded", () => {
  initVapi();
});