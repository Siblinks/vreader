import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, Square, Volume2, Save, Trash2, Eye, Wand2, Upload, History, Contrast } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "VoiceReader — Free Text to Speech for Accessibility" },
      {
        name: "description",
        content:
          "Free, browser-based text-to-speech for readers with dyslexia or visual impairments. Highlighting, dyslexia mode, presets, and auto language detection.",
      },
    ],
  }),
});

const SAMPLE =
  "Welcome to VoiceReader. Paste or type any text here, choose a voice, then press Play. Adjust the speed and pitch sliders to find what feels most comfortable to listen to.";

const PRESETS_KEY = "voicereader.presets.v1";
const SETTINGS_KEY = "voicereader.settings.v1";
const HISTORY_KEY = "voicereader.history.v1";

type HistoryItem = {
  id: string;
  preview: string;
  text: string;
  at: number;
  chars: number;
  lang: string | null;
};

type Preset = {
  id: string;
  name: string;
  rate: number;
  pitch: number;
  volume: number;
  voiceURI: string;
  dyslexia: boolean;
  highlight: boolean;
  autoLang: boolean;
};

// Tiny heuristic language detector for the most common scripts/words.
// Returns a BCP-47 language tag prefix (e.g. "en", "es", "fr").
function detectLang(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  // Script-based detection first
  if (/[\u3040-\u30ff]/.test(t)) return "ja";
  if (/[\uac00-\ud7af]/.test(t)) return "ko";
  if (/[\u4e00-\u9fff]/.test(t)) return "zh";
  if (/[\u0600-\u06ff]/.test(t)) return "ar";
  if (/[\u0400-\u04ff]/.test(t)) return "ru";
  if (/[\u0590-\u05ff]/.test(t)) return "he";
  if (/[\u0900-\u097f]/.test(t)) return "hi";
  if (/[\u0e00-\u0e7f]/.test(t)) return "th";

  const sample = " " + t.toLowerCase().slice(0, 600) + " ";
  const score: Record<string, number> = {};
  const bump = (lang: string, words: string[]) => {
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

  let best: string | null = null;
  let bestScore = 1;
  for (const [k, v] of Object.entries(score)) {
    if (v > bestScore) {
      bestScore = v;
      best = k;
    }
  }
  return best;
}

function Index() {
  const [text, setText] = useState(SAMPLE);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState<string>("");
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [volume, setVolume] = useState(1);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [supported, setSupported] = useState(true);
  const [highlight, setHighlight] = useState(true);
  const [dyslexia, setDyslexia] = useState(false);
  const [autoLang, setAutoLang] = useState(true);
  const [detectedLang, setDetectedLang] = useState<string | null>(null);
  const [highlightRange, setHighlightRange] = useState<{ start: number; end: number } | null>(null);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [presetName, setPresetName] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [fontSize, setFontSize] = useState(16);
  const [contrast, setContrast] = useState<"normal" | "high" | "inverted">("normal");
  const [extracting, setExtracting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);
  // Track the last spoken character offset so we can restart from there
  // when the user adjusts voice / rate / pitch / volume while speaking.
  const spokenOffsetRef = useRef(0);
  const baseOffsetRef = useRef(0);
  const fullTextRef = useRef("");
  const isRestartingRef = useRef(false);
  const startTimeRef = useRef(0);
  const pausedAtTimeRef = useRef(0);
  const pausedAtOffsetRef = useRef(0);

  // Load persisted presets + settings + history
  useEffect(() => {
    try {
      const p = localStorage.getItem(PRESETS_KEY);
      if (p) setPresets(JSON.parse(p));
      const h = localStorage.getItem(HISTORY_KEY);
      if (h) setHistory(JSON.parse(h));
      const s = localStorage.getItem(SETTINGS_KEY);
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.rate === "number") setRate(parsed.rate);
        if (typeof parsed.pitch === "number") setPitch(parsed.pitch);
        if (typeof parsed.volume === "number") setVolume(parsed.volume);
        if (typeof parsed.voiceURI === "string") setVoiceURI(parsed.voiceURI);
        if (typeof parsed.dyslexia === "boolean") setDyslexia(parsed.dyslexia);
        if (typeof parsed.highlight === "boolean") setHighlight(parsed.highlight);
        if (typeof parsed.autoLang === "boolean") setAutoLang(parsed.autoLang);
        if (typeof parsed.fontSize === "number") setFontSize(parsed.fontSize);
        if (parsed.contrast === "normal" || parsed.contrast === "high" || parsed.contrast === "inverted") {
          setContrast(parsed.contrast);
        }
      }
    } catch {}
  }, []);

  // Persist settings
  useEffect(() => {
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({ rate, pitch, volume, voiceURI, dyslexia, highlight, autoLang, fontSize, contrast }),
      );
    } catch {}
  }, [rate, pitch, volume, voiceURI, dyslexia, highlight, autoLang, fontSize, contrast]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("speechSynthesis" in window)) {
      setSupported(false);
      return;
    }
    const load = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      setVoiceURI((prev) => {
        if (prev && list.some((v) => v.voiceURI === prev)) return prev;
        const en = list.find((v) => v.lang.toLowerCase().startsWith("en"));
        return (en ?? list[0])?.voiceURI ?? "";
      });
    };
    load();
    window.speechSynthesis.onvoiceschanged = load;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      window.speechSynthesis.cancel();
    };
  }, []);

  // Detect language as user types
  useEffect(() => {
    setDetectedLang(detectLang(text));
  }, [text]);

  const grouped = useMemo(() => {
    const map = new Map<string, SpeechSynthesisVoice[]>();
    for (const v of voices) {
      const lang = v.lang || "other";
      if (!map.has(lang)) map.set(lang, []);
      map.get(lang)!.push(v);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [voices]);

  const pickVoiceForLang = (lang: string): SpeechSynthesisVoice | undefined => {
    const lc = lang.toLowerCase();
    return (
      voices.find((v) => v.lang.toLowerCase().startsWith(lc) && v.default) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(lc + "-")) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(lc))
    );
  };

  const speakFrom = (startOffset: number, opts?: { skipHistory?: boolean }) => {
    if (!supported || !text.trim()) return;
    const slice = text.slice(Math.max(0, Math.min(startOffset, text.length)));
    if (!slice.trim()) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(slice);

    let chosen = voices.find((v) => v.voiceURI === voiceURI);
    if (autoLang && detectedLang) {
      const match = pickVoiceForLang(detectedLang);
      if (match) chosen = match;
    }
    if (chosen) u.voice = chosen;

    u.rate = rate;
    u.pitch = pitch;
    u.volume = volume;
    baseOffsetRef.current = startOffset;
    fullTextRef.current = text;
    spokenOffsetRef.current = startOffset;
    startTimeRef.current = Date.now();
    pausedAtTimeRef.current = 0;
    pausedAtOffsetRef.current = 0;
    u.onstart = () => {
      setIsSpeaking(true);
      setIsPaused(false);
      startTimeRef.current = Date.now();
    };
    u.onend = () => {
      if (isRestartingRef.current) return;
      setIsSpeaking(false);
      setIsPaused(false);
      setHighlightRange(null);
    };
    u.onerror = () => {
      if (isRestartingRef.current) return;
      setIsSpeaking(false);
      setIsPaused(false);
      setHighlightRange(null);
    };
    u.onboundary = (e: SpeechSynthesisEvent) => {
      const localStart = e.charIndex ?? 0;
      const absStart = baseOffsetRef.current + localStart;
      let localEnd = localStart + ((e as unknown as { charLength?: number }).charLength ?? 0);
      if (localEnd <= localStart) {
        const rest = slice.slice(localStart);
        const m = rest.match(/\S+/);
        localEnd = localStart + (m ? m[0].length : 0);
      }
      spokenOffsetRef.current = absStart;
      if (!highlight) return;
      if (e.name && e.name !== "word") return;
      setHighlightRange({ start: absStart, end: baseOffsetRef.current + localEnd });
    };
    utterRef.current = u;
    window.speechSynthesis.speak(u);
    if (!opts?.skipHistory) addHistory(text);
  };

  const speak = () => speakFrom(0);

  // Calculate current playback position based on elapsed time
  const getCurrentPlaybackOffset = (): number => {
    if (isPaused && pausedAtOffsetRef.current > 0) {
      return pausedAtOffsetRef.current;
    }
    
    // Estimate position based on elapsed time and current rate
    const elapsedMs = Date.now() - startTimeRef.current;
    // Estimate ~30 chars/second base rate; multiply by current rate
    const estimatedCharProgress = (elapsedMs / 1000) * 30 * rate;
    const estimatedOffset = baseOffsetRef.current + estimatedCharProgress;
    
    // Use the most recent boundary event position if it's ahead
    const boundaryOffset = spokenOffsetRef.current;
    return Math.max(estimatedOffset, boundaryOffset);
  };

  // Live-apply control changes (voice / rate / pitch / volume) while speaking.
  useEffect(() => {
    if (!isSpeaking) return;
    isRestartingRef.current = true;
    const resumeFrom = getCurrentPlaybackOffset();
    speakFrom(resumeFrom, { skipHistory: true });
    const t = window.setTimeout(() => {
      isRestartingRef.current = false;
    }, 50);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rate, pitch, volume, voiceURI]);

  // Focus-triggered live restart: resume from the current position using the
  // latest control values. Used by onFocus on Voice/Speed/Pitch/Volume.
  const restartFromCurrent = () => {
    if (!isSpeaking) return;
    isRestartingRef.current = true;
    const resumeFrom = getCurrentPlaybackOffset();
    speakFrom(resumeFrom, { skipHistory: true });
    window.setTimeout(() => {
      isRestartingRef.current = false;
    }, 50);
  };


  const addHistory = (t: string) => {
    const trimmed = t.trim();
    if (!trimmed) return;
    setHistory((prev) => {
      const filtered = prev.filter((h) => h.text !== trimmed);
      const item: HistoryItem = {
        id: crypto.randomUUID(),
        preview: trimmed.slice(0, 80),
        text: trimmed,
        at: Date.now(),
        chars: trimmed.length,
        lang: detectLang(trimmed),
      };
      const next = [item, ...filtered].slice(0, 20);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const loadHistory = (id: string) => {
    const h = history.find((x) => x.id === id);
    if (h) setText(h.text);
  };
  const deleteHistory = (id: string) => {
    setHistory((prev) => {
      const next = prev.filter((h) => h.id !== id);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const clearHistory = () => {
    setHistory([]);
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch {}
  };

  const handleFileUpload = async (file: File) => {
    if (!file) return;
    const max = 20 * 1024 * 1024; // 20MB
    if (file.size > max) {
      alert("File too large. Please use a file under 20 MB.");
      return;
    }
    try {
      setExtracting(true);
      const { extractTextFromFile } = await import("@/lib/extract-text");
      const { text: extracted, note } = await extractTextFromFile(file);
      if (!extracted.trim()) {
        alert(
          "Couldn't find any readable text in that file." +
            (note ? `\n\n${note}` : ""),
        );
        return;
      }
      setText(extracted);
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Failed to read that file. Please try a different format.",
      );
    } finally {
      setExtracting(false);
    }
  };

  const cycleContrast = () => {
    setContrast((c) => (c === "normal" ? "high" : c === "high" ? "inverted" : "normal"));
  };

  const togglePause = () => {
    if (!isSpeaking) return;
    if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
      startTimeRef.current = Date.now() - (pausedAtTimeRef.current - startTimeRef.current);
    } else {
      window.speechSynthesis.pause();
      setIsPaused(true);
      pausedAtTimeRef.current = Date.now();
      pausedAtOffsetRef.current = getCurrentPlaybackOffset();
    }
  };

  const stop = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setIsPaused(false);
    setHighlightRange(null);
    startTimeRef.current = 0;
    pausedAtTimeRef.current = 0;
    pausedAtOffsetRef.current = 0;
  };

  // Presets
  const savePreset = () => {
    const name = presetName.trim() || `Preset ${presets.length + 1}`;
    const p: Preset = {
      id: crypto.randomUUID(),
      name,
      rate,
      pitch,
      volume,
      voiceURI,
      dyslexia,
      highlight,
      autoLang,
    };
    const next = [...presets, p];
    setPresets(next);
    setPresetName("");
    try {
      localStorage.setItem(PRESETS_KEY, JSON.stringify(next));
    } catch {}
  };
  const applyPreset = (id: string) => {
    const p = presets.find((x) => x.id === id);
    if (!p) return;
    setRate(p.rate);
    setPitch(p.pitch);
    setVolume(p.volume);
    setVoiceURI(p.voiceURI);
    setDyslexia(p.dyslexia);
    setHighlight(p.highlight);
    setAutoLang(p.autoLang);
  };
  const deletePreset = (id: string) => {
    const next = presets.filter((p) => p.id !== id);
    setPresets(next);
    try {
      localStorage.setItem(PRESETS_KEY, JSON.stringify(next));
    } catch {}
  };

  const applyDyslexiaPreset = () => {
    setDyslexia(true);
    setRate(0.85);
    setPitch(1);
    setHighlight(true);
  };

  const charCount = text.length;

  const dyslexiaTextClasses = dyslexia
    ? "leading-loose tracking-wide [word-spacing:0.15em]"
    : "leading-relaxed";

  const contrastWrapperClass =
    contrast === "high"
      ? "bg-high-contrast-bg text-high-contrast-text"
      : contrast === "inverted"
        ? "bg-inverted-bg text-inverted-text"
        : "bg-background";

  const contrastLabel =
    contrast === "high" ? "High contrast" : contrast === "inverted" ? "Inverted" : "Normal contrast";

  return (
    <div className={`min-h-screen ${contrastWrapperClass} ${dyslexia ? "[color-scheme:light]" : ""}`}>
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Volume2 className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold tracking-tight">VoiceReader</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={cycleContrast}
            className="gap-2"
            aria-label="Change contrast"
            title={`Contrast: ${contrastLabel}`}
          >
            <Contrast className="h-4 w-4" />
            <span className="hidden sm:inline">{contrastLabel}</span>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-10 text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Listen to any text, instantly
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-base text-muted-foreground">
            An accessible text-to-speech reader with word highlighting, dyslexia mode,
            saved presets, and automatic language matching.
          </p>
        </div>

        {!supported && (
          <Card className="mb-6 border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
            Your browser does not support the Web Speech API. Try the latest Chrome,
            Edge, or Safari.
          </Card>
        )}

        <Card className={`p-6 ${dyslexia ? "bg-dyslexia-bg" : ""}`}>
          <div className="flex items-center justify-between">
            <Label htmlFor="tts-text" className="text-sm font-medium">
              Your text
            </Label>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {autoLang && detectedLang && (
                <span className="rounded-full bg-secondary px-2 py-0.5 font-medium text-secondary-foreground">
                  Detected: {detectedLang}
                </span>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.csv,.json,.html,.htm,.xml,.log,.srt,.vtt,.rtf,.pdf,.docx,.pptx,.png,.jpg,.jpeg,.webp,.gif,.bmp,.tif,.tiff,text/*,application/pdf,application/vnd.openxmlformats-o[...]"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={extracting}
                className="gap-2"
                title="Upload .txt, .pdf, .docx, .pptx, or an image (OCR)"
              >
                <Upload className="h-4 w-4" />
                {extracting ? "Reading…" : "Upload file"}
              </Button>
            </div>
          </div>

          {/* Live highlighted preview while speaking */}
          {isSpeaking && highlight && highlightRange ? (
            <div
              aria-hidden
              style={{ fontSize: `${fontSize}px` }}
              className={`mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-md border border-input bg-muted/30 px-3 py-2 font-sans ${dyslexiaTextClasses}`}
            >
              {text.slice(0, highlightRange.start)}
              <mark className="rounded bg-primary px-0.5 text-primary-foreground">
                {text.slice(highlightRange.start, highlightRange.end)}
              </mark>
              {text.slice(highlightRange.end)}
            </div>
          ) : (
            <Textarea
              id="tts-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste, type, or upload the text you want to hear..."
              style={{ fontSize: `${fontSize}px` }}
              className={`mt-2 min-h-48 resize-y ${dyslexiaTextClasses} ${
                dyslexia ? "bg-dyslexia-bg" : ""
              }`}
            />
          )}
          <div className="mt-1 text-right text-xs text-muted-foreground">
            {charCount.toLocaleString()} characters
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <Label className="text-sm font-medium">Voice</Label>
              <Select value={voiceURI} onValueChange={setVoiceURI} disabled={autoLang}>
                <SelectTrigger className="mt-2" onFocus={restartFromCurrent}>
                  <SelectValue placeholder="Select a voice" />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {grouped.map(([lang, vs]) => (
                    <div key={lang}>
                      <div className="px-2 py-1 text-xs font-semibold uppercase text-muted-foreground">
                        {lang}
                      </div>
                      {vs.map((v) => (
                        <SelectItem key={v.voiceURI} value={v.voiceURI}>
                          {v.name}
                        </SelectItem>
                      ))}
                    </div>
                  ))}
                </SelectContent>
              </Select>
              {autoLang && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Auto language matching is on — voice picked from detected language.
                </p>
              )}
            </div>

            <SliderRow
              label="Speed"
              value={rate}
              min={0.5}
              max={2}
              step={0.1}
              onChange={setRate}
              onFocus={restartFromCurrent}
              format={(v) => `${v.toFixed(1)}×`}
            />
            <SliderRow
              label="Pitch"
              value={pitch}
              min={0}
              max={2}
              step={0.1}
              onChange={setPitch}
              onFocus={restartFromCurrent}
              format={(v) => v.toFixed(1)}
            />
            <SliderRow
              label="Volume"
              value={volume}
              min={0}
              max={1}
              step={0.05}
              onChange={setVolume}
              onFocus={restartFromCurrent}
              format={(v) => `${Math.round(v * 100)}%`}
            />
            <SliderRow
              label="Font size"
              value={fontSize}
              min={12}
              max={36}
              step={1}
              onChange={setFontSize}
              format={(v) => `${v}px`}
            />
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <ToggleRow
              icon={<Eye className="h-4 w-4" />}
              label="Word highlighting"
              checked={highlight}
              onChange={setHighlight}
            />
            <ToggleRow
              icon={<Wand2 className="h-4 w-4" />}
              label="Dyslexia mode"
              checked={dyslexia}
              onChange={setDyslexia}
            />
            <ToggleRow
              icon={<Volume2 className="h-4 w-4" />}
              label="Auto language match"
              checked={autoLang}
              onChange={setAutoLang}
            />
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              onClick={speak}
              disabled={!supported || !text.trim()}
              className="gap-2"
            >
              <Play className="h-4 w-4" />
              {isSpeaking && !isPaused ? "Restart" : "Play"}
            </Button>
            <Button
              size="lg"
              variant="secondary"
              onClick={togglePause}
              disabled={!isSpeaking}
              className="gap-2"
            >
              <Pause className="h-4 w-4" />
              {isPaused ? "Resume" : "Pause"}
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={stop}
              disabled={!isSpeaking}
              className="gap-2"
            >
              <Square className="h-4 w-4" />
              Stop
            </Button>
            <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  isSpeaking
                    ? isPaused
                      ? "bg-warning"
                      : "animate-pulse bg-success"
                    : "bg-muted-foreground/40"
                }`}
              />
              {isSpeaking ? (isPaused ? "Paused" : "Speaking") : "Idle"}
            </div>
          </div>
        </Card>

        {/* Presets */}
        <Card className="mt-6 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Reading presets</h2>
              <p className="text-xs text-muted-foreground">
                Save your current voice, speed, pitch, and accessibility settings.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={applyDyslexiaPreset} className="gap-2">
              <Wand2 className="h-4 w-4" />
              Tune for dyslexia
            </Button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Input
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Preset name (e.g. Calm narration)"
              className="max-w-xs"
            />
            <Button onClick={savePreset} className="gap-2">
              <Save className="h-4 w-4" />
              Save current
            </Button>
          </div>

          {presets.length > 0 ? (
            <ul className="mt-4 divide-y divide-border rounded-md border border-input">
              {presets.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{p.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {p.rate.toFixed(1)}× speed · pitch {p.pitch.toFixed(1)} · vol{" "}
                      {Math.round(p.volume * 100)}%
                      {p.dyslexia ? " · dyslexia" : ""}
                      {p.autoLang ? " · auto-lang" : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => applyPreset(p.id)}>
                      Apply
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deletePreset(p.id)}
                      aria-label="Delete preset"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-xs text-muted-foreground">No presets saved yet.</p>
          )}
        </Card>

        {/* Reading history */}
        <Card className="mt-6 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-muted-foreground" />
              <div>
                <h2 className="text-base font-semibold">Reading history</h2>
                <p className="text-xs text-muted-foreground">
                  Your last {history.length || 0} read items (saved locally).
                </p>
              </div>
            </div>
            {history.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearHistory} className="gap-2">
                <Trash2 className="h-4 w-4" />
                Clear all
              </Button>
            )}
          </div>
          {history.length > 0 ? (
            <ul className="mt-4 divide-y divide-border rounded-md border border-input">
              {history.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm">{h.preview}</div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(h.at).toLocaleString()} · {h.chars.toLocaleString()} chars
                      {h.lang ? ` · ${h.lang}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => loadHistory(h.id)}>
                      Load
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteHistory(h.id)}
                      aria-label="Delete history item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-xs text-muted-foreground">Nothing here yet — press Play to add to your history.</p>
          )}
        </Card>

        <section className="mt-10 grid gap-4 sm:grid-cols-3">
          <FeatureCard
            title="Word-by-word highlighting"
            body="Follow along as each word is spoken — great for reading comprehension."
          />
          <FeatureCard
            title="Dyslexia-friendly mode"
            body="Warm background, larger text, loose spacing, and a calmer reading speed."
          />
          <FeatureCard
            title="Smart language matching"
            body="Detects the text's language and picks a matching voice automatically."
          />
        </section>
      </main>

      <footer className="mt-16 border-t border-border">
        <div className="mx-auto max-w-5xl px-6 py-6 text-center text-xs text-muted-foreground">
          Powered by the Web Speech API · Works in Chrome, Edge, Safari, and modern
          Android browsers
        </div>
      </footer>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
  onFocus,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  onFocus?: () => void;
  format: (v: number) => string;
}) {
  return (
    <div onPointerDown={onFocus}>
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">{label}</Label>
        <span className="text-xs tabular-nums text-muted-foreground">{format(value)}</span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v)}
        onFocus={onFocus}
        className="mt-3"
      />
    </div>
  );
}

function ToggleRow({
  icon,
  label,
  checked,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-input bg-background px-3 py-2">
      <span className="flex items-center gap-2 text-sm font-medium">
        {icon}
        {label}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function FeatureCard({ title, body }: { title: string; body: string }) {
  return (
    <Card className="p-5">
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
    </Card>
  );
}
