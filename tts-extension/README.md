# Read Aloud on Highlight

A browser extension: highlight any text on any page (including Claude's responses) and it's read aloud immediately — either with your system's built-in voices, or in your own cloned voice. No copy-paste needed.

## Install (Chrome / Edge / Brave)

1. Go to `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the `tts-extension` folder.
4. Highlight text on any page — it reads aloud right away.

## Choosing a system voice

Click the extension icon to open settings:

- **Voice** — pick from every voice installed on your system, or leave on "Default" to use your browser/OS default.
- **Speed**, **Pitch**, **Volume** — adjust to taste.
- **Test voice** — preview the current settings before using them.

Settings are saved on-device and apply to every highlight going forward until changed.

## Using your own cloned voice

The browser's built-in voices can't be cloned — that requires an actual voice-cloning service. This extension uses [ElevenLabs](https://elevenlabs.io) for that part:

1. In the popup, click **Clone / manage voices** (opens a full settings page).
2. Paste in your ElevenLabs API key (from your ElevenLabs account) and save it — it's stored only on this device, never synced anywhere.
3. Record a 10–30 second voice sample right in the page (or upload an audio file), name it, and click **Clone this voice**.
4. Back in the popup, switch **Voice source** to "My cloned voice" and pick it from the list.
5. Highlight text anywhere — it's now spoken in your voice.

Voice cloning on ElevenLabs' side may require a paid plan; check their current pricing. Pitch adjustment only applies to system voices — cloned voice playback uses ElevenLabs' own generated audio, adjustable by speed and volume.

## How it works

- A content script listens for text selections on the page.
- **System voice**: it calls the browser's built-in `speechSynthesis` API directly — no network requests, nothing leaves your machine.
- **Cloned voice**: it messages a background service worker, which sends the highlighted text to the ElevenLabs API (using your saved key) and plays back the returned audio.
- Selecting new text interrupts whatever is currently being read and starts the new selection immediately.
