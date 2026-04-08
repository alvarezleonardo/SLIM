import { GoogleGenerativeAI } from '@google/generative-ai'
import type { GenerativeModel } from '@google/generative-ai'
import type { GeminiClientOptions, GeminiLLMClient, GeminiResponse, StructuredOutputOptions } from './types.ts'

export class GeminiClient implements GeminiLLMClient {
  private model: GenerativeModel
  private options: Required<Omit<GeminiClientOptions, 'maxOutputTokens'>> & Pick<GeminiClientOptions, 'maxOutputTokens'>

  constructor(options: GeminiClientOptions = {}) {
    const apiKey = options.apiKey ?? process.env['GEMINI_API_KEY']
    if (!apiKey) {
      throw new Error('GeminiClient: apiKey requerido (opción o variable GEMINI_API_KEY)')
    }

    this.options = {
      apiKey,
      model: options.model ?? 'gemini-2.0-flash',
      temperature: options.temperature ?? 1,
      maxOutputTokens: options.maxOutputTokens,
    }

    const genAI = new GoogleGenerativeAI(apiKey)
    this.model = genAI.getGenerativeModel({
      model: this.options.model,
      generationConfig: {
        temperature: this.options.temperature,
        ...(this.options.maxOutputTokens !== undefined && {
          maxOutputTokens: this.options.maxOutputTokens,
        }),
      },
    })
  }

  /** Implementa LLMClient.complete() — compatible con slimParseWithRetry */
  async complete(prompt: string): Promise<string> {
    const result = await this.model.generateContent(prompt)
    return result.response.text()
  }

  /** Complete con métricas reales de tokens (usageMetadata) */
  async completeWithUsage(prompt: string): Promise<GeminiResponse> {
    const result = await this.model.generateContent(prompt)
    const usage = result.response.usageMetadata
    return {
      text: result.response.text(),
      usage: {
        promptTokens: usage?.promptTokenCount ?? 0,
        candidateTokens: usage?.candidatesTokenCount ?? 0,
        totalTokens: usage?.totalTokenCount ?? 0,
      },
    }
  }

  /**
   * Cuenta tokens usando el tokenizador real de Gemini.
   * Úsalo como TokenCounter en SlimTemplate.define(source, counter)
   * para que el @budget sea exacto.
   */
  async countTokens(text: string): Promise<number> {
    const result = await this.model.countTokens(text)
    return result.totalTokens
  }

  /**
   * Fuerza output JSON estructurado via responseSchema nativo de Gemini 2.0+.
   * Elimina la necesidad de regex en retry.ts para extraer JSON.
   */
  async completeStructured(prompt: string, options: StructuredOutputOptions): Promise<string> {
    const genAI = new GoogleGenerativeAI(this.options.apiKey)
    const structuredModel = genAI.getGenerativeModel({
      model: this.options.model,
      generationConfig: {
        temperature: this.options.temperature,
        responseMimeType: 'application/json',
        responseSchema: options.responseSchema as never,
        ...(this.options.maxOutputTokens !== undefined && {
          maxOutputTokens: this.options.maxOutputTokens,
        }),
      },
    })
    const result = await structuredModel.generateContent(prompt)
    return result.response.text()
  }

  /** Streaming: devuelve AsyncGenerator de chunks de texto */
  async *stream(prompt: string): AsyncGenerator<string> {
    const result = await this.model.generateContentStream(prompt)
    for await (const chunk of result.stream) {
      const text = chunk.text()
      if (text) yield text
    }
  }
}
