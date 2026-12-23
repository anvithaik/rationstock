"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { useT } from "@/components/i18n/language-provider";
import type { TKey } from "@/lib/i18n/translate";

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

/** Browser error code → i18n key (translated when shown). */
const ERRORS: Record<string, TKey> = {
  "not-allowed": "owner.voice.micDenied",
  "service-not-allowed": "owner.voice.speechBlocked",
  "no-speech": "owner.voice.noSpeech",
  "audio-capture": "owner.voice.noMic",
  network: "owner.voice.needsNet",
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
  const t = useT();
  const [errorKey, setError] = useState<TKey | null>(null);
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
        setError(ERRORS[event.error] ?? "owner.voice.stopped");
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

  const error = errorKey ? t(errorKey) : null;
  return { supported, listening, interim, error, start, stop };
}
