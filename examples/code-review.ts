/**
 * SLIM — Code Review Assistant
 * Author: Leonardo Alvarez
 *
 * Caso de uso: un bot de PR que envía el diff + reglas del equipo + contexto
 * del repositorio a un LLM para obtener feedback automático antes del review humano.
 *
 * Con SLIM el contexto del equipo y metadatos del PR caben en ~120 tokens.
 * Con JSON serían ~280 tokens. El diff se pasa tal cual (ya es texto compacto).
 *
 * Run: npx tsx examples/code-review.ts
 */

import { encode, SlimTemplate, SlimSchema, slimParse } from "@slim-format/core";

const pr = {
  id: "PR-847",
  titulo: "feat: agregar rate limiting por tenant en API gateway",
  autor: "marina.lopez",
  rama: "feat/rate-limiting",
  base: "main",
  archivos_cambiados: 6,
  lineas: { agregadas: 184, eliminadas: 23 },
  reviewers: ["carlos.torres", "dev-lead"],
  labels: ["backend", "seguridad", "breaking-change"],
  ticket: "BACK-2341",
};

const reglas_equipo = [
  { categoria: "seguridad",     regla: "Nunca loguear tokens, passwords ni PII. Usar máscaras." },
  { categoria: "seguridad",     regla: "Validar y sanitizar toda entrada de usuario antes de procesar." },
  { categoria: "performance",   regla: "Evitar N+1 queries. Preferir batch o eager loading." },
  { categoria: "performance",   regla: "Funciones con O(n²) o peor requieren comentario explicativo y ticket de optimización." },
  { categoria: "codigo",        regla: "Funciones de más de 40 líneas deben descomponerse." },
  { categoria: "codigo",        regla: "Sin magic numbers. Usar constantes nombradas." },
  { categoria: "tests",         regla: "Todo código nuevo requiere tests unitarios. Cobertura mínima 80%." },
  { categoria: "tests",         regla: "Tests de integración para endpoints públicos." },
];

const contexto_repo = {
  stack: "Node.js 20 + TypeScript + Express + PostgreSQL",
  framework_tests: "Jest + Supertest",
  ci: "GitHub Actions — falla si coverage < 80%",
  patrones: ["Repository pattern", "Dependency injection", "Middleware chain"],
  convenciones: "Conventional commits. Tipos: feat/fix/docs/test/refactor/chore",
};

// Diff simulado del PR (ya es texto compacto, se pasa directo)
const diff = `
diff --git a/src/middleware/rateLimiter.ts b/src/middleware/rateLimiter.ts
+++ b/src/middleware/rateLimiter.ts
+import { redis } from '../lib/redis'
+import { Request, Response, NextFunction } from 'express'
+
+const WINDOW_MS = 60000
+const MAX_REQUESTS = 100
+
+export async function rateLimiter(req: Request, res: Response, next: NextFunction) {
+  const tenant = req.headers['x-tenant-id'] as string
+  if (!tenant) return res.status(400).json({ error: 'Missing tenant' })
+
+  const key = \`rl:\${tenant}:\${Math.floor(Date.now() / WINDOW_MS)}\`
+  const count = await redis.incr(key)
+  if (count === 1) await redis.expire(key, 60)
+
+  if (count > MAX_REQUESTS) {
+    return res.status(429).json({ error: 'Rate limit exceeded' })
+  }
+  next()
+}

diff --git a/src/middleware/rateLimiter.test.ts b/src/middleware/rateLimiter.test.ts
+++ b/src/middleware/rateLimiter.test.ts
+describe('rateLimiter', () => {
+  it('should allow requests under the limit', async () => { ... })
+  it('should block requests over the limit', async () => { ... })
+  it('should reject requests without tenant header', async () => { ... })
+})
`.trim();

const slimPR      = encode(pr);
const slimReglas  = encode(reglas_equipo);
const slimContexto = encode(contexto_repo);

const jsonTotal = JSON.stringify({ pr, reglas_equipo, contexto_repo }, null, 2);
const slimMeta  = [slimPR, slimReglas, slimContexto].join("\n");

console.log("══════════════════════════════════════════");
console.log("  SLIM — Code Review Assistant");
console.log("══════════════════════════════════════════\n");

console.log("📋 PR metadata (SLIM):\n" + slimPR);
console.log("\n📏 Reglas del equipo (SLIM):\n" + slimReglas);
console.log("\n⚙️  Contexto repo (SLIM):\n" + slimContexto);

console.log(`\nJSON metadata : ${jsonTotal.length} chars (~${Math.round(jsonTotal.length / 4)} tokens)`);
console.log(`SLIM metadata : ${slimMeta.length} chars (~${Math.round(slimMeta.length / 4)} tokens)`);
console.log(`Reducción     : ${(((jsonTotal.length - slimMeta.length) / jsonTotal.length) * 100).toFixed(1)}%`);

const reviewTemplate = SlimTemplate.define(`
@template code-review
@budget 1500

Sos un senior developer haciendo code review. Seguís las reglas del equipo al pie de la letra.
Respondé en español. Sé específico: citá líneas cuando sea relevante.

## PR
{{data:pr}}

## Reglas del equipo
{{data:reglas}}

## Stack y contexto
{{data:contexto}}

## Diff
\`\`\`diff
${diff}
\`\`\`

## Tu tarea
Revisá el diff contra las reglas del equipo e indicá:
- ✅ Qué está bien hecho
- ⚠️ Sugerencias de mejora (no bloqueantes)
- ❌ Problemas que deben corregirse antes de aprobar el PR
- Veredicto final: APROBADO / CAMBIOS REQUERIDOS / RECHAZADO
`);

const { text, tokenCount } = reviewTemplate.render({
  data: { pr, reglas: reglas_equipo, contexto: contexto_repo },
});

const reviewSchema = SlimSchema.define({
  veredicto:  { type: "string", required: true, enum: ["APROBADO", "CAMBIOS_REQUERIDOS", "RECHAZADO"] },
  problemas:  { type: "array",  required: true  },
  sugerencias:{ type: "array",  required: false },
  positivos:  { type: "array",  required: false },
  resumen:    { type: "string", required: true  },
});

const reviewSimulado = {
  veredicto: "CAMBIOS_REQUERIDOS",
  problemas: [
    "WINDOW_MS y MAX_REQUESTS son magic numbers — mover a constantes nombradas o config por tenant",
    "Sin manejo de error si redis.incr falla — la app caería en vez de degradar gracefully",
  ],
  sugerencias: [
    "Agregar header X-RateLimit-Remaining en la respuesta (buena práctica REST)",
    "Considerar sliding window en lugar de fixed window para evitar burst al inicio de cada minuto",
  ],
  positivos: [
    "Tests cubren los 3 casos principales ✅",
    "Validación de tenant-id correcta ✅",
    "Uso de Redis con TTL es la implementación correcta ✅",
  ],
  resumen: "Buen approach general. Dos issues menores antes de aprobar: manejo de error en Redis y extraer constantes de configuración.",
};

const validacion = slimParse(reviewSimulado, reviewSchema, "strict");
console.log("\n══════════════════════════════════════════");
console.log("  Review automático del LLM");
console.log("══════════════════════════════════════════");
console.log(`Schema OK   : ${validacion.ok ? "✅" : "❌"}`);
console.log(`Veredicto   : ${reviewSimulado.veredicto}`);
console.log(`Problemas   : ${reviewSimulado.problemas.length}`);
console.log(`Sugerencias : ${reviewSimulado.sugerencias.length}`);
console.log(`\n${reviewSimulado.resumen}`);
console.log(`\nPrompt tokens: ${tokenCount}`);
