// Constants
const SAMPLE = "Welcome to VoiceReader. Paste or type any text here, choose a voice, then press Play. Adjust the speed and pitch sliders to find what feels most comfortable to listen to.";
const PRESETS_KEY = "voicereader.presets.v1";
const SETTINGS_KEY = "voicereader.settings.v1";

// State
let state = {
  text: SAMPLE,
  voices: [],
  voiceURI: "",
  rate: 1,
  pitch: 1,
  volume: 1,
  isSpeaking: false,
  isPaused: false,
  supported: true,
  highlight: true,
  dyslexia: false,
  autoLang: true,
  detectedLang: null,
  highlightRange: null,
  presets: [],
};

let utterRef = null;
let highlightIndex = 0;
let words = [];

// DOM Elements
const elements = {
  textInput: null,
  charCount: null,
  playBtn: null,
  pauseBtn: null,
  stopBtn: null,
  statusText: null,
  voiceSelect: null,
  voiceNotSupported: null,
  rateSlider: null,
  rateValue: null,
  pitchSlider: null,
  pitchValue: null,
  volumeSlider: null,
  volumeValue: null,
  highlightToggle: null,
  dyslexiaToggle: null,
  autoLangToggle: null,
  detectedLangContainer: null,
  detectedLang: null,
  presetName: null,
  savePresetBtn: null,
  presetsList: null,
};

// Language Detection
function detectLang(text) {
  const t = text.trim();
  if (!t) return null;

  // Script-based detection
  if (/[\u3040-\u30ff]/.test(t)) return "ja";
  if (/[\uac00-\ud7af]/.test(t)) return "ko";
  if (/[\u4e00-\u9fff]/.test(t)) return "zh";
  if (/[\u0600-\u06ff]/.test(t)) return "ar";
  if (/[\u0400-\u04ff]/.test(t)) return "ru";
  if (/[\u0590-\u05ff]/.test(t)) return "he";
  if (/[\u0900-\u097f]/.test(t)) return "hi";
  if (/[\u0e00-\u0e7f]/.test(t)) return "th";

  const sample = " " + t.toLowerCase().slice(0, 600) + " ";
  const score = {};

  const bump = (lang, words) => {
    let s = 0;
    for (const w of words) {
      const re = new RegExp(`\\s${w}\\s`, "g");
      const m = sample.match(re);
      if (m) s += m.length;
    }
    score[lang] = s;
  };

  bump("en", ["the", "and", "is", "of", "to", "in", "that", "it", "you", "for"]);
  bump("es", ["el", "la", "los", "las", "y", "de", "que", "es", "en", "un", "una", "por"]);
  bump("fr", ["le", "la", "les", "et", "de", "que", "est", "un", "une", "pour", "dans"]);
  bump("de", ["der", "die", "das", "und", "ist", "ein", "eine", "nicht", "mit", "von", "den"]);
  bump("it", ["il", "la", "che", "di", "e", "un", "una", "per", "con", "non", "sono"]);
  bump("pt", ["o", "a", "os", "as", "que", "de", "e", "um", "uma", "para", "com", "não"]);
  bump("nl", ["de", "het", "een", "en", "is", "van", "dat", "niet", "met", "voor"]);

  let best = null;
  let bestScore = 1;
  for (const [k, v] of Object.entries(score)) {
    if (v > bestScore) {
      bestScore = v;
      best = k;
    }
  }
  return best;
}

// Language name mapping
function getLangName(code) {
  const langNames = {
    en: "English",
    es: "Spanish",
    fr: "French",
    de: "German",
    it: "Italian",
    pt: "Portuguese",
    nl: "Dutch",
    ja: "Japanese",
    ko: "Korean",
    zh: "Chinese",
    ar: "Arabic",
    ru: "Russian",
    he: "Hebrew",
    hi: "Hindi",
    th: "Thai",
  };
  return langNames[code] || code;
}

