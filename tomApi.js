// Vapi Credentials & Assistant Configuration
const VAPI_PUBLIC_KEY = "b5c072fc-4ef4-4a36-9dda-4d9fa51ee769";
const ASSISTANT_ID = "6d7ad8a0-696e-4010-805f-696c081661af";

// Dual Webhook Configuration for n8n
const N8N_PROD_WEBHOOK_URL = "https://purity-geek-union.ngrok-free.dev/webhook/tom-assistant";
const N8N_TEST_WEBHOOK_URL = "https://purity-geek-union.ngrok-free.dev/webhook-test/tom-assistant";

let vapi = null;
let isCallActive = false;

/* ==========================================================================
   1. Vapi Web SDK Resolver (Speech Output & Mic Capture Engine Only)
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
  if (!VapiCtor) return null;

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

  instance.on("call-start", () => {
    console.log("Vapi audio stream connected!");
    isCallActive = true;
    const voiceBtn = document.querySelector('.voice-btn');
    if (voiceBtn) voiceBtn.classList.add('listening');
  });

  instance.on("speech-start", () => {
    if (typeof window.setAISpeaking === 'function') window.setAISpeaking(true);
  });

  instance.on("speech-end", () => {
    if (typeof window.setAISpeaking === 'function') window.setAISpeaking(false);
  });

  instance.on("call-end", () => {
    console.log("Vapi call ended");
    isCallActive = false;
    const voiceBtn = document.querySelector('.voice-btn');
    if (voiceBtn) voiceBtn.classList.remove('listening');
    if (typeof window.setAISpeaking === 'function') window.setAISpeaking(false);
  });

  // When user speaks into the microphone, send their spoken transcript directly to n8n!
  instance.on("message", (message) => {
    if (message.type === 'transcript') {
      if (message.role === 'user' && message.transcriptType === 'final') {
        console.log("User spoken transcript -> n8n:", message.transcript);
        sendMessageToTOM(message.transcript);
      }
    }
  });

  return instance;
}

async function startVoiceCall() {
  const voiceBtn = document.querySelector('.voice-btn');
  if (voiceBtn) voiceBtn.classList.add('listening');

  const instance = initVapi();
  if (!instance) {
    if (voiceBtn) voiceBtn.classList.remove('listening');
    alert("Vapi SDK is still loading. Please wait a moment and try clicking the mic again.");
    return;
  }

  // Override system prompt so Vapi never improvises on its own and acts strictly as n8n's speech mirror
  const assistantOverrides = {
    firstMessageMode: "off",
    systemPrompt: "CRITICAL INSTRUCTION: Do NOT generate any conversational text, answers, or speech on your own under any circumstances. Remain completely silent. You are strictly a text-to-speech audio player that only speaks when explicit text is provided by the application via say()."
  };

  try {
    console.log("Starting Vapi live voice call with Assistant ID:", ASSISTANT_ID);
    await instance.start(ASSISTANT_ID, assistantOverrides);
    console.log("Vapi voice session active and listening!");
  } catch (err) {
    console.warn("Starting with Assistant ID string failed, trying assistant object payload:", err);
    try {
      await instance.start({
        assistantId: ASSISTANT_ID,
        assistantOverrides: assistantOverrides
      });
      console.log("Vapi voice session started via assistant payload!");
    } catch (fallbackErr) {
      console.error("Failed to start Vapi voice call:", fallbackErr);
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

/* ==========================================================================
   2. n8n Brain & Vapi Speech Mirror Integration
   ========================================================================== */
async function sendMessageToTOM(userMessage) {
  if (!userMessage || !userMessage.trim()) return;

  // 1. Show User message in UI
  appendUserMessage(userMessage);

  try {
    // 2. Fetch response directly from n8n (Original Working Integration)
    console.log("Sending prompt directly to n8n:", userMessage);
    const data = await fetchN8N(userMessage);
    const responseText = extractResponseText(data);
    
    // 3. Render n8n's exact response on UI screen
    renderAIMessage(responseText);

    // 4. Mirror n8n's exact response out loud through TOM's Vapi voice!
    speakN8NResponseViaVapi(responseText);

  } catch (error) {
    console.error("Error communicating with n8n:", error);
    renderAIMessage("Apologies, I encountered an issue connecting to TOM.");
  }
}

// Speak n8n's exact response text out loud in TOM's Vapi Voice
async function speakN8NResponseViaVapi(textToSpeak) {
  if (!textToSpeak) return;

  const instance = initVapi();
  if (!instance) return;

  // Ensure Vapi session is active so speech audio plays out loud for typed inputs too
  if (!isCallActive) {
    try {
      await startVoiceCall();
    } catch (e) {
      console.warn("Auto-starting Vapi for text audio playback failed:", e);
    }
  }

  // Clean markdown syntax for clear speech pronunciation
  const cleanText = textToSpeak.replace(/[*_#~`]/g, '').trim();

  try {
    if (typeof instance.say === 'function') {
      instance.say(cleanText, false);
    } else if (typeof instance.send === 'function') {
      instance.send({
        type: 'add-message',
        message: { role: 'assistant', content: cleanText },
        triggerResponse: false
      });
    }
  } catch (err) {
    console.warn("Vapi speech mirror error:", err);
  }
}

/* ==========================================================================
   3. Original Direct n8n Webhook Dispatcher
   ========================================================================== */
async function fetchN8N(userMessage) {
  const queryParam = "?ngrok-skip-browser-warning=69420";
  const prodUrl = N8N_PROD_WEBHOOK_URL + queryParam;
  const testUrl = N8N_TEST_WEBHOOK_URL + queryParam;

  // Local n8n direct endpoints + Ngrok remote endpoints + CORS Proxy fallbacks
  const urls = [
    "http://localhost:5678/webhook/tom-assistant",
    "http://localhost:5678/webhook-test/tom-assistant",
    prodUrl,
    "https://corsproxy.io/?" + encodeURIComponent(prodUrl),
    testUrl,
    "https://corsproxy.io/?" + encodeURIComponent(testUrl)
  ];
  let lastError = null;

  for (const url of urls) {
    try {
      console.log("Posting to n8n webhook:", url);
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain"
        },
        body: JSON.stringify({ message: userMessage })
      });

      if (response.ok) {
        const data = await response.json();
        console.log(`Successfully received n8n response via ${url}:`, data);
        return data;
      }
    } catch (err) {
      console.warn("n8n endpoint attempt failed:", url, err);
      lastError = err;
    }
  }
  throw lastError || new Error("All n8n webhook endpoints failed.");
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
   4. UI Rendering Functions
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