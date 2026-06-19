## Plan: Add README.md for GitHub publication

Goal: Create a `README.md` at the project root so the GitHub sync will pick it up and publish it alongside the project code.

### What will be added
- A new `README.md` file in the project root with a full-length README.
- The README will include:
  - Project title and tagline for the voice reader / text-to-speech app.
  - Feature list (live TTS controls, word highlighting, voice selection, dyslexia mode, contrast modes, adjustable font, presets, reading history, file upload with OCR).
  - Supported browsers and file formats.
  - Tech stack summary (TanStack Start, React 19, Tailwind CSS, shadcn/ui, pdfjs-dist, mammoth.js, Tesseract.js, jszip).
  - Getting started / setup instructions.
  - Usage notes and privacy / license section.
- The file will be written in Markdown only; no code or UI changes.

### After implementation
- GitHub sync will detect the new file and push it to the connected repository automatically.
- A short confirmation will be shared once the file is written.