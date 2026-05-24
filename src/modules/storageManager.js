const SETTINGS_KEY = 'voicereader.settings.v1';
const PRESETS_KEY = 'voicereader.presets.v1';
const HISTORY_KEY = 'voicereader.history.v1';

export class StorageManager {
  saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {
      console.error('Failed to save settings:', e);
    }
  }

  loadSettings() {
    try {
      const data = localStorage.getItem(SETTINGS_KEY);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.error('Failed to load settings:', e);
      return null;
    }
  }

  savePresets(presets) {
    try {
      localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
    } catch (e) {
      console.error('Failed to save presets:', e);
    }
  }

  loadPresets() {
    try {
      const data = localStorage.getItem(PRESETS_KEY);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.error('Failed to load presets:', e);
      return null;
    }
  }

  saveHistory(history) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch (e) {
      console.error('Failed to save history:', e);
    }
  }

  loadHistory() {
    try {
      const data = localStorage.getItem(HISTORY_KEY);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.error('Failed to load history:', e);
      return null;
    }
  }
}
