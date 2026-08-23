import os
from vapi_python import Vapi

# 1. Initialize Vapi with your API Key
# Replace with your actual key or load from environment variable
VAPI_PUBLIC_KEY = os.getenv("VAPI_PUBLIC_KEY", "b5c072fc-4ef4-4a36-9dda-4d9fa51ee769")
N8N_PROD_WEBHOOK_URL = "https://purity-geek-union.ngrok-free.dev/webhook/tom-assistant"
N8N_TEST_WEBHOOK_URL = "https://purity-geek-union.ngrok-free.dev/webhook-test/tom-assistant"
N8N_WEBHOOK_URL = N8N_PROD_WEBHOOK_URL

vapi = Vapi(api_key=VAPI_PUBLIC_KEY)

# 2. Complete Assistant Configuration
assistant_config = {
    "name": "TOM Voice Assistant",
    "firstMessage": "Hello! I am TOM. How can I help you today?",
    
    # Text-to-Speech (TTS) Voice Configuration
    "voice": {
        "provider": "11labs",  # Options: '11labs', 'cartesia', 'deepgram', 'openai'
        "voiceId": "21m00Tcm4TlvDq8ikWAM",  # Voice ID
        "stability": 0.5,
        "similarityBoost": 0.75
    },

    # Speech-to-Text (STT) Transcriber
    "transcriber": {
        "provider": "deepgram",
        "model": "nova-2",
        "language": "en"
    },

    # Model and System Instructions
    "model": {
        "provider": "openai",
        "model": "gpt-4o-mini",
        "messages": [
            {
                "role": "system",
                "content": "You are TOM, a helpful AI assistant. Respond concisely and conversationally."
            }
        ],
        # Direct n8n Integration as a backend tool
        "tools": [
            {
                "async": False,
                "server": {
                    "url": N8N_WEBHOOK_URL
                }
            }
        ]
    }
}

def start_assistant():
    print("Starting TOM Voice Assistant call...")
    # Initiates the voice session with the configured assistant
    vapi.start(assistant=assistant_config)

def stop_assistant():
    print("Stopping voice session...")
    vapi.stop()

if __name__ == "__main__":
    try:
        start_assistant()
        # Keep process alive while call is active
        input("Press Enter to end the voice session...\n")
    finally:
        stop_assistant()