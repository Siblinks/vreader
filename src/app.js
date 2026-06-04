import { TextProcessor } from './modules/textProcessor.js';
import { VoiceManager } from './modules/voiceManager.js';
import { UIController } from './modules/uiController.js';
import { StorageManager } from './modules/storageManager.js';

export class VoiceReaderApp {
  constructor() {
    this.textProcessor = new TextProcessor();
    this.voiceManager = new VoiceManager();
    this.uiController = new UIController();
    this.storageManager = new StorageManager();

    this.state = {
      isSpeaking: false,
      isPaused: false,
      currentOffset: 0,
      fullText: '',
      highlightStart: 0,
      highlightEnd: 0,
      fontSize: 16,
      contrast: 'normal', // 'normal', 'high', 'inverted'
      dyslexia: false,
      highlight: true,
      autoLang: true,
      detectedLang: null,
      rate: 1,
      pitch: 1,
      volume: 1,
      selectedVoiceURI: '',
      presets: [],
      history: [],
    };

    this.startTime = 0;
    this.pausedAtTime = 0;
    this.pausedAtOffset = 0;
    this.utterance = null;
    this.isRestarting = false;
  }

  async init() {
    console.log('Initializing VoiceReader...');

    // Load persisted state
    this.loadPersistedState();

    // Setup voice manager
    await this.voiceManager.init();
    this.voiceManager.onVoicesUpdated = () => this.updateVoiceSelect();
    this.updateVoiceSelect();

    // Setup UI
    this.setupEventListeners();
    this.updateUI();

    console.log('VoiceReader initialized');
  }

  setupEventListeners() {
    // Text area
    const textarea = document.getElementById('tts-text');
    textarea.addEventListener('input', (e) => this.handleTextChange(e));

    // Buttons
    document.getElementById('play-btn').addEventListener('click', () => this.play());
    document.getElementById('pause-btn').addEventListener('click', () => this.togglePause());
    document.getElementById('stop-btn').addEventListener('click', () => this.stop());

    // Sliders
    document.getElementById('speed-slider').addEventListener('input', (e) => this.handleSpeedChange(e));
    document.getElementById('pitch-slider').addEventListener('input', (e) => this.handlePitchChange(e));
    document.getElementById('volume-slider').addEventListener('input', (e) => this.handleVolumeChange(e));
    document.getElementById('font-size-slider').addEventListener('input', (e) => this.handleFontSizeChange(e));

    // Voice select
    document.getElementById('voice-select').addEventListener('change', (e) => this.handleVoiceChange(e));

    // Toggles
    document.getElementById('highlight-toggle').addEventListener('change', (e) => this.handleHighlightToggle(e));
    document.getElementById('dyslexia-toggle').addEventListener('change', (e) => this.handleDyslexiaToggle(e));
    document.getElementById('auto-lang-toggle').addEventListener('change', (e) => this.handleAutoLangToggle(e));

    // Presets
    document.getElementById('save-preset-btn').addEventListener('click', () => this.savePreset());
    document.getElementById('dyslexia-preset-btn').addEventListener('click', () => this.applyDyslexiaPreset());

    // History
    document.getElementById('clear-history-btn').addEventListener('click', () => this.clearHistory());

    // File upload
    const uploadBtn = document.getElementById('upload-file-btn');
    const fileInput = document.getElementById('file-input');
    uploadBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => this.handleFileUpload(e));

    // Contrast
    document.getElementById('contrast-btn').addEventListener('click', () => this.cycleContrast());

