import { describe, it, expect, vi } from 'vitest'
import { createGeminiTokenCounter, createCachedGeminiTokenCounter } from '../token-counter.ts'
import type { GeminiClient } from '../client.ts'

function mockClient(count = 50): GeminiClient {
  return {
    countTokens: vi.fn().mockResolvedValue(count),
  } as unknown as GeminiClient
}

describe('createGeminiTokenCounter', () => {
  it('delega en client.countTokens', async () => {
    const client = mockClient(75)
    const counter = createGeminiTokenCounter(client)
    const result = await counter('texto de prueba')
    expect(result).toBe(75)
    expect(client.countTokens).toHaveBeenCalledWith('texto de prueba')
  })
})

describe('createCachedGeminiTokenCounter', () => {
  it('cachea resultados — solo llama a la API una vez por texto único', async () => {
    const client = mockClient(30)
    const counter = createCachedGeminiTokenCounter(client)

    await counter('mismo texto')
    await counter('mismo texto')
    await counter('mismo texto')

    expect(client.countTokens).toHaveBeenCalledTimes(1)
  })

  it('llama a la API para textos distintos', async () => {
    const client = mockClient(10)
    const counter = createCachedGeminiTokenCounter(client)

    await counter('texto A')
    await counter('texto B')

    expect(client.countTokens).toHaveBeenCalledTimes(2)
  })

  it('respeta maxEntries y descarta entradas viejas', async () => {
    const client = mockClient(5)
    const counter = createCachedGeminiTokenCounter(client, 2)

    await counter('texto 1')
    await counter('texto 2')
    await counter('texto 3') // debe descartar 'texto 1'
    await counter('texto 1') // debe volver a llamar API

    expect(client.countTokens).toHaveBeenCalledTimes(4)
  })
})
