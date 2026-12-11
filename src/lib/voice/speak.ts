/**
 * Text -> speech in the browser (speechSynthesis). Free, no server.
 * Browser only: call it from event handlers / effects, never during render.
 */

/**
 * Can this device speak Malayalam? Many phones have no Malayalam voice;
 * then the page speaks English instead (decision: English fallback).
 * The voice list loads late on some browsers: an empty list = "don't know
 * yet", so we try Malayalam and let the browser choose.
 */
export function canSpeakMalayalam(): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window))
    return false;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.length === 0 ||
    voices.some((voice) => voice.lang.toLowerCase().startsWith("ml"))
  );
}

/** Speak `text`; `onEnd` runs when it finishes (or at once if it can't). */
export function speak(
  text: string,
  lang: "ml-IN" | "en-IN",
  onEnd?: () => void,
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onEnd?.();
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  const voice = window.speechSynthesis
    .getVoices()
    .find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2)));
  if (voice) utterance.voice = voice;
  if (onEnd) {
    utterance.onend = () => onEnd();
    utterance.onerror = () => onEnd();
  }
  window.speechSynthesis.cancel(); // never talk over ourselves
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window)
    window.speechSynthesis.cancel();
}