    // Focus-triggered live restart (mirrors React onFocus behavior):
    // when the user focuses Voice/Speed/Pitch/Volume controls while
    // speaking, restart playback from the current word using the
    // latest control values.
    const focusRestart = () => this.restartFromCurrent();
    ['voice-select', 'speed-slider', 'pitch-slider', 'volume-slider'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('focus', focusRestart);
    });
  }

  // Mirrors React getCurrentPlaybackOffset: estimate elapsed-time
  // progress and take the max of that and the last boundary event.
  getCurrentPlaybackOffset() {
    if (this.state.isPaused && this.pausedAtOffset > 0) {
      return this.pausedAtOffset;
    }
    if (!this.startTime) return this.state.currentOffset;
    const elapsedMs = Date.now() - this.startTime;
    const estimated = (elapsedMs / 1000) * 30 * this.state.rate;
    return Math.max(this.state.currentOffset, estimated);
  }

  restartFromCurrent() {
    if (!this.state.isSpeaking) return;
    this.isRestarting = true;
    const resumeFrom = this.getCurrentPlaybackOffset();
    this.speakFrom(resumeFrom);
    setTimeout(() => {
      this.isRestarting = false;
    }, 50);
  }

  handleTextChange(e) {
    this.state.fullText = e.target.value;
    this.updateCharCount();
    this.detectLanguage();
    this.savePersistentState();
  }

  detectLanguage() {
    this.state.detectedLang = this.textProcessor.detectLanguage(this.state.fullText);
    this.updateDetectedLangBadge();
  }

  updateCharCount() {
    const count = this.state.fullText.length;
    document.getElementById('char-count').textContent = `${count.toLocaleString()} characters`;
  }

  updateDetectedLangBadge() {
    const badge = document.getElementById('detected-lang');
    if (this.state.autoLang && this.state.detectedLang) {
      badge.textContent = `Detected: ${this.state.detectedLang}`;
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }
  }

  updateVoiceSelect() {
    const voices = this.voiceManager.getVoices();
    const select = document.getElementById('voice-select');
    select.innerHTML = '';

    const grouped = this.voiceManager.groupVoicesByLanguage();
    for (const [lang, langVoices] of grouped) {
      const optgroup = document.createElement('optgroup');
      optgroup.label = lang;
      for (const voice of langVoices) {
        const option = document.createElement('option');
        option.value = voice.voiceURI;
        option.textContent = voice.name;
        optgroup.appendChild(option);
      }
      select.appendChild(optgroup);
    }

    if (this.state.selectedVoiceURI) {
      select.value = this.state.selectedVoiceURI;
    } else {
      const defaultVoice = this.voiceManager.getDefaultVoice();
      if (defaultVoice) {
        this.state.selectedVoiceURI = defaultVoice.voiceURI;
        select.value = defaultVoice.voiceURI;
      }
    }
  }

  handleVoiceChange(e) {
    this.state.selectedVoiceURI = e.target.value;
    if (this.state.isSpeaking) {
      this.restartFromCurrent();
    }
    this.savePersistentState();
  }

  handleSpeedChange(e) {
    this.state.rate = parseFloat(e.target.value);
    document.getElementById('speed-value').textContent = `${this.state.rate.toFixed(1)}×`;
    if (this.state.isSpeaking && !this.isRestarting) {
      this.restartFromCurrent();
    }
    this.savePersistentState();
  }

  handlePitchChange(e) {
    this.state.pitch = parseFloat(e.target.value);
    document.getElementById('pitch-value').textContent = `${this.state.pitch.toFixed(1)}`;
    if (this.state.isSpeaking && !this.isRestarting) {
      this.restartFromCurrent();
    }
    this.savePersistentState();
  }

  handleVolumeChange(e) {
    this.state.volume = parseFloat(e.target.value);
    document.getElementById('volume-value').textContent = `${Math.round(this.state.volume * 100)}%`;
    if (this.state.isSpeaking && !this.isRestarting) {
      this.restartFromCurrent();
    }
    this.savePersistentState();
  }

  handleFontSizeChange(e) {
    this.state.fontSize = parseInt(e.target.value);
    document.getElementById('font-size-value').textContent = `${this.state.fontSize}px`;
    document.documentElement.style.setProperty('--font-size-base', `${this.state.fontSize}px`);
    this.savePersistentState();
  }

  handleHighlightToggle(e) {
    this.state.highlight = e.target.checked;
    this.savePersistentState();
  }

  handleDyslexiaToggle(e) {
    this.state.dyslexia = e.target.checked;
    document.body.classList.toggle('dyslexia-mode', this.state.dyslexia);
    this.savePersistentState();
  }

  handleAutoLangToggle(e) {
    this.state.autoLang = e.target.checked;
    const voiceSelect = document.getElementById('voice-select');
    voiceSelect.disabled = this.state.autoLang;
    document.getElementById('auto-lang-hint').style.display = this.state.autoLang ? 'block' : 'none';
    this.updateDetectedLangBadge();
    this.savePersistentState();
  }

  async handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await this.textProcessor.extractTextFromFile(file);
      document.getElementById('tts-text').value = text;
      this.state.fullText = text;
      this.updateCharCount();
      this.detectLanguage();
      this.savePersistentState();
    } catch (error) {
      alert(`Error reading file: ${error.message}`);
    }
  }

  async play() {
    if (!this.state.fullText.trim()) return;
    if (!('speechSynthesis' in window)) {
      alert('Speech synthesis is not supported in this browser.');
      return;
    }
    // Voices may load asynchronously (esp. Chrome/Android). Wait once if empty.
    if (this.voiceManager.getVoices().length === 0) {
      await new Promise((resolve) => {
        const t = setTimeout(resolve, 1000);
        window.speechSynthesis.addEventListener(
          'voiceschanged',
          () => { clearTimeout(t); resolve(); },
          { once: true }
        );
      });
      this.updateVoiceSelect();
    }
    // Flip UI immediately so Pause/Stop become enabled without waiting on onstart.
    this.state.isSpeaking = true;
    this.state.isPaused = false;
    this.updateUI();
    this.speakFrom(0);
  }

  speakFrom(startOffset) {
    const text = this.state.fullText;
    const slice = text.slice(Math.max(0, Math.min(startOffset, text.length)));
    if (!slice.trim()) return;

    // Detach handlers from any in-flight utterance so its async
    // onend/onerror (fired by the cancel below) cannot clobber the
    // state of the new utterance we are about to start.
    if (this.utterance) {
      this.utterance.onstart = null;
      this.utterance.onend = null;
      this.utterance.onerror = null;
      this.utterance.onboundary = null;
    }

    window.speechSynthesis.cancel();

    this.utterance = new SpeechSynthesisUtterance(slice);

    // Select voice
    let voice = null;
    if (this.state.autoLang && this.state.detectedLang) {
      voice = this.voiceManager.getVoiceForLanguage(this.state.detectedLang);
    }
    if (!voice && this.state.selectedVoiceURI) {
      voice = this.voiceManager.getVoiceByURI(this.state.selectedVoiceURI);
    }
    if (voice) {
      this.utterance.voice = voice;
    }

    this.utterance.rate = this.state.rate;
    this.utterance.pitch = this.state.pitch;
    this.utterance.volume = this.state.volume;

    this.state.currentOffset = startOffset;
    this.startTime = Date.now();
    this.pausedAtTime = 0;
    this.pausedAtOffset = 0;

    this.utterance.onstart = () => {
      this.state.isSpeaking = true;
      this.state.isPaused = false;
      this.updateUI();
    };

    this.utterance.onend = () => {
      if (!this.isRestarting) {
        this.state.isSpeaking = false;
        this.state.isPaused = false;
        this.addToHistory(text);
        this.updateUI();
      }
    };

    this.utterance.onerror = () => {
      if (!this.isRestarting) {
        this.state.isSpeaking = false;
        this.state.isPaused = false;
        this.updateUI();
      }
    };

    this.utterance.onboundary = (e) => {
      const offset = (e.charIndex ?? 0) + startOffset;
      this.state.currentOffset = offset;
      this.updateHighlight(offset, (e.charLength ?? 10));
    };

    window.speechSynthesis.speak(this.utterance);
  }

  togglePause() {
    if (!this.state.isSpeaking) return;

    if (this.state.isPaused) {
      window.speechSynthesis.resume();
      this.state.isPaused = false;
      this.startTime = Date.now() - (this.pausedAtTime - this.startTime);
    } else {
      window.speechSynthesis.pause();
      this.state.isPaused = true;
      this.pausedAtTime = Date.now();
      this.pausedAtOffset = this.state.currentOffset;
    }

    this.updateUI();
  }

  stop() {
    // Detach handlers first so the cancel below doesn't fire onend
    // and spuriously add the text to history as if it finished.
    if (this.utterance) {
      this.utterance.onstart = null;
      this.utterance.onend = null;
      this.utterance.onerror = null;
      this.utterance.onboundary = null;
      this.utterance = null;
    }
    window.speechSynthesis.cancel();
    this.state.isSpeaking = false;
    this.state.isPaused = false;
    this.state.currentOffset = 0;
    this.clearHighlight();
    this.updateUI();
  }


  updateHighlight(start, length) {
    if (!this.state.highlight) return;
    this.state.highlightStart = start;
    this.state.highlightEnd = start + length;
    this.renderPreview();
  }

  clearHighlight() {
    this.state.highlightStart = 0;
    this.state.highlightEnd = 0;
    document.getElementById('preview-container').style.display = 'none';
    document.getElementById('tts-text').style.display = 'block';
  }

  renderPreview() {
    if (!this.state.highlight || !this.state.isSpeaking) {
      document.getElementById('preview-container').style.display = 'none';
      document.getElementById('tts-text').style.display = 'block';
      return;
    }

    const text = this.state.fullText;
    const start = this.state.highlightStart;
    const end = this.state.highlightEnd;

    const before = text.slice(0, start);
    const highlighted = text.slice(start, end);
    const after = text.slice(end);

    const container = document.getElementById('preview-container');
    container.innerHTML = '';
    container.appendChild(document.createTextNode(before));

    const mark = document.createElement('span');
    mark.className = 'preview-highlight';
    mark.textContent = highlighted;
    container.appendChild(mark);

    container.appendChild(document.createTextNode(after));
    container.style.display = 'block';
    document.getElementById('tts-text').style.display = 'none';
  }

  addToHistory(text) {
    const trimmed = text.trim();
    if (!trimmed) return;

    const item = {
      id: crypto.randomUUID(),
      preview: trimmed.slice(0, 80),
      text: trimmed,
      timestamp: Date.now(),
      chars: trimmed.length,
      lang: this.state.detectedLang,
    };

    this.state.history = [item, ...this.state.history].slice(0, 20);
    this.storageManager.saveHistory(this.state.history);
    this.updateHistoryUI();
  }

  loadHistory(id) {
    const item = this.state.history.find((h) => h.id === id);
    if (item) {
      document.getElementById('tts-text').value = item.text;
      this.state.fullText = item.text;
      this.updateCharCount();
      this.detectLanguage();
    }
  }

  deleteHistory(id) {
    this.state.history = this.state.history.filter((h) => h.id !== id);
    this.storageManager.saveHistory(this.state.history);
    this.updateHistoryUI();
  }

  clearHistory() {
    this.state.history = [];
    this.storageManager.saveHistory([]);
    this.updateHistoryUI();
  }

  savePreset() {
    const name = document.getElementById('preset-name').value.trim() || `Preset ${this.state.presets.length + 1}`;
    const preset = {
      id: crypto.randomUUID(),
      name,
      rate: this.state.rate,
      pitch: this.state.pitch,
      volume: this.state.volume,
      voiceURI: this.state.selectedVoiceURI,
      dyslexia: this.state.dyslexia,
      highlight: this.state.highlight,
      autoLang: this.state.autoLang,
    };

    this.state.presets = [...this.state.presets, preset];
    this.storageManager.savePresets(this.state.presets);
    document.getElementById('preset-name').value = '';
    this.updatePresetsUI();
  }

  applyPreset(id) {
    const preset = this.state.presets.find((p) => p.id === id);
    if (!preset) return;

    this.state.rate = preset.rate;
    this.state.pitch = preset.pitch;
    this.state.volume = preset.volume;
    this.state.selectedVoiceURI = preset.voiceURI;
    this.state.dyslexia = preset.dyslexia;
    this.state.highlight = preset.highlight;
    this.state.autoLang = preset.autoLang;

    document.getElementById('speed-slider').value = preset.rate;
    document.getElementById('pitch-slider').value = preset.pitch;
    document.getElementById('volume-slider').value = preset.volume;
    document.getElementById('voice-select').value = preset.voiceURI;
    document.getElementById('dyslexia-toggle').checked = preset.dyslexia;
    document.getElementById('highlight-toggle').checked = preset.highlight;
    document.getElementById('auto-lang-toggle').checked = preset.autoLang;

    this.updateUI();
    this.savePersistentState();
  }

  deletePreset(id) {
    this.state.presets = this.state.presets.filter((p) => p.id !== id);
    this.storageManager.savePresets(this.state.presets);
    this.updatePresetsUI();
  }

  applyDyslexiaPreset() {
    this.state.dyslexia = true;
    this.state.rate = 0.85;
    this.state.pitch = 1;
    this.state.highlight = true;

    document.getElementById('dyslexia-toggle').checked = true;
    document.getElementById('speed-slider').value = 0.85;
    document.getElementById('highlight-toggle').checked = true;

    document.body.classList.add('dyslexia-mode');
    this.updateUI();
    this.savePersistentState();
  }

  cycleContrast() {
    const modes = ['normal', 'high', 'inverted'];
    const currentIndex = modes.indexOf(this.state.contrast);
    this.state.contrast = modes[(currentIndex + 1) % modes.length];

    document.body.classList.remove('high-contrast', 'inverted');
    if (this.state.contrast === 'high') {
      document.body.classList.add('high-contrast');
    } else if (this.state.contrast === 'inverted') {
      document.body.classList.add('inverted');
    }

    const labels = {
      normal: 'Normal contrast',
      high: 'High contrast',
      inverted: 'Inverted',
    };
    const btn = document.getElementById('contrast-btn');
    btn.textContent = labels[this.state.contrast];
    btn.title = `Contrast: ${labels[this.state.contrast]}`;

    this.savePersistentState();
  }

  updatePresetsUI() {
    const list = document.getElementById('presets-list');
    const noPresetsMsg = document.getElementById('no-presets');

    if (this.state.presets.length === 0) {
      list.innerHTML = '';
      noPresetsMsg.style.display = 'block';
      return;
    }

    noPresetsMsg.style.display = 'none';
    list.innerHTML = this.state.presets
      .map(
        (preset) => `
        <div class="list-item">
          <div class="list-item-content">
            <div class="list-item-title">${preset.name}</div>
            <div class="list-item-meta">
              ${preset.rate.toFixed(1)}× speed · pitch ${preset.pitch.toFixed(1)} · vol ${Math.round(preset.volume * 100)}%
              ${preset.dyslexia ? ' · dyslexia' : ''}
              ${preset.autoLang ? ' · auto-lang' : ''}
            </div>
          </div>
          <div class="list-item-actions">
            <button class="btn btn-sm btn-secondary" onclick="window.app.applyPreset('${preset.id}')">Apply</button>
            <button class="btn btn-sm btn-ghost" onclick="window.app.deletePreset('${preset.id}')" aria-label="Delete preset">🗑️</button>
          </div>
        </div>
      `
      )
      .join('');
  }

  updateHistoryUI() {
    const list = document.getElementById('history-list');
    const noHistoryMsg = document.getElementById('no-history');
    const clearBtn = document.getElementById('clear-history-btn');
    const countText = document.getElementById('history-count');

    countText.textContent = `Your last ${this.state.history.length || 0} read items (saved locally).`;

    if (this.state.history.length === 0) {
      list.innerHTML = '';
      noHistoryMsg.style.display = 'block';
      clearBtn.style.display = 'none';
      return;
    }

    noHistoryMsg.style.display = 'none';
    clearBtn.style.display = 'inline-flex';
    list.innerHTML = this.state.history
      .map(
        (item) => `
        <div class="list-item">
          <div class="list-item-content">
            <div class="list-item-title">${item.preview}</div>
            <div class="list-item-meta">
              ${new Date(item.timestamp).toLocaleString()} · ${item.chars.toLocaleString()} chars
              ${item.lang ? ` · ${item.lang}` : ''}
            </div>
          </div>
          <div class="list-item-actions">
            <button class="btn btn-sm btn-secondary" onclick="window.app.loadHistory('${item.id}')">Load</button>
            <button class="btn btn-sm btn-ghost" onclick="window.app.deleteHistory('${item.id}')" aria-label="Delete history item">🗑️</button>
          </div>
        </div>
      `
      )
      .join('');
  }

  updateUI() {
    const playBtn = document.getElementById('play-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const stopBtn = document.getElementById('stop-btn');
    const statusDot = document.getElementById('status-dot');
    const statusText = document.getElementById('status-text');
    const playText = document.getElementById('play-text');

    playBtn.disabled = !this.state.fullText.trim();
    pauseBtn.disabled = !this.state.isSpeaking;
    stopBtn.disabled = !this.state.isSpeaking;

    if (this.state.isSpeaking) {
      playText.textContent = 'Restart';
      statusDot.classList.remove('paused');
      if (this.state.isPaused) {
        statusDot.classList.add('paused');
        statusText.textContent = 'Paused';
      } else {
        statusDot.classList.add('speaking');
        statusText.textContent = 'Speaking';
      }
    } else {
      playText.textContent = 'Play';
      statusDot.classList.remove('speaking', 'paused');
      statusText.textContent = 'Idle';
    }

    this.renderPreview();
  }

  loadPersistedState() {
    const settings = this.storageManager.loadSettings();
    if (settings) {
      this.state = { ...this.state, ...settings };
    }

    this.state.presets = this.storageManager.loadPresets() || [];
    this.state.history = this.storageManager.loadHistory() || [];

    // Apply persisted settings
    document.getElementById('speed-slider').value = this.state.rate;
    document.getElementById('pitch-slider').value = this.state.pitch;
    document.getElementById('volume-slider').value = this.state.volume;
    document.getElementById('font-size-slider').value = this.state.fontSize;
    document.getElementById('dyslexia-toggle').checked = this.state.dyslexia;
    document.getElementById('highlight-toggle').checked = this.state.highlight;
    document.getElementById('auto-lang-toggle').checked = this.state.autoLang;

    if (this.state.dyslexia) {
      document.body.classList.add('dyslexia-mode');
    }

    if (this.state.contrast === 'high') {
      document.body.classList.add('high-contrast');
    } else if (this.state.contrast === 'inverted') {
      document.body.classList.add('inverted');
    }

    document.documentElement.style.setProperty('--font-size-base', `${this.state.fontSize}px`);

    this.updatePresetsUI();
    this.updateHistoryUI();
  }

  savePersistentState() {
    this.storageManager.saveSettings({
      rate: this.state.rate,
      pitch: this.state.pitch,
      volume: this.state.volume,
      selectedVoiceURI: this.state.selectedVoiceURI,
      fontSize: this.state.fontSize,
      dyslexia: this.state.dyslexia,
      highlight: this.state.highlight,
      autoLang: this.state.autoLang,
      contrast: this.state.contrast,
    });
  }
}

// Instance is created and exposed on window from src/main.js
