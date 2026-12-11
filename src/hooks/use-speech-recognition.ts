"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

/**
 * Speech -> text in the BROWSER (Web Speech API, spec 8.1). Free, no server.
 * Chrome/Edge on Android and desktop have it (webkitSpeechRecognition);
 * Firefox doesn't — then the page shows only the text box.
 * (TypeScript has no built-in types for it, so the few parts we use are
 * described here.)
 */
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
};
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionConstructor = new () => Recognition;

function recognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const noSubscribe = () => () => {};

const ERRORS: Record<string, string> = {
  "not-allowed":
    "Microphone permission was denied. Allow it in the browser, or type instead.",
  "service-not-allowed":
    "Speech recognition is blocked in this browser. Please type instead.",
  "no-speech": "Didn't hear anything. Tap the mic and speak again.",
  "audio-capture": "No microphone found. Please type instead.",
  network: "Speech recognition needs the internet. Please type instead.",
};

export function useSpeechRecognition({
  lang,
  onText,
  continuous = true,
}: {
  lang: string;
  /** Called with each finished sentence. */
  onText: (text: string) => void;
  /** false = stop after ONE sentence (e.g. the "yes / no" answer). */
  continuous?: boolean;
}) {
  // false on the server and in browsers without the API.
  const supported = useSyncExternalStore(
    noSubscribe,
    () => recognitionConstructor() !== null,
    () => false,
  );
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const onTextRef = useRef(onText);

  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  // Stop the microphone when leaving the page.
  useEffect(() => () => recognition.current?.abort(), []);

  const start = useCallback(() => {
    const Ctor = recognitionConstructor();
    if (!Ctor) return;
    recognition.current?.abort();
    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = continuous;
    rec.interimResults = true;
    rec.onresult = (event) => {
      let pending = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (!result) continue;
        if (result.isFinal) onTextRef.current(result[0].transcript.trim());
        else pending += result[0].transcript;
      }
      setInterim(pending);
    };
    rec.onerror = (event) => {
      if (event.error !== "aborted") {
        setError(
          ERRORS[event.error] ??
            "Speech recognition stopped. Please try again.",
        );
      }
    };
    rec.onend = () => {
      setListening(false);
      setInterim("");
    };
    recognition.current = rec;
    setError(null);
    setListening(true);
    rec.start();
  }, [lang, continuous]);

  const stop = useCallback(() => recognition.current?.stop(), []);

  return { supported, listening, interim, error, start, stop };
}
