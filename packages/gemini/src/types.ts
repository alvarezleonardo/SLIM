import type { LLMClient } from '@slim-format/core'

export interface GeminiClientOptions {
  /** API key de Google AI. Default: process.env.GEMINI_API_KEY */
  apiKey?: string
  /** Modelo a usar. Default: 'gemini-2.0-flash' */
  model?: string
  /** Temperatura (0-2). Default: 1 */
  temperature?: number
  /** Max tokens de salida. Default: sin límite */
  maxOutputTokens?: number
}

export interface GeminiUsage {
  promptTokens: number
  candidateTokens: number
  totalTokens: number
}

export interface GeminiResponse {
  text: string
  usage: GeminiUsage
}

/** LLMClient extendido con acceso al uso real de tokens */
export interface GeminiLLMClient extends LLMClient {
  completeWithUsage(prompt: string): Promise<GeminiResponse>
  countTokens(text: string): Promise<number>
}

/** Opciones para output estructurado (JSON forzado via responseSchema) */
export interface StructuredOutputOptions {
  /** JSON Schema que Gemini usará para forzar la respuesta */
  responseSchema: object
}

/** Chunk emitido por el streaming client */
export interface StreamChunk {
  text: string
  done: boolean
}
