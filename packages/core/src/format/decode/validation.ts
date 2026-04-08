export function validateArrayCount(expected: number, actual: number, key: string): void {
  if (expected !== actual) {
    throw new Error(`Array "${key}" declared ${expected} items but found ${actual}`)
  }
}
