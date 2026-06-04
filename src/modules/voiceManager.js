export class VoiceManager {
  constructor() {
    this.voices = [];
    this.onVoicesUpdated = null;
    this._pollTimer = null;
  }

  _readVoices() {
    if (!('speechSynthesis' in window)) return [];
    return window.speechSynthesis.getVoices() || [];
  }

  init() {
    // Synchronous-first: many browsers (Safari, Firefox) already have
    // voices populated by the time we get here.
    const initial = this._readVoices();
    if (initial.length > 0) {
      this.voices = initial;
    }

    // Always keep a persistent listener so the cached list stays fresh
    // when the OS loads more voices later (language packs, network voices).
    if ('speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        const next = this._readVoices();
        if (next.length) {
          this.voices = next;
          if (this.onVoicesUpdated) this.onVoicesUpdated();
        }
      });
    }

    if (this.voices.length > 0) return Promise.resolve();

    // Race three signals to avoid hanging on browsers that never fire
    // `voiceschanged` or that populate voices silently.
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearInterval(this._pollTimer);
        clearTimeout(timeoutId);
        if (this.onVoicesUpdated && this.voices.length) this.onVoicesUpdated();
        resolve();
      };

      this._pollTimer = setInterval(() => {
        const next = this._readVoices();
        if (next.length) {
          this.voices = next;
          finish();
        }
      }, 100);

      if ('speechSynthesis' in window) {
        window.speechSynthesis.addEventListener(
          'voiceschanged',
          () => {
            const next = this._readVoices();
            if (next.length) {
              this.voices = next;
              finish();
            }
          },
          { once: true }
        );
      }

      // Last-resort: resolve after 2s even if no voices are available,
      // so app init doesn't hang.
      const timeoutId = setTimeout(finish, 2000);
    });
  }

  getVoices() {
    return this.voices;
  }

  getVoiceByURI(uri) {
    return this.voices.find((v) => v.voiceURI === uri);
  }

  getVoiceForLanguage(lang) {
    const lc = lang.toLowerCase();
    return (
      this.voices.find((v) => v.lang.toLowerCase().startsWith(lc) && v.default) ||
      this.voices.find((v) => v.lang.toLowerCase().startsWith(lc + '-')) ||
      this.voices.find((v) => v.lang.toLowerCase().startsWith(lc))
    );
  }

  getDefaultVoice() {
    const en = this.voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    return en || this.voices[0];
  }

  groupVoicesByLanguage() {
    const map = new Map();
    for (const voice of this.voices) {
      const lang = voice.lang || 'Other';
      if (!map.has(lang)) {
        map.set(lang, []);
      }
      map.get(lang).push(voice);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }
}
