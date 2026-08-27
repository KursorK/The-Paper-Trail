const DEFAULTS = { voiceName: "", rate: 1, pitch: 1, volume: 1 };

const voiceSelect = document.getElementById("voice");
const rateInput = document.getElementById("rate");
const pitchInput = document.getElementById("pitch");
const volumeInput = document.getElementById("volume");
const rateValue = document.getElementById("rateValue");
const pitchValue = document.getElementById("pitchValue");
const volumeValue = document.getElementById("volumeValue");
const statusEl = document.getElementById("status");
const testButton = document.getElementById("test");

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

function updateLabels() {
  rateValue.textContent = `${parseFloat(rateInput.value).toFixed(1)}x`;
  pitchValue.textContent = parseFloat(pitchInput.value).toFixed(1);
  volumeValue.textContent = `${Math.round(volumeInput.value * 100)}%`;
}

function saveSettings() {
  chrome.storage.sync.set({
    voiceName: voiceSelect.value,
    rate: parseFloat(rateInput.value),
    pitch: parseFloat(pitchInput.value),
    volume: parseFloat(volumeInput.value),
  });
  statusEl.textContent = "Saved";
  clearTimeout(saveSettings._t);
  saveSettings._t = setTimeout(() => (statusEl.textContent = ""), 1000);
}

chrome.storage.sync.get(DEFAULTS, (settings) => {
  rateInput.value = settings.rate;
  pitchInput.value = settings.pitch;
  volumeInput.value = settings.volume;
  updateLabels();

  const applyVoices = () => populateVoices(settings.voiceName);
  applyVoices();
  speechSynthesis.addEventListener("voiceschanged", applyVoices);
});

for (const [input, handler] of [
  [voiceSelect, saveSettings],
  [rateInput, () => (updateLabels(), saveSettings())],
  [pitchInput, () => (updateLabels(), saveSettings())],
  [volumeInput, () => (updateLabels(), saveSettings())],
]) {
  input.addEventListener("input", handler);
  input.addEventListener("change", handler);
}

testButton.addEventListener("click", () => {
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(
    "This is how highlighted text will sound with your current settings."
  );
  utterance.rate = parseFloat(rateInput.value);
  utterance.pitch = parseFloat(pitchInput.value);
  utterance.volume = parseFloat(volumeInput.value);
  const voices = speechSynthesis.getVoices();
  const match = voices.find((v) => v.name === voiceSelect.value);
  if (match) utterance.voice = match;
  speechSynthesis.speak(utterance);
});