// Initialize
function init() {
  cacheElements();
  loadSettings();
  loadVoices();
  setupEventListeners();
  updateUI();
}

function cacheElements() {
  elements.textInput = document.getElementById("textInput");
  elements.charCount = document.getElementById("charCount");
  elements.playBtn = document.getElementById("playBtn");
  elements.pauseBtn = document.getElementById("pauseBtn");
  elements.stopBtn = document.getElementById("stopBtn");
  elements.statusText = document.getElementById("statusText");
  elements.voiceSelect = document.getElementById("voiceSelect");
  elements.voiceNotSupported = document.getElementById("voiceNotSupported");
  elements.rateSlider = document.getElementById("rateSlider");
  elements.rateValue = document.getElementById("rateValue");
  elements.pitchSlider = document.getElementById("pitchSlider");
  elements.pitchValue = document.getElementById("pitchValue");
  elements.volumeSlider = document.getElementById("volumeSlider");
  elements.volumeValue = document.getElementById("volumeValue");
  elements.highlightToggle = document.getElementById("highlightToggle");
  elements.dyslexiaToggle = document.getElementById("dyslexiaToggle");
  elements.autoLangToggle = document.getElementById("autoLangToggle");
  elements.detectedLangContainer = document.getElementById("detectedLangContainer");
  elements.detectedLang = document.getElementById("detectedLang");
  elements.presetName = document.getElementById("presetName");
  elements.savePresetBtn = document.getElementById("savePresetBtn");
  elements.presetsList = document.getElementById("presetsList");
}

function loadSettings() {
  try {
    const p = localStorage.getItem(PRESETS_KEY);
    if (p) state.presets = JSON.parse(p);

    const s = localStorage.getItem(SETTINGS_KEY);
    if (s) {
      const parsed = JSON.parse(s);
      if (typeof parsed.rate === "number") state.rate = parsed.rate;
      if (typeof parsed.pitch === "number") state.pitch = parsed.pitch;
      if (typeof parsed.volume === "number") state.volume = parsed.volume;
      if (typeof parsed.voiceURI === "string") state.voiceURI = parsed.voiceURI;
      if (typeof parsed.dyslexia === "boolean") state.dyslexia = parsed.dyslexia;
      if (typeof parsed.highlight === "boolean") state.highlight = parsed.highlight;
      if (typeof parsed.autoLang === "boolean") state.autoLang = parsed.autoLang;
    }
  } catch (e) {
    console.error("Error loading settings:", e);
  }
}

function saveSettings() {
  try {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        rate: state.rate,
        pitch: state.pitch,
        volume: state.volume,
        voiceURI: state.voiceURI,
        dyslexia: state.dyslexia,
        highlight: state.highlight,
        autoLang: state.autoLang,
      })
    );
  } catch (e) {
    console.error("Error saving settings:", e);
  }
}

function loadVoices() {
  if (!("speechSynthesis" in window)) {
    state.supported = false;
    elements.voiceNotSupported.classList.remove("hidden");
    elements.playBtn.disabled = true;
    return;
  }

  const loadVoicesWhenReady = () => {
    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) return;

    state.voices = voices;
    populateVoices();
  };

  loadVoicesWhenReady();

  if ("onvoiceschanged" in window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = loadVoicesWhenReady;
  }
}

function populateVoices() {
  elements.voiceSelect.innerHTML = '<option value="">Default</option>';

  state.voices.forEach((voice, index) => {
    const option = document.createElement("option");
    option.value = voice.voiceURI;
    option.text = `${voice.name} (${voice.lang})`;
    elements.voiceSelect.appendChild(option);
  });

  if (state.voiceURI) {
    elements.voiceSelect.value = state.voiceURI;
  }
}

function setupEventListeners() {
  elements.textInput.addEventListener("input", (e) => {
    state.text = e.target.value;
    elements.charCount.textContent = state.text.length;
    if (state.autoLang) {
      updateDetectedLanguage();
    }
  });

  elements.playBtn.addEventListener("click", play);
  elements.pauseBtn.addEventListener("click", pause);
  elements.stopBtn.addEventListener("click", stop);

  elements.voiceSelect.addEventListener("change", (e) => {
    state.voiceURI = e.target.value;
    saveSettings();
  });

  elements.rateSlider.addEventListener("input", (e) => {
    state.rate = parseFloat(e.target.value);
    elements.rateValue.textContent = state.rate.toFixed(1) + "x";
    saveSettings();
  });

  elements.pitchSlider.addEventListener("input", (e) => {
    state.pitch = parseFloat(e.target.value);
    elements.pitchValue.textContent = state.pitch.toFixed(1);
    saveSettings();
  });

  elements.volumeSlider.addEventListener("input", (e) => {
    state.volume = parseFloat(e.target.value);
    elements.volumeValue.textContent = Math.round(state.volume * 100) + "%";
    saveSettings();
  });

  elements.highlightToggle.addEventListener("change", (e) => {
    state.highlight = e.target.checked;
    saveSettings();
  });

  elements.dyslexiaToggle.addEventListener("change", (e) => {
    state.dyslexia = e.target.checked;
    document.body.classList.toggle("dyslexia-mode", state.dyslexia);
    saveSettings();
  });

  elements.autoLangToggle.addEventListener("change", (e) => {
    state.autoLang = e.target.checked;
    if (state.autoLang) {
      updateDetectedLanguage();
    }
    saveSettings();
  });

  elements.savePresetBtn.addEventListener("click", savePreset);

  // Set initial values
  elements.textInput.value = state.text;
  elements.charCount.textContent = state.text.length;
  elements.rateSlider.value = state.rate;
  elements.rateValue.textContent = state.rate.toFixed(1) + "x";
  elements.pitchSlider.value = state.pitch;
  elements.pitchValue.textContent = state.pitch.toFixed(1);
  elements.volumeSlider.value = state.volume;
  elements.volumeValue.textContent = Math.round(state.volume * 100) + "%";
  elements.highlightToggle.checked = state.highlight;
  elements.dyslexiaToggle.checked = state.dyslexia;
  elements.autoLangToggle.checked = state.autoLang;

  if (state.dyslexia) {
    document.body.classList.add("dyslexia-mode");
  }
}

function updateDetectedLanguage() {
  const detected = detectLang(state.text);
  if (detected && detected !== state.detectedLang) {
    state.detectedLang = detected;
    elements.detectedLang.textContent = getLangName(detected);
    if (!elements.detectedLangContainer.classList.contains("hidden")) {
      elements.detectedLangContainer.classList.add("hidden");
    }
    // Show after a delay
    setTimeout(() => {
      elements.detectedLangContainer.classList.remove("hidden");
    }, 100);
  }
}

function updateUI() {
  renderPresets();
  updateDetectedLanguage();
}

function play() {
  if (!state.text.trim()) {
    elements.statusText.textContent = "Please enter some text";
    return;
  }

  if (state.isSpeaking && !state.isPaused) {
    return;
  }

  if (state.isPaused) {
    window.speechSynthesis.resume();
    state.isPaused = false;
    elements.statusText.textContent = "Speaking...";
    return;
  }

  window.speechSynthesis.cancel();

  utterRef = new SpeechSynthesisUtterance(state.text);

  // Set voice
  if (state.voiceURI) {
    const voice = state.voices.find((v) => v.voiceURI === state.voiceURI);
    if (voice) utterRef.voice = voice;
  }

  utterRef.rate = state.rate;
  utterRef.pitch = state.pitch;
  utterRef.volume = state.volume;

  utterRef.onstart = () => {
    state.isSpeaking = true;
    elements.playBtn.disabled = true;
    elements.pauseBtn.disabled = false;
    elements.stopBtn.disabled = false;
    elements.statusText.textContent = "Speaking...";
  };

  utterRef.onend = () => {
    state.isSpeaking = false;
    state.isPaused = false;
    elements.playBtn.disabled = false;
    elements.pauseBtn.disabled = true;
    elements.stopBtn.disabled = true;
    elements.statusText.textContent = "Finished";
  };

  utterRef.onerror = (event) => {
    console.error("Speech synthesis error:", event);
    elements.statusText.textContent = `Error: ${event.error}`;
  };

  utterRef.onpause = () => {
    state.isPaused = true;
    elements.statusText.textContent = "Paused";
  };

  window.speechSynthesis.speak(utterRef);
}

function pause() {
  if (state.isSpeaking) {
    window.speechSynthesis.pause();
  }
}

function stop() {
  window.speechSynthesis.cancel();
  state.isSpeaking = false;
  state.isPaused = false;
  elements.playBtn.disabled = false;
  elements.pauseBtn.disabled = true;
  elements.stopBtn.disabled = true;
  elements.statusText.textContent = "Stopped";
}

function savePreset() {
  const name = elements.presetName.value.trim();
  if (!name) {
    alert("Please enter a preset name");
    return;
  }

  const preset = {
    id: Date.now().toString(),
    name,
    rate: state.rate,
    pitch: state.pitch,
    volume: state.volume,
    voiceURI: state.voiceURI,
    dyslexia: state.dyslexia,
    highlight: state.highlight,
    autoLang: state.autoLang,
  };

  state.presets.push(preset);
  savePresetsToStorage();
  elements.presetName.value = "";
  renderPresets();
}

function savePresetsToStorage() {
  try {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(state.presets));
  } catch (e) {
    console.error("Error saving presets:", e);
  }
}

function loadPreset(id) {
  const preset = state.presets.find((p) => p.id === id);
  if (!preset) return;

  state.rate = preset.rate;
  state.pitch = preset.pitch;
  state.volume = preset.volume;
  state.voiceURI = preset.voiceURI;
  state.dyslexia = preset.dyslexia;
  state.highlight = preset.highlight;
  state.autoLang = preset.autoLang;

  // Update UI
  elements.rateSlider.value = state.rate;
  elements.rateValue.textContent = state.rate.toFixed(1) + "x";
  elements.pitchSlider.value = state.pitch;
  elements.pitchValue.textContent = state.pitch.toFixed(1);
  elements.volumeSlider.value = state.volume;
  elements.volumeValue.textContent = Math.round(state.volume * 100) + "%";
  elements.voiceSelect.value = state.voiceURI;
  elements.dyslexiaToggle.checked = state.dyslexia;
  elements.highlightToggle.checked = state.highlight;
  elements.autoLangToggle.checked = state.autoLang;

  document.body.classList.toggle("dyslexia-mode", state.dyslexia);

  saveSettings();
}

function deletePreset(id) {
  state.presets = state.presets.filter((p) => p.id !== id);
  savePresetsToStorage();
  renderPresets();
}

function renderPresets() {
  if (state.presets.length === 0) {
    elements.presetsList.innerHTML = '<p class="text-sm text-muted-foreground">No presets yet. Save your first preset to get started.</p>';
    return;
  }

  elements.presetsList.innerHTML = state.presets
    .map(
      (preset) => `
    <div class="preset-item">
      <div class="preset-item-name">
        <div class="font-semibold text-sm">${escapeHtml(preset.name)}</div>
        <div class="text-xs text-muted-foreground">
          Speed: ${preset.rate.toFixed(1)}x | Pitch: ${preset.pitch.toFixed(1)} | Vol: ${Math.round(preset.volume * 100)}%
        </div>
      </div>
      <div class="preset-item-buttons">
        <button class="btn btn-sm btn-secondary" onclick="loadPreset('${preset.id}')">Load</button>
        <button class="btn btn-sm btn-destructive" onclick="deletePreset('${preset.id}')">Delete</button>
      </div>
    </div>
  `
    )
    .join("");
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// Initialize when DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
