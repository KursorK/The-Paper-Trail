const DEFAULTS = {
  voiceName: "",
  rate: 1,
  pitch: 1,
  volume: 1,
  activeVoiceType: "system",
  clonedVoiceId: "",
  clonedVoices: [],
  apiKey: "",
};

const voiceSelect = document.getElementById("voice");
const clonedVoiceSelect = document.getElementById("clonedVoice");
const noVoiceWarning = document.getElementById("noVoiceWarning");
const systemSection = document.getElementById("systemSection");
const clonedSection = document.getElementById("clonedSection");
const typeSystemBtn = document.getElementById("typeSystem");
const typeClonedBtn = document.getElementById("typeCloned");
const pitchRow = document.getElementById("pitchRow");
const pitchInputEl = document.getElementById("pitch");
const rateInput = document.getElementById("rate");
const pitchInput = document.getElementById("pitch");
const volumeInput = document.getElementById("volume");
const rateValue = document.getElementById("rateValue");
const pitchValue = document.getElementById("pitchValue");
const volumeValue = document.getElementById("volumeValue");
const statusEl = document.getElementById("status");
const testButton = document.getElementById("test");
const manageButton = document.getElementById("manage");

let activeVoiceType = "system";

function setActiveType(type) {
  activeVoiceType = type;
  typeSystemBtn.classList.toggle("active", type === "system");
  typeClonedBtn.classList.toggle("active", type === "cloned");
  systemSection.style.display = type === "system" ? "block" : "none";
  clonedSection.style.display = type === "cloned" ? "block" : "none";
  const showPitch = type === "system";
  pitchRow.style.display = showPitch ? "flex" : "none";
  pitchInputEl.style.display = showPitch ? "block" : "none";
}

function populateVoices(selectedName) {
  const voices = speechSynthesis.getVoices();
  voiceSelect.innerHTML = '<option value="">Default (system voice)</option>';
  for (const voice of voices) {
    const option = document.createElement("option");
    option.value = voice.name;
    option.textContent = `${voice.name} (${voice.lang})`;
    if (voice.name === selectedName) option.selected = true;
    voiceSelect.appendChild(option);
  }
}

function populateClonedVoices(clonedVoices, selectedId) {
  clonedVoiceSelect.innerHTML = "";
  if (!clonedVoices || clonedVoices.length === 0) {
    clonedVoiceSelect.innerHTML = '<option value="">No cloned voice yet</option>';
    noVoiceWarning.style.display = "block";
    return;
  }
  noVoiceWarning.style.display = "none";
  for (const voice of clonedVoices) {
    const option = document.createElement("option");
    option.value = voice.id;
    option.textContent = voice.name;
    if (voice.id === selectedId) option.selected = true;
    clonedVoiceSelect.appendChild(option);
  }
}

function updateLabels() {
  rateValue.textContent = `${parseFloat(rateInput.value).toFixed(1)}x`;
  pitchValue.textContent = parseFloat(pitchInput.value).toFixed(1);
  volumeValue.textContent = `${Math.round(volumeInput.value * 100)}%`;
}

function saveSettings() {
  chrome.storage.local.set({
    voiceName: voiceSelect.value,
    rate: parseFloat(rateInput.value),
    pitch: parseFloat(pitchInput.value),
    volume: parseFloat(volumeInput.value),
    activeVoiceType,
    clonedVoiceId: clonedVoiceSelect.value,
  });
  statusEl.textContent = "Saved";
  clearTimeout(saveSettings._t);
  saveSettings._t = setTimeout(() => (statusEl.textContent = ""), 1000);
}

chrome.storage.local.get(DEFAULTS, (settings) => {
  rateInput.value = settings.rate;
  pitchInput.value = settings.pitch;
  volumeInput.value = settings.volume;
  updateLabels();
  setActiveType(settings.activeVoiceType || "system");
  populateClonedVoices(settings.clonedVoices, settings.clonedVoiceId);

  const applyVoices = () => populateVoices(settings.voiceName);
  applyVoices();
  speechSynthesis.addEventListener("voiceschanged", applyVoices);
});

typeSystemBtn.addEventListener("click", () => {
  setActiveType("system");
  saveSettings();
});
typeClonedBtn.addEventListener("click", () => {
  setActiveType("cloned");
  saveSettings();
});

for (const [input, handler] of [
  [voiceSelect, saveSettings],
  [clonedVoiceSelect, saveSettings],
  [rateInput, () => (updateLabels(), saveSettings())],
  [pitchInput, () => (updateLabels(), saveSettings())],
  [volumeInput, () => (updateLabels(), saveSettings())],
]) {
  input.addEventListener("input", handler);
  input.addEventListener("change", handler);
}

testButton.addEventListener("click", async () => {
  const sampleText = "This is how highlighted text will sound with your current settings.";

  if (activeVoiceType === "cloned") {
    const settings = await new Promise((resolve) => chrome.storage.local.get(DEFAULTS, resolve));
    if (!settings.apiKey || !clonedVoiceSelect.value) {
      statusEl.style.color = "#b45309";
      statusEl.textContent = "Set up a cloned voice first";
      return;
    }
    statusEl.style.color = "#16a34a";
    statusEl.textContent = "Generating...";
    const response = await chrome.runtime.sendMessage({
      type: "elevenlabs-speak",
      payload: { apiKey: settings.apiKey, voiceId: clonedVoiceSelect.value, text: sampleText },
    });
    statusEl.textContent = "";
    if (!response || !response.ok) {
      statusEl.style.color = "#b45309";
      statusEl.textContent = "Playback failed";
      return;
    }
    const audio = new Audio(`data:${response.result.mimeType};base64,${response.result.audioBase64}`);
    audio.playbackRate = parseFloat(rateInput.value);
    audio.volume = parseFloat(volumeInput.value);
    audio.play();
    return;
  }

  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(sampleText);
  utterance.rate = parseFloat(rateInput.value);
  utterance.pitch = parseFloat(pitchInput.value);
  utterance.volume = parseFloat(volumeInput.value);
  const voices = speechSynthesis.getVoices();
  const match = voices.find((v) => v.name === voiceSelect.value);
  if (match) utterance.voice = match;
  speechSynthesis.speak(utterance);
});

manageButton.addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});
