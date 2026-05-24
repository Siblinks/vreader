export class VoiceManager {
  constructor() {
    this.voices = [];
  }

  async init() {
    return new Promise((resolve) => {
      const loadVoices = () => {
        this.voices = window.speechSynthesis.getVoices();
        resolve();
      };

      if (this.voices.length > 0) {
        loadVoices();
      } else {
        window.speechSynthesis.onvoiceschanged = loadVoices;
      }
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
