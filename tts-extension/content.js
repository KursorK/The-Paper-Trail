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

    speechSynthesis.speak(utterance);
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
    currentAudio = audio;
    audio.addEventListener("ended", () => URL.revokeObjectURL(url));
    audio.play();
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
