import type { GeminiClient } from './client.ts'

/**
 * Crea un TokenCounter compatible con SlimTemplate que usa el tokenizador
 * real de Gemini en lugar de la estimación chars/4.
 *
 * Uso:
 *   const client = new GeminiClient()
 *   const counter = createGeminiTokenCounter(client)
 *   const template = SlimTemplate.define(source, counter)
 *   // Ahora @budget tokens=2000 es exacto para Gemini
 *
 * Nota: cada llamada a countTokens hace una request a la API de Gemini.
 * Para templates con muchos slots, usar createCachedGeminiTokenCounter.
 */
export function createGeminiTokenCounter(client: GeminiClient): (text: string) => Promise<number> {
  return (text: string) => client.countTokens(text)
}

/**
 * Versión con cache en memoria para evitar requests repetidas al mismo texto.
 * Útil cuando el mismo slot se renderiza múltiples veces.
 */
export function createCachedGeminiTokenCounter(
  client: GeminiClient,
  maxEntries = 200,
): (text: string) => Promise<number> {
  const cache = new Map<string, number>()

  return async (text: string): Promise<number> => {
    const key = text.slice(0, 200) // key por prefijo para evitar hashes costosos

    const cached = cache.get(key)
    if (cached !== undefined) return cached

    const count = await client.countTokens(text)

    if (cache.size >= maxEntries) {
      // Eliminar la entrada más vieja (primera del Map)
      const firstKey = cache.keys().next().value
      if (firstKey !== undefined) cache.delete(firstKey)
    }

    cache.set(key, count)
    return count
  }
}
