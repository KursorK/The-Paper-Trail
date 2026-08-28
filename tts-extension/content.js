(() => {
  const DEFAULTS = {
    voiceName: "",
    rate: 1,
    pitch: 1,
    volume: 1,
    activeVoiceType: "system",
    clonedVoiceId: "",
    apiKey: "",
  };

  let voicesReady = speechSynthesis.getVoices();
  if (voicesReady.length === 0) {
    speechSynthesis.addEventListener("voiceschanged", () => {
      voicesReady = speechSynthesis.getVoices();
    });
  }

  let lastSpokenText = "";
  let currentAudio = null;
  let currentMode = null; // "system" | "cloned"

  // ---- Floating controls ----
  const host = document.createElement("div");
  host.style.all = "initial";
  host.style.position = "fixed";
  host.style.zIndex = "2147483647";
  host.style.display = "none";
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.innerHTML = `
    <style>
      .bar {
        display: flex;
        align-items: center;
        gap: 4px;
        background: #1f2937;
        border-radius: 999px;
        padding: 6px;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25);
        font-family: system-ui, sans-serif;
      }
      button {
        width: 30px;
        height: 30px;
        border: none;
        border-radius: 50%;
        background: #374151;
        color: white;
        font-size: 14px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
      }
      button:hover {
        background: #4b5563;
      }
      button.stop:hover {
        background: #dc2626;
      }
    </style>
    <div class="bar">
      <button class="toggle" title="Pause">⏸</button>
      <button class="stop" title="Stop">⏹</button>
    </div>
  `;
  document.documentElement.appendChild(host);

  const toggleBtn = shadow.querySelector(".toggle");
  const stopBtn = shadow.querySelector(".stop");

  function positionControls() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const rect = selection.getRangeAt(0).getBoundingClientRect();
    const top = Math.max(8, rect.top - 42);
    const left = Math.min(window.innerWidth - 90, Math.max(8, rect.left));
    host.style.top = `${top}px`;
    host.style.left = `${left}px`;
  }

  function showControls() {
    positionControls();
    host.style.display = "block";
    toggleBtn.textContent = "⏸";
    toggleBtn.title = "Pause";
  }

  function hideControls() {
    host.style.display = "none";
    currentMode = null;
  }

  function stopSpeaking() {
    speechSynthesis.cancel();
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
    hideControls();
  }

  toggleBtn.addEventListener("click", () => {
    if (currentMode === "system") {
      if (speechSynthesis.paused) {
        speechSynthesis.resume();
        toggleBtn.textContent = "⏸";
        toggleBtn.title = "Pause";
      } else if (speechSynthesis.speaking) {
        speechSynthesis.pause();
        toggleBtn.textContent = "▶";
        toggleBtn.title = "Resume";
      }
    } else if (currentMode === "cloned" && currentAudio) {
      if (currentAudio.paused) {
        currentAudio.play();
        toggleBtn.textContent = "⏸";
        toggleBtn.title = "Pause";
      } else {
        currentAudio.pause();
        toggleBtn.textContent = "▶";
        toggleBtn.title = "Resume";
      }
    }
  });

  stopBtn.addEventListener("click", stopSpeaking);

  window.addEventListener("scroll", () => {
    if (host.style.display !== "none") positionControls();
  }, true);

  // ---- Speaking ----
  function getSettings() {
    return new Promise((resolve) => {
      chrome.storage.local.get(DEFAULTS, (items) => resolve(items));
    });
  }

  function speakWithSystemVoice(text, settings) {
    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = settings.rate || DEFAULTS.rate;
    utterance.pitch = settings.pitch || DEFAULTS.pitch;
    utterance.volume = settings.volume ?? DEFAULTS.volume;

    if (settings.voiceName) {
      const voices = speechSynthesis.getVoices();
      const match = voices.find((v) => v.name === settings.voiceName);
      if (match) utterance.voice = match;
    }

    utterance.addEventListener("end", hideControls);
    utterance.addEventListener("error", hideControls);

    currentMode = "system";
    speechSynthesis.speak(utterance);
    showControls();
  }

  async function speakWithClonedVoice(text, settings) {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
    speechSynthesis.cancel();

    if (!settings.apiKey || !settings.clonedVoiceId) {
      console.warn("Read Aloud on Highlight: cloned voice not configured, falling back to system voice.");
      speakWithSystemVoice(text, settings);
      return;
    }

    let response;
    try {
      response = await chrome.runtime.sendMessage({
        type: "elevenlabs-speak",
        payload: { apiKey: settings.apiKey, voiceId: settings.clonedVoiceId, text },
      });
    } catch (err) {
      console.error("Read Aloud on Highlight: failed to reach background worker", err);
      return;
    }

    if (!response || !response.ok) {
      console.error("Read Aloud on Highlight: cloned voice playback failed", response && response.error);
      return;
    }

    const byteChars = atob(response.result.audioBase64);
    const bytes = new Uint8Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i);
    const blob = new Blob([bytes], { type: response.result.mimeType });
    const url = URL.createObjectURL(blob);

    const audio = new Audio(url);
    audio.playbackRate = settings.rate || DEFAULTS.rate;
    audio.volume = settings.volume ?? DEFAULTS.volume;
    audio.addEventListener("ended", () => {
      URL.revokeObjectURL(url);
      hideControls();
    });
    audio.addEventListener("error", hideControls);

    currentAudio = audio;
    currentMode = "cloned";
    audio.play();
    showControls();
  }

  async function handleSelection() {
    const selection = window.getSelection();
    const text = selection ? selection.toString().trim() : "";

    if (!text || text === lastSpokenText) return;
    lastSpokenText = text;

    const settings = await getSettings();
    if (settings.activeVoiceType === "cloned") {
      speakWithClonedVoice(text, settings);
    } else {
      speakWithSystemVoice(text, settings);
    }
  }

  document.addEventListener("mouseup", handleSelection);
  document.addEventListener("keyup", (event) => {
    if (event.shiftKey || event.key === "Shift") handleSelection();
  });

  document.addEventListener("selectionchange", () => {
    const selection = window.getSelection();
    if (!selection || selection.toString().trim() === "") {
      lastSpokenText = "";
    }
  });
})();
