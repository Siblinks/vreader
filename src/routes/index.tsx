import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, Square, Volume2, Download } from "lucide-react";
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

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "VoiceReader — Free Text to Speech for Accessibility" },
      {
        name: "description",
        content:
          "Free, browser-based text-to-speech for readers with dyslexia or visual impairments. Adjust voice, speed, and pitch — no signup, no data stored.",
      },
    ],
  }),
});

const SAMPLE =
  "Welcome to VoiceReader. Paste or type any text here, choose a voice, then press Play. Adjust the speed and pitch sliders to find what feels most comfortable to listen to.";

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
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);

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

  const grouped = useMemo(() => {
    const map = new Map<string, SpeechSynthesisVoice[]>();
    for (const v of voices) {
      const lang = v.lang || "other";
      if (!map.has(lang)) map.set(lang, []);
      map.get(lang)!.push(v);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [voices]);

  const speak = () => {
    if (!supported || !text.trim()) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voice = voices.find((v) => v.voiceURI === voiceURI);
    if (voice) u.voice = voice;
    u.rate = rate;
    u.pitch = pitch;
    u.volume = volume;
    u.onstart = () => {
      setIsSpeaking(true);
      setIsPaused(false);
    };
    u.onend = () => {
      setIsSpeaking(false);
      setIsPaused(false);
    };
    u.onerror = () => {
      setIsSpeaking(false);
      setIsPaused(false);
    };
    utterRef.current = u;
    window.speechSynthesis.speak(u);
  };

  const togglePause = () => {
    if (!isSpeaking) return;
    if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    } else {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  };

  const stop = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setIsPaused(false);
  };

  const charCount = text.length;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Volume2 className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold tracking-tight">VoiceReader</span>
          </div>
          <span className="text-xs text-muted-foreground">
            Runs in your browser · No data stored
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-10 text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Listen to any text, instantly
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-base text-muted-foreground">
            An accessible text-to-speech reader for people with dyslexia, visual
            impairments, or anyone who learns better by ear.
          </p>
        </div>

        {!supported && (
          <Card className="mb-6 border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
            Your browser does not support the Web Speech API. Try the latest Chrome,
            Edge, or Safari.
          </Card>
        )}

        <Card className="p-6">
          <Label htmlFor="tts-text" className="text-sm font-medium">
            Your text
          </Label>
          <Textarea
            id="tts-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste or type the text you want to hear..."
            className="mt-2 min-h-48 resize-y text-base leading-relaxed"
          />
          <div className="mt-1 text-right text-xs text-muted-foreground">
            {charCount.toLocaleString()} characters
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <Label className="text-sm font-medium">Voice</Label>
              <Select value={voiceURI} onValueChange={setVoiceURI}>
                <SelectTrigger className="mt-2">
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
            </div>

            <SliderRow
              label="Speed"
              value={rate}
              min={0.5}
              max={2}
              step={0.1}
              onChange={setRate}
              format={(v) => `${v.toFixed(1)}×`}
            />
            <SliderRow
              label="Pitch"
              value={pitch}
              min={0}
              max={2}
              step={0.1}
              onChange={setPitch}
              format={(v) => v.toFixed(1)}
            />
            <SliderRow
              label="Volume"
              value={volume}
              min={0}
              max={1}
              step={0.05}
              onChange={setVolume}
              format={(v) => `${Math.round(v * 100)}%`}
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
                      ? "bg-yellow-500"
                      : "animate-pulse bg-green-500"
                    : "bg-muted-foreground/40"
                }`}
              />
              {isSpeaking ? (isPaused ? "Paused" : "Speaking") : "Idle"}
            </div>
          </div>
        </Card>

        <section className="mt-10 grid gap-4 sm:grid-cols-3">
          <FeatureCard
            title="Built for accessibility"
            body="Designed for readers with dyslexia, low vision, and anyone with reading fatigue."
          />
          <FeatureCard
            title="Private by default"
            body="Speech is synthesized locally in your browser. Your text never leaves your device."
          />
          <FeatureCard
            title="Free, no signup"
            body="Open the page, paste your text, and listen. No accounts, no limits, no ads."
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
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">{label}</Label>
        <span className="text-xs tabular-nums text-muted-foreground">
          {format(value)}
        </span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v)}
        className="mt-3"
      />
    </div>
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
