(() => {
  const DEFAULTS = { voiceName: "", rate: 1, pitch: 1, volume: 1 };

  let voicesReady = speechSynthesis.getVoices();
  if (voicesReady.length === 0) {
    speechSynthesis.addEventListener("voiceschanged", () => {
      voicesReady = speechSynthesis.getVoices();
    });
  }

  let lastSpokenText = "";

  function getSettings() {
    return new Promise((resolve) => {
      chrome.storage.sync.get(DEFAULTS, (items) => resolve(items));
    });
  }

  function speak(text, settings) {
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

  async function handleSelection() {
    const selection = window.getSelection();
    const text = selection ? selection.toString().trim() : "";

    if (!text || text === lastSpokenText) return;
    lastSpokenText = text;

    const settings = await getSettings();
    speak(text, settings);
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
