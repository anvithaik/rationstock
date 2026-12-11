import "server-only";

import { ApiError, GoogleGenAI } from "@google/genai";

import { getAiEnv } from "@/lib/env.server";
import {
  buildSystemPrompt,
  cleanAiUpdates,
  responseJsonSchema,
} from "@/lib/voice/ai-result";
import type { VoiceItem, VoiceUpdate } from "@/lib/voice/parse-rules";

export type GeminiOutcome =
  | { ok: true; updates: VoiceUpdate[] }
  | { ok: false; reason: "busy" | "error" };

/**
 * AI fallback (spec 8.3): Gemini with structured JSON output.
 * Runs ONLY on the server — the API key never reaches the browser.
 * One attempt, 15 s timeout: on 429 / 5xx / timeout the caller shows
 * "AI is busy, please check the fields manually".
 */
export async function parseWithGemini(
  text: string,
  options: { items: VoiceItem[]; defaultCard: string; today: string },
): Promise<GeminiOutcome> {
  try {
    const env = getAiEnv();
    const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: text,
      config: {
        systemInstruction: buildSystemPrompt(
          options.items,
          options.defaultCard,
          options.today,
        ),
        responseMimeType: "application/json",
        responseJsonSchema: responseJsonSchema(options.items),
        temperature: 0,
        httpOptions: { timeout: 15_000, retryOptions: { attempts: 1 } },
      },
    });
    let raw: unknown;
    try {
      raw = JSON.parse(response.text ?? "");
    } catch {
      return { ok: true, updates: [] };
    }
    return {
      ok: true,
      updates: cleanAiUpdates(raw, options.items, options.today),
    };
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 429 || error.status >= 500)
    ) {
      return { ok: false, reason: "busy" };
    }
    console.error(
      "Gemini voice parse failed",
      error instanceof Error ? error.message : error,
    );
    return { ok: false, reason: "error" };
  }
}
