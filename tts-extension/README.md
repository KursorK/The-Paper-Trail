# Read Aloud on Highlight

A browser extension: highlight any text on any page (including Claude's responses) and it's read aloud immediately using your system's text-to-speech voices. No copy-paste needed.

## Install (Chrome / Edge / Brave)

1. Go to `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the `tts-extension` folder.
4. Highlight text on any page — it reads aloud right away.

## Choosing a voice

Click the extension icon to open settings:

- **Voice** — pick from every voice installed on your system, or leave on "Default" to use your browser/OS default.
- **Speed**, **Pitch**, **Volume** — adjust to taste.
- **Test voice** — preview the current settings before using them.

Settings are saved automatically (synced via your browser profile) and apply to every highlight going forward until changed.

## How it works

- A content script listens for text selections on the page and calls the browser's built-in `speechSynthesis` API — no network requests, no external service, nothing leaves your machine.
- Selecting new text interrupts whatever is currently being read and starts the new selection immediately.
