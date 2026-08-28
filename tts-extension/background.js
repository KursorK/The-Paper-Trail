const API_BASE = "https://api.elevenlabs.io/v1";

function base64ToBlob(base64, mimeType) {
  const byteChars = atob(base64);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) byteNumbers[i] = byteChars.charCodeAt(i);
  return new Blob([new Uint8Array(byteNumbers)], { type: mimeType });
}

async function arrayBufferToBase64(buffer) {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function cloneVoice({ apiKey, name, audioBase64, mimeType }) {
  const form = new FormData();
  form.append("name", name);
  form.append("files", base64ToBlob(audioBase64, mimeType), "sample.webm");

  const response = await fetch(`${API_BASE}/voices/add`, {
    method: "POST",
    headers: { "xi-api-key": apiKey },
    body: form,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`ElevenLabs voice clone failed (${response.status}): ${errText}`);
  }

  const data = await response.json();
  return { voiceId: data.voice_id };
}

async function speakWithClonedVoice({ apiKey, voiceId, text }) {
  const response = await fetch(`${API_BASE}/text-to-speech/${voiceId}`, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text,
      model_id: "eleven_multilingual_v2",
      voice_settings: { stability: 0.5, similarity_boost: 0.75 },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`ElevenLabs speech generation failed (${response.status}): ${errText}`);
  }

  const buffer = await response.arrayBuffer();
  const audioBase64 = await arrayBufferToBase64(buffer);
  return { audioBase64, mimeType: "audio/mpeg" };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      if (message.type === "elevenlabs-clone-voice") {
        const result = await cloneVoice(message.payload);
        sendResponse({ ok: true, result });
      } else if (message.type === "elevenlabs-speak") {
        const result = await speakWithClonedVoice(message.payload);
        sendResponse({ ok: true, result });
      } else {
        sendResponse({ ok: false, error: "Unknown message type" });
      }
    } catch (err) {
      sendResponse({ ok: false, error: err.message });
    }
  })();
  return true;
});
