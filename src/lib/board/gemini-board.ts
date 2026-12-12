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

/**
 * Reads a board photo with Gemini (vision + structured JSON output).
 * Server only: the API key never reaches the browser. The photo is sent
 * to Gemini and then forgotten; we never store it (decision).
 * One attempt, 30 s timeout (a photo takes longer than a sentence).
 */
export async function readBoardWithGemini(
  photo: { base64: string; mimeType: string },
  items: BoardItem[],
): Promise<BoardOutcome> {
  try {
    const env = getAiEnv();
    const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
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
        httpOptions: { timeout: 30_000, retryOptions: { attempts: 1 } },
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
      return { ok: false, reason: "busy" };
    }
    console.error(
      "Gemini board read failed",
      error instanceof Error ? error.message : error,
    );
    return { ok: false, reason: "error" };
  }
}
