import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GeminiClient } from '../client.ts'

// Mock @google/generative-ai para tests sin red
vi.mock('@google/generative-ai', () => {
  const mockCountTokens = vi.fn().mockResolvedValue({ totalTokens: 42 })
  const mockGenerateContent = vi.fn().mockResolvedValue({
    response: {
      text: () => '{"result": "ok"}',
      usageMetadata: {
        promptTokenCount: 100,
        candidatesTokenCount: 20,
        totalTokenCount: 120,
      },
    },
  })
  const mockGenerateContentStream = vi.fn().mockResolvedValue({
    stream: (async function* () {
      yield { text: () => 'hola ' }
      yield { text: () => 'mundo' }
    })(),
  })

  const mockModel = {
    generateContent: mockGenerateContent,
    generateContentStream: mockGenerateContentStream,
    countTokens: mockCountTokens,
  }

  class MockGoogleGenerativeAI {
    constructor(_apiKey: string) {}
    getGenerativeModel(_opts: unknown) { return mockModel }
  }

  return {
    GoogleGenerativeAI: MockGoogleGenerativeAI,
  }
})

describe('GeminiClient', () => {
  let client: GeminiClient

  beforeEach(() => {
    client = new GeminiClient({ apiKey: 'test-key' })
  })

  it('lanza error si no hay apiKey', () => {
    const originalEnv = process.env['GEMINI_API_KEY']
    delete process.env['GEMINI_API_KEY']
    expect(() => new GeminiClient()).toThrow('apiKey requerido')
    if (originalEnv !== undefined) process.env['GEMINI_API_KEY'] = originalEnv
  })

  it('usa GEMINI_API_KEY del entorno si no se pasa opción', () => {
    process.env['GEMINI_API_KEY'] = 'env-key'
    expect(() => new GeminiClient()).not.toThrow()
    delete process.env['GEMINI_API_KEY']
  })

  it('complete devuelve texto del LLM', async () => {
    const result = await client.complete('test prompt')
    expect(result).toBe('{"result": "ok"}')
  })

  it('completeWithUsage devuelve texto y tokens reales', async () => {
    const result = await client.completeWithUsage('test prompt')
    expect(result.text).toBe('{"result": "ok"}')
    expect(result.usage.promptTokens).toBe(100)
    expect(result.usage.candidateTokens).toBe(20)
    expect(result.usage.totalTokens).toBe(120)
  })

  it('countTokens devuelve conteo del tokenizador Gemini', async () => {
    const count = await client.countTokens('texto de prueba')
    expect(count).toBe(42)
  })

  it('stream emite chunks y termina', async () => {
    const chunks: string[] = []
    for await (const chunk of client.stream('hola')) {
      chunks.push(chunk)
    }
    expect(chunks).toEqual(['hola ', 'mundo'])
  })

  it('es compatible con la interfaz LLMClient (solo complete)', async () => {
    // Verifica que funciona cuando se tipea como LLMClient
    const llm: { complete: (p: string) => Promise<string> } = client
    const result = await llm.complete('prompt')
    expect(typeof result).toBe('string')
  })
})
