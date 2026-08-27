const apiKeyInput = document.getElementById("apiKey");
const saveKeyBtn = document.getElementById("saveKey");
const keyStatus = document.getElementById("keyStatus");
const voiceLabelInput = document.getElementById("voiceLabel");
const recordBtn = document.getElementById("recordBtn");
const stopBtn = document.getElementById("stopBtn");
const fileInput = document.getElementById("fileInput");
const preview = document.getElementById("preview");
const cloneBtn = document.getElementById("cloneBtn");
const statusEl = document.getElementById("status");
const voiceListEl = document.getElementById("voiceList");
const emptyHint = document.getElementById("emptyHint");

let mediaRecorder = null;
let recordedChunks = [];
let sampleBlob = null;

chrome.storage.local.get({ apiKey: "", clonedVoices: [] }, (settings) => {
  apiKeyInput.value = settings.apiKey || "";
  renderVoiceList(settings.clonedVoices || []);
});

saveKeyBtn.addEventListener("click", () => {
  chrome.storage.local.set({ apiKey: apiKeyInput.value.trim() }, () => {
    keyStatus.textContent = "Saved";
    keyStatus.className = "success";
    setTimeout(() => (keyStatus.textContent = ""), 1500);
  });
});

recordBtn.addEventListener("click", async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recordedChunks = [];
    mediaRecorder = new MediaRecorder(stream);
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunks.push(e.data);
    };
    mediaRecorder.onstop = () => {
      sampleBlob = new Blob(recordedChunks, { type: "audio/webm" });
      preview.src = URL.createObjectURL(sampleBlob);
      preview.style.display = "block";
      cloneBtn.disabled = false;
      stream.getTracks().forEach((track) => track.stop());
    };
    mediaRecorder.start();
    recordBtn.disabled = true;
    stopBtn.disabled = false;
    recordBtn.innerHTML = '<span class="rec-dot"></span>Recording...';
  } catch (err) {
    statusEl.textContent = `Microphone access failed: ${err.message}`;
    statusEl.className = "error";
  }
});

stopBtn.addEventListener("click", () => {
  if (mediaRecorder && mediaRecorder.state !== "inactive") mediaRecorder.stop();
  recordBtn.disabled = false;
  stopBtn.disabled = true;
  recordBtn.textContent = "● Record sample";
});

fileInput.addEventListener("change", () => {
  if (fileInput.files && fileInput.files[0]) {
    sampleBlob = fileInput.files[0];
    preview.src = URL.createObjectURL(sampleBlob);
    preview.style.display = "block";
    cloneBtn.disabled = false;
  }
});

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function renderVoiceList(voices) {
  voiceListEl.querySelectorAll(".voice-row").forEach((el) => el.remove());
  emptyHint.style.display = voices.length ? "none" : "block";
  for (const voice of voices) {
    const row = document.createElement("div");
    row.className = "voice-row";
    row.innerHTML = `<span>${voice.name}</span>`;
    const removeBtn = document.createElement("button");
    removeBtn.textContent = "Remove";
    removeBtn.className = "danger";
    removeBtn.style.marginTop = "0";
    removeBtn.addEventListener("click", () => {
      chrome.storage.local.get({ clonedVoices: [] }, (settings) => {
        const updated = settings.clonedVoices.filter((v) => v.id !== voice.id);
        chrome.storage.local.set({ clonedVoices: updated }, () => renderVoiceList(updated));
      });
    });
    row.appendChild(removeBtn);
    voiceListEl.appendChild(row);
  }
}

cloneBtn.addEventListener("click", async () => {
  const name = voiceLabelInput.value.trim() || "My voice";
  const settings = await new Promise((resolve) => chrome.storage.local.get({ apiKey: "" }, resolve));

  if (!settings.apiKey) {
    statusEl.textContent = "Save your ElevenLabs API key first.";
    statusEl.className = "error";
    return;
  }
  if (!sampleBlob) {
    statusEl.textContent = "Record or upload a voice sample first.";
    statusEl.className = "error";
    return;
  }

  cloneBtn.disabled = true;
  statusEl.textContent = "Cloning your voice...";
  statusEl.className = "";

  try {
    const audioBase64 = await blobToBase64(sampleBlob);
    const response = await chrome.runtime.sendMessage({
      type: "elevenlabs-clone-voice",
      payload: { apiKey: settings.apiKey, name, audioBase64, mimeType: sampleBlob.type || "audio/webm" },
    });

    if (!response || !response.ok) {
      throw new Error((response && response.error) || "Unknown error");
    }

    chrome.storage.local.get({ clonedVoices: [] }, (current) => {
      const updated = [...current.clonedVoices, { id: response.result.voiceId, name }];
      chrome.storage.local.set({ clonedVoices: updated }, () => renderVoiceList(updated));
    });

    statusEl.textContent = "Voice cloned! Select it from the extension popup.";
    statusEl.className = "success";
    sampleBlob = null;
    preview.style.display = "none";
    voiceLabelInput.value = "";
  } catch (err) {
    statusEl.textContent = `Cloning failed: ${err.message}`;
    statusEl.className = "error";
  } finally {
    cloneBtn.disabled = false;
  }
});
