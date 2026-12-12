import "server-only";

import { ApiError, GoogleGenAI } from "@google/genai";

import {
  boardJsonSchema,
  buildBoardPrompt,
  cleanBoardReading,
  type BoardItem,
  type BoardReading,
} from "@/lib/board/scan";
import { getAiEnv } from "@/lib/env.server";

export type BoardOutcome =
  { ok: true; reading: BoardReading } | { ok: false; reason: "busy" | "error" };

/** Per attempt. The route allows 60 s in total (maxDuration). */
const ATTEMPT_TIMEOUT_MS = 40_000;
/** Retry a "busy" answer only if it came quickly, so we stay inside 60 s. */
const RETRY_IF_FAILED_WITHIN_MS = 12_000;

/**
 * Reads a board photo with Gemini (vision + structured JSON output).
 * Server only: the API key never reaches the browser. The photo is sent
 * to Gemini and then forgotten; we never store it (decision).
 *
 * Tested on a real board (2026-12-12): GEMINI_MODEL (3.8-flash) timed out
 * or was "busy" on photos, so photos use GEMINI_VISION_MODEL
 * (default gemini-3.5-flash, ~15 s) with "thinking" switched OFF
 * (thinkingBudget 0): reading a table needs eyes, not long reasoning, and
 * thinking made the request run past the deadline.
 * Google sometimes answers 503 "high demand" for a moment: one quick retry.
 */
export async function readBoardWithGemini(
  photo: { base64: string; mimeType: string },
  items: BoardItem[],
): Promise<BoardOutcome> {
  const started = Date.now();
  const first = await attempt(photo, items);
  if (
    !first.ok &&
    first.retryable &&
    Date.now() - started < RETRY_IF_FAILED_WITHIN_MS
  ) {
    const second = await attempt(photo, items);
    return second.ok ? second : { ok: false, reason: second.reason };
  }
  return first.ok ? first : { ok: false, reason: first.reason };
}

async function attempt(
  photo: { base64: string; mimeType: string },
  items: BoardItem[],
): Promise<
  | { ok: true; reading: BoardReading }
  | { ok: false; reason: "busy" | "error"; retryable: boolean }
> {
  try {
    const env = getAiEnv();
    const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: env.GEMINI_VISION_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { data: photo.base64, mimeType: photo.mimeType } },
            { text: "Read this ration shop board." },
          ],
        },
      ],
      config: {
        systemInstruction: buildBoardPrompt(items),
        responseMimeType: "application/json",
        responseJsonSchema: boardJsonSchema(items),
        temperature: 0,
        thinkingConfig: { thinkingBudget: 0 },
        httpOptions: {
          timeout: ATTEMPT_TIMEOUT_MS,
          retryOptions: { attempts: 1 },
        },
      },
    });
    let raw: unknown;
    try {
      raw = JSON.parse(response.text ?? "");
    } catch {
      return { ok: true, reading: { stock: [], cardInfo: [] } };
    }
    return { ok: true, reading: cleanBoardReading(raw, items) };
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 429 || error.status >= 500)
    ) {
      console.error("Gemini board read busy", error.status);
      // 503 = "high demand, try again"; 429 (quota) and 504 (deadline)
      // would only fail again.
      return { ok: false, reason: "busy", retryable: error.status === 503 };
    }
    console.error(
      "Gemini board read failed",
      error instanceof Error ? error.message : error,
    );
    return { ok: false, reason: "error", retryable: false };
  }
}
