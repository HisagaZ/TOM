const N8N_WEBHOOK_URL = "https://purity-geek-union.ngrok-free.dev/webhook/tom-assistant";

// Web Speech API Text-to-Speech Setup for TOM Voice Audio
let selectedVoice = null;

function loadVoices() {
  if (!('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices();
  // Prefer natural English voices
  selectedVoice = voices.find(v => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Daniel'))) 
               || voices.find(v => v.lang.startsWith('en')) 
               || voices[0];
}

if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = loadVoices;
  loadVoices();
}

function speakText(text) {
  if (!('speechSynthesis' in window)) return;

  // Stop any previous speech
  window.speechSynthesis.cancel();

  const cleanText = text.replace(/[*_#`~]/g, ''); // Strip markdown syntax for natural speech
  const utterance = new SpeechSynthesisUtterance(cleanText);
  
  if (selectedVoice) {
    utterance.voice = selectedVoice;
  }
  utterance.pitch = 1.0;
  utterance.rate = 1.0;

  utterance.onstart = () => {
    if (typeof window.setAISpeaking === 'function') {
      window.setAISpeaking(true);
    }
  };

  utterance.onend = utterance.onerror = () => {
    if (typeof window.setAISpeaking === 'function') {
      window.setAISpeaking(false);
    }
  };

  window.speechSynthesis.speak(utterance);
}

// Append User Chat Bubble (Right aligned)
function appendUserMessage(userMessage) {
  const history = document.getElementById('chat-history');
  if (!history) return;

  // Hide default welcome text on first message
  const welcomeText = document.getElementById('welcome-text');
  if (welcomeText) welcomeText.style.display = 'none';

  const msgDiv = document.createElement('div');
  msgDiv.className = 'msg user';
  msgDiv.textContent = userMessage;
  history.appendChild(msgDiv);
  history.scrollTop = history.scrollHeight;
}

// Append AI Chat Bubble (Left aligned with GPU-accelerated glowing word slide-up)
async function renderAIMessage(aiResponseText) {
  const history = document.getElementById('chat-history');
  if (!history) return;

  const msgDiv = document.createElement('div');
  msgDiv.className = 'msg ai';
  history.appendChild(msgDiv);

  const textToRender = typeof aiResponseText === 'string' 
    ? aiResponseText 
    : (aiResponseText?.output || aiResponseText?.message || aiResponseText?.text || JSON.stringify(aiResponseText));

  const words = textToRender.trim().split(/\s+/);

  for (let i = 0; i < words.length; i++) {
    const wordSpan = document.createElement('span');
    wordSpan.className = 'word-glowing';
    wordSpan.textContent = words[i];
    wordSpan.style.animationDelay = `${Math.min(i * 0.03, 1.2)}s`;
    msgDiv.appendChild(wordSpan);
    history.scrollTop = history.scrollHeight;
  }

  // Speak AI audio out loud via Text-to-Speech!
  speakText(textToRender);
}

async function sendMessageToTOM(userMessage) {
  if (!userMessage || !userMessage.trim()) return;

  // 1. Render user message on the RIGHT
  appendUserMessage(userMessage);

  // 2. Trigger calm solar eclipse wave breathing while processing request
  if (typeof window.setAISpeaking === 'function') {
    window.setAISpeaking(true);
  }

  try {
    const response = await fetch(N8N_WEBHOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-session-id": "web_ui_client",
        "ngrok-skip-browser-warning": "69420"
      },
      body: JSON.stringify({
        message: userMessage
      })
    });

    const data = await response.json();
    console.log("Response from TOM:", data);
    
    // 3. Render AI response on the LEFT and play audio voice output
    const responseText = data.output || data.message || data.text || (typeof data === 'string' ? data : JSON.stringify(data));
    await renderAIMessage(responseText);

    return data;
  } catch (error) {
    console.error("Error communicating with TOM:", error);
    await renderAIMessage("Apologies, I encountered an issue connecting to TOM.");
  }
}