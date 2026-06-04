## Confirmed issues

**1. PDF upload error — confirmed.**
In `src/modules/textProcessor.js` (line ~60):
```js
const { default: pdfjs } = await import('pdfjs-dist');
pdfjs.GlobalWorkerOptions.workerSrc = ...
```
`pdfjs-dist` has no `default` export, so `pdfjs` is `undefined`, producing exactly the reported error: *"Cannot read properties of undefined (reading 'GlobalWorkerOptions')"*.

**2. Play / Pause / Stop "not clickable" — partially confirmed.**
- `Pause` and `Stop` are intentionally `disabled` until speech starts (see `updateUI` at `src/app.js` lines 629–631). That's correct behavior, not a bug — they only enable while speaking.
- `Play` is enabled whenever the textarea has content. On mobile (390px viewport) the three buttons stack/wrap inside `.controls-row`; nothing blocks them. They should be clickable.
- The likely real symptom: tapping Play on iOS/Safari without a prior user gesture, or with no voices loaded yet, can silently no-op. The Speech API also requires a user gesture and a valid voice. We'll add a small guard so Play gives feedback when blocked, and so Pause/Stop become reachable as soon as speech actually starts.

## Fixes

### A. `src/modules/textProcessor.js` — fix pdfjs import
Replace the broken default import with a namespace import and pin the worker to the matching version:
```js
const pdfjs = await import('pdfjs-dist');
pdfjs.GlobalWorkerOptions.workerSrc =
  `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;
```
Same fix pattern is already used correctly in `src/modules/documentReader.js`, so this aligns the two.

### B. `src/app.js` — make Play robust
In `play()` (line 265):
- Bail with a clear `alert` if `window.speechSynthesis` is unavailable.
- If `voiceManager.getVoices()` is empty, wait once for `voiceschanged` (max ~1s) then proceed — covers the Chrome/Android race where voices load late and `speak()` silently fails.
- Immediately set `state.isSpeaking = true` and call `updateUI()` before `speak()` so Pause/Stop enable instantly (the real `onstart` will reaffirm it).

No other behavior changes. Pause/Stop logic itself is already correct from the prior fix.

## Files touched
- `src/modules/textProcessor.js` — 2-line import fix
- `src/app.js` — small guard inside `play()` / `speakFrom()`

## Verification
1. Upload a `.pdf` → text extracted, no alert.
2. With default text present, tap Play → status flips to "Speaking", Pause and Stop become enabled, audio plays.
3. Pause → "Paused", tap again → resumes. Stop → returns to "Idle", buttons reset.