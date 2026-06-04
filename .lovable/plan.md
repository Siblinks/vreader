## Root cause

`VoiceManager.init()` in `src/modules/voiceManager.js` has three bugs that make voice loading unreliable:

1. **Dead branch**: `if (this.voices.length > 0)` checks the *cached* array — which is always `[]` at construction — so the synchronous-load path is never taken. Browsers that already have voices ready (Safari, sometimes Firefox) still wait for an event that may never fire.
2. **No timeout / no resolve**: If `voiceschanged` never fires (some Chromium builds, headless, or when voices are already present), `init()` hangs forever — and `app.init()` awaits it, so the rest of setup (event listeners, UI enable) is blocked.
3. **One-shot, no re-sync**: Voices can change mid-session (OS language pack install, late async load). `onvoiceschanged = loadVoices` only fires once for `init()`'s promise and is then effectively unused; the cached list goes stale.

The recent `play()` workaround papers over this on the first tap, but the underlying manager is still broken — e.g. `groupVoicesByLanguage()` returns nothing on first render, the voice `<select>` is empty, and `getVoiceForLanguage()` always misses until the user clicks Play.

## Fix

Rewrite `VoiceManager.init()` to:
- Read `speechSynthesis.getVoices()` **synchronously first** and resolve immediately if non-empty.
- Otherwise, race three signals: a `voiceschanged` event, a short polling interval (every 100 ms — needed for some Chromium builds that populate voices without firing the event), and a 2 s timeout fallback that resolves with whatever is available (even empty).
- Keep a **persistent** `voiceschanged` listener that re-reads `getVoices()` and calls an optional `onVoicesUpdated` callback, so the app can refresh the voice `<select>` if the OS loads more voices later.

Then in `src/app.js`:
- After `voiceManager.init()`, wire `voiceManager.onVoicesUpdated = () => this.updateVoiceSelect()` so the dropdown refreshes when new voices arrive.
- Simplify the recently-added wait-loop inside `play()` — it becomes a no-op safety net since the manager now handles late loading itself. Keep the `speechSynthesis` availability check.

## Files touched
- `src/modules/voiceManager.js` — rewrite `init()`, add `onVoicesUpdated` hook.
- `src/app.js` — register the update callback in `init()`; trim the wait-loop in `play()`.

## Verification
1. Hard reload preview → voice `<select>` populates within ~1 s (not after first Play click).
2. Detected-language badge picks a matching voice on first read.
3. Play works on first tap with no console warnings; Pause/Stop enable immediately.