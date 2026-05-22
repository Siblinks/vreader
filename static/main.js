// Minimal standalone implementation ported from the React app
const SAMPLE = "Welcome to VoiceReader. Paste or type any text here, choose a voice, then press Play. Adjust the speed and pitch sliders to find what feels most comfortable to listen to.";
const PRESETS_KEY = 'voicereader.presets.v1';
const SETTINGS_KEY = 'voicereader.settings.v1';

// Elements
const textEl = document.getElementById('tts-text');
const playBtn = document.getElementById('play');
const pauseBtn = document.getElementById('pause');
const stopBtn = document.getElementById('stop');
const statusEl = document.getElementById('status');
const previewEl = document.getElementById('live-preview');
const previewBadge = document.getElementById('detected');
const charCount = document.getElementById('char-count');
const voiceSelect = document.getElementById('voice-select');
const rateEl = document.getElementById('rate');
const pitchEl = document.getElementById('pitch');
const volumeEl = document.getElementById('volume');
const rateVal = document.getElementById('rate-val');
const pitchVal = document.getElementById('pitch-val');
const volVal = document.getElementById('vol-val');
const highlightToggle = document.getElementById('highlight');
const dyslexiaToggle = document.getElementById('dyslexia');
const autoLangToggle = document.getElementById('autoLang');
const presetsList = document.getElementById('presets-list');
const noPresets = document.getElementById('no-presets');
const presetNameEl = document.getElementById('preset-name');
const savePresetBtn = document.getElementById('save-preset');
const dyslexiaPresetBtn = document.getElementById('dyslexia-preset');
const unsupportedEl = document.getElementById('unsupported');
const autoLangNote = document.getElementById('auto-lang-note');

let voices = [];
let utter = null;
let isSpeaking = false;
let isPaused = false;
let highlightRange = null;
let presets = [];

function detectLang(text) {
  const t = (text || '').trim();
  if (!t) return null;
  if (/[\u3040-\u30ff]/.test(t)) return 'ja';
  if (/[\uac00-\ud7af]/.test(t)) return 'ko';
  if (/[\u4e00-\u9fff]/.test(t)) return 'zh';
  if (/[\u0600-\u06ff]/.test(t)) return 'ar';
  if (/[\u0400-\u04ff]/.test(t)) return 'ru';
  if (/[\u0590-\u05ff]/.test(t)) return 'he';
  if (/[\u0900-\u097f]/.test(t)) return 'hi';
  if (/[\u0e00-\u0e7f]/.test(t)) return 'th';
  const sample = ' ' + t.toLowerCase().slice(0, 600) + ' ';
  const score = {};
  function bump(lang, words) {
    let s = 0;
    for (const w of words) {
      const re = new RegExp(`\\s${w}\\s`, 'g');
      const m = sample.match(re);
      if (m) s += m.length;
    }
    score[lang] = s;
  }
  bump('en', ['the', 'and', 'is', 'of', 'to', 'in', 'that', 'it', 'you', 'for']);
  bump('es', ['el', 'la', 'los', 'las', 'y', 'de', 'que', 'es', 'en', 'un', 'una', 'por']);
  bump('fr', ['le', 'la', 'les', 'et', 'de', 'que', 'est', 'un', 'une', 'pour', 'dans']);
  bump('de', ['der', 'die', 'das', 'und', 'ist', 'ein', 'eine', 'nicht', 'mit', 'von', 'den']);
  bump('it', ['il', 'la', 'che', 'di', 'e', 'un', 'una', 'per', 'con', 'non', 'sono']);
  bump('pt', ['o', 'a', 'os', 'as', 'que', 'de', 'e', 'um', 'uma', 'para', 'com', 'não']);
  bump('nl', ['de', 'het', 'een', 'en', 'is', 'van', 'dat', 'niet', 'met', 'voor']);
  let best = null; let bestScore = 1;
  for (const k of Object.keys(score)) {
    if (score[k] > bestScore) { bestScore = score[k]; best = k; }
  }
  return best;
}

function updateCharCount() {
  charCount.textContent = `${textEl.value.length.toLocaleString()} characters`;
}

function renderVoiceOptions() {
  voiceSelect.innerHTML = '';
  const groups = new Map();
  for (const v of voices) {
    const lang = v.lang || 'other';
    if (!groups.has(lang)) groups.set(lang, []);
    groups.get(lang).push(v);
  }
  const entries = Array.from(groups.entries()).sort((a,b)=>a[0].localeCompare(b[0]));
  for (const [lang, vs] of entries) {
    const optgroup = document.createElement('optgroup');
    optgroup.label = lang;
    for (const v of vs) {
      const o = document.createElement('option');
      o.value = v.voiceURI;
      o.textContent = v.name;
      optgroup.appendChild(o);
    }
    voiceSelect.appendChild(optgroup);
  }
}

function loadVoices() {
  voices = window.speechSynthesis.getVoices();
  renderVoiceOptions();
}

function pickVoiceForLang(lang) {
  const lc = (lang||'').toLowerCase();
  return voices.find(v=>v.lang.toLowerCase().startsWith(lc) && v.default)
    || voices.find(v=>v.lang.toLowerCase().startsWith(lc+'-'))
    || voices.find(v=>v.lang.toLowerCase().startsWith(lc));
}

function setStatus(text) { statusEl.textContent = text; }

function updatePreview() {
  const text = textEl.value || '';
  const d = detectLang(text);
  if (autoLangToggle.checked && d) {
    previewBadge.textContent = 'Detected: ' + d;
    previewBadge.classList.remove('hidden');
  } else {
    previewBadge.classList.add('hidden');
  }
}

function speak() {
  if (!('speechSynthesis' in window)) return;
  if (!textEl.value.trim()) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(textEl.value);
  const selectedURI = voiceSelect.value;
  let chosen = voices.find(v=>v.voiceURI===selectedURI);
  const detected = detectLang(textEl.value);
  if (autoLangToggle.checked && detected) {
    const match = pickVoiceForLang(detected);
    if (match) chosen = match;
  }
  if (chosen) u.voice = chosen;
  u.rate = parseFloat(rateEl.value);
  u.pitch = parseFloat(pitchEl.value);
  u.volume = parseFloat(volumeEl.value);
  u.onstart = ()=>{ isSpeaking=true; isPaused=false; setStatus('Speaking'); previewEl.classList.add('hidden'); updatePreview(); };
  u.onend = ()=>{ isSpeaking=false; isPaused=false; setStatus('Idle'); highlightRange=null; previewEl.classList.add('hidden'); };
  u.onerror = ()=>{ isSpeaking=false; isPaused=false; setStatus('Idle'); previewEl.classList.add('hidden'); };
  u.onboundary = (e)=>{
    if (!highlightToggle.checked) return;
    if (e.name && e.name !== 'word') return;
    const start = e.charIndex||0;
    let end = start + ((e.charLength)||0);
    if (end<=start) {
      const rest = textEl.value.slice(start);
      const m = rest.match(/\S+/);
      end = start + (m?m[0].length:0);
    }
    highlightRange = {start,end};
    // render live preview as marked text
    previewEl.innerHTML = '';
    const before = textEl.value.slice(0, start);
    const word = textEl.value.slice(start,end);
    const after = textEl.value.slice(end);
    const spanBefore = document.createTextNode(before);
    const mark = document.createElement('mark'); mark.textContent = word;
    const spanAfter = document.createTextNode(after);
    previewEl.appendChild(spanBefore); previewEl.appendChild(mark); previewEl.appendChild(spanAfter);
    previewEl.classList.remove('hidden');
  };
  utter = u;
  window.speechSynthesis.speak(u);
}

function togglePause() {
  if (!isSpeaking) return;
  if (isPaused) { window.speechSynthesis.resume(); isPaused=false; setStatus('Speaking'); pauseBtn.textContent='Pause'; }
  else { window.speechSynthesis.pause(); isPaused=true; setStatus('Paused'); pauseBtn.textContent='Resume'; }
}

function stop() {
  window.speechSynthesis.cancel(); isSpeaking=false; isPaused=false; setStatus('Idle'); previewEl.classList.add('hidden');
}

function savePreset() {
  const name = (presetNameEl.value||'').trim() || `Preset ${presets.length+1}`;
  const id = (crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36);
  const p = { id, name, rate:parseFloat(rateEl.value), pitch:parseFloat(pitchEl.value), volume:parseFloat(volumeEl.value), voiceURI:voiceSelect.value, dyslexia:dyslexiaToggle.checked, highlight:highlightToggle.checked, autoLang:autoLangToggle.checked };
  presets.push(p); persistPresets(); renderPresets(); presetNameEl.value='';
}

function applyPreset(id) {
  const p = presets.find(x=>x.id===id); if(!p) return; rateEl.value=p.rate; pitchEl.value=p.pitch; volumeEl.value=p.volume; voiceSelect.value=p.voiceURI; dyslexiaToggle.checked=p.dyslexia; highlightToggle.checked=p.highlight; autoLangToggle.checked=p.autoLang; updateUIValues();
}
function deletePreset(id) { presets = presets.filter(p=>p.id!==id); persistPresets(); renderPresets(); }
function persistPresets(){ try{ localStorage.setItem(PRESETS_KEY, JSON.stringify(presets)); }catch(e){} }
function loadPresets(){ try{ const p = localStorage.getItem(PRESETS_KEY); if(p) presets = JSON.parse(p); }catch(e){} renderPresets(); }
function renderPresets(){ presetsList.innerHTML=''; if(presets.length===0){ noPresets.classList.remove('hidden'); return; } noPresets.classList.add('hidden'); for(const p of presets){ const li=document.createElement('li'); const left=document.createElement('div'); left.innerHTML = `<div style="font-weight:600">${escapeHtml(p.name)}</div><div style="font-size:12px;color:#6b7280">${p.rate.toFixed(1)}× · pitch ${p.pitch.toFixed(1)} · vol ${Math.round(p.volume*100)}% ${p.dyslexia? '· dyslexia':''} ${p.autoLang? '· auto-lang':''}</div>`; const right=document.createElement('div'); const apply=document.createElement('button'); apply.textContent='Apply'; apply.className='btn'; apply.onclick=()=>applyPreset(p.id); const del=document.createElement('button'); del.textContent='Delete'; del.className='btn outline'; del.onclick=()=>deletePreset(p.id); right.appendChild(apply); right.appendChild(del); li.appendChild(left); li.appendChild(right); presetsList.appendChild(li); }
}

function applyDyslexiaPreset(){ dyslexiaToggle.checked=true; rateEl.value=0.85; pitchEl.value=1; highlightToggle.checked=true; updateUIValues(); }

function updateUIValues(){ rateVal.textContent = parseFloat(rateEl.value).toFixed(1) + '×'; pitchVal.textContent = parseFloat(pitchEl.value).toFixed(1); volVal.textContent = Math.round(parseFloat(volumeEl.value)*100)+'%'; if(dyslexiaToggle.checked){ document.body.classList.add('dyslexia'); } else document.body.classList.remove('dyslexia'); }

function persistSettings(){ try{ localStorage.setItem(SETTINGS_KEY, JSON.stringify({ rate:parseFloat(rateEl.value), pitch:parseFloat(pitchEl.value), volume:parseFloat(volumeEl.value), voiceURI:voiceSelect.value, dyslexia:dyslexiaToggle.checked, highlight:highlightToggle.checked, autoLang:autoLangToggle.checked })); }catch(e){} }

function loadSettings(){ try{ const s = localStorage.getItem(SETTINGS_KEY); if(s){ const parsed = JSON.parse(s); if(typeof parsed.rate==='number') rateEl.value=parsed.rate; if(typeof parsed.pitch==='number') pitchEl.value=parsed.pitch; if(typeof parsed.volume==='number') volumeEl.value=parsed.volume; if(typeof parsed.voiceURI==='string') voiceSelect.value=parsed.voiceURI; if(typeof parsed.dyslexia==='boolean') dyslexiaToggle.checked=parsed.dyslexia; if(typeof parsed.highlight==='boolean') highlightToggle.checked=parsed.highlight; if(typeof parsed.autoLang==='boolean') autoLangToggle.checked=parsed.autoLang; } }catch(e){} updateUIValues(); }

function escapeHtml(s){ return s.replace(/[&<>\"]/, (m)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]||m)); }

// Init
textEl.value = SAMPLE; updateCharCount(); updatePreview(); loadPresets();

if(!('speechSynthesis' in window)){ unsupportedEl.classList.remove('hidden'); playBtn.disabled=true; autoLangToggle.disabled=true; voiceSelect.disabled=true; }
else {
  loadVoices();
  if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') window.speechSynthesis.onvoiceschanged = loadVoices;
}

// events
textEl.addEventListener('input', ()=>{ updateCharCount(); updatePreview(); persistSettings(); });
rateEl.addEventListener('input', ()=>{ updateUIValues(); persistSettings(); });
pitchEl.addEventListener('input', ()=>{ updateUIValues(); persistSettings(); });
volumeEl.addEventListener('input', ()=>{ updateUIValues(); persistSettings(); });
highlightToggle.addEventListener('change', ()=>{ persistSettings(); });
dyslexiaToggle.addEventListener('change', ()=>{ updateUIValues(); persistSettings(); });
autoLangToggle.addEventListener('change', ()=>{ persistSettings(); });

playBtn.addEventListener('click', ()=>{ speak(); persistSettings(); pauseBtn.disabled=false; stopBtn.disabled=false; });
pauseBtn.addEventListener('click', ()=>{ togglePause(); persistSettings(); });
stopBtn.addEventListener('click', ()=>{ stop(); persistSettings(); pauseBtn.disabled=true; stopBtn.disabled=true; });

savePresetBtn.addEventListener('click', ()=>{ savePreset(); });
dyslexiaPresetBtn.addEventListener('click', ()=>{ applyDyslexiaPreset(); persistSettings(); });

// load voices after small delay if not present
setTimeout(()=>{ if(voiceSelect.options.length===0) loadVoices(); loadSettings(); updateUIValues(); renderPresets(); }, 200);
