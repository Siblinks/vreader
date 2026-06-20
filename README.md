# VoiceReader

A fast, accessible text-to-speech reader for the web. Paste text, upload a document, and listen — with live word highlighting, voice selection, and reading modes built for dyslexia and low-vision users.

## Features

- **Text-to-speech** powered by the browser's native Speech Synthesis API — no server round-trips, no API keys.
- **Live word highlighting** that follows speech as it's read.
- **Live control updates** — adjust rate, pitch, and volume while reading without restarting.
- **Voice selection** with automatic language detection and a searchable list of all installed system voices.
- **Dyslexia mode** with an OpenDyslexic-friendly font, increased letter spacing, and calmer line height.
- **Contrast modes** — light, dark, high-contrast, and warm cream — plus an adjustable font size.
- **Saved presets** for your preferred voice, speed, and styling.
- **Reading history** so you can return to previously read passages.
- **File upload with OCR** — extract text from PDFs, Word documents, ePub files, plain text, and images.

## Supported file types

| Format | Library |
| --- | --- |
| PDF (`.pdf`) | `pdfjs-dist` |
| Word (`.docx`) | `mammoth` |
| ePub (`.epub`) | `jszip` |
| Plain text (`.txt`, `.md`) | native |
| Images (`.png`, `.jpg`, `.jpeg`, `.webp`) | `tesseract.js` OCR |

## Supported browsers

Any modern Chromium, Firefox, or Safari build that ships the Web Speech API. The set of voices available depends on your operating system. Chrome on desktop and Safari on macOS/iOS expose the widest selection.

## Tech stack

- [TanStack Start](https://tanstack.com/start) (v1) with file-based routing
- React 19 + TypeScript (strict)
- Vite 7
- Tailwind CSS v4 with shadcn/ui components
- `pdfjs-dist`, `mammoth`, `jszip`, `tesseract.js` for client-side document parsing

## Getting started

Requirements: [Bun](https://bun.sh) (or Node 20+ with npm).

```bash
# install dependencies
bun install

# start the dev server
bun run dev
```

The app starts on `http://localhost:8080` by default.

```bash
# build for production
bun run build

# preview the production build
bun run start
```

## Usage

1. Paste text into the editor, or drop in a file from the upload panel.
2. Pick a voice from the **Voice** menu — language is detected automatically from the text.
3. Press **Play**. Use the rate, pitch, and volume sliders at any time; changes apply live.
4. Toggle **Dyslexia mode**, switch contrast, or bump the font size from the reader settings.
5. Save a preset to reuse your favourite combination on the next visit.

## Privacy

All speech synthesis, document parsing, and OCR happen entirely in your browser. Nothing you paste or upload leaves your device.

## License

MIT
