import { extractLabWithOpenRouter, openRouterApiKey, type OpenRouterExtractResult } from "@/lib/server/openrouter"

export type GeminiServerResult = OpenRouterExtractResult

export function geminiApiKey() {
  return openRouterApiKey()
}

export async function extractWithGemini(
  bytes: Uint8Array,
  file: { name: string; type: string },
): Promise<GeminiServerResult> {
  return extractLabWithOpenRouter(bytes, file)
}
