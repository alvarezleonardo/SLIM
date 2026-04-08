/**
 * SLIM — Monitoreo de Servidores
 * Author: Leonardo Alvarez
 *
 * Caso de uso: un sistema de observabilidad que manda métricas de infraestructura
 * a un LLM para detectar anomalías, correlacionar eventos y sugerir acciones.
 *
 * Con SLIM el historial de métricas de 8 servidores cabe en ~180 tokens.
 * Con JSON pretty-printed serían ~520 tokens.
 *
 * Run: npx tsx examples/server-monitoring.ts
 */

import { encode, SlimTemplate, SlimSchema, slimParse } from "@slim-format/core";

const servidores = [
  { host: "web-01", rol: "nginx",    cpu: 78,  mem: 62,  disco: 45, latencia_ms: 120, errores_5min: 3,   estado: "warning" },
  { host: "web-02", rol: "nginx",    cpu: 81,  mem: 65,  disco: 44, latencia_ms: 118, errores_5min: 2,   estado: "warning" },
  { host: "api-01", rol: "node",     cpu: 94,  mem: 88,  disco: 60, latencia_ms: 340, errores_5min: 47,  estado: "critico" },
  { host: "api-02", rol: "node",     cpu: 45,  mem: 72,  disco: 61, latencia_ms: 145, errores_5min: 1,   estado: "ok"      },
  { host: "db-01",  rol: "postgres", cpu: 67,  mem: 91,  disco: 83, latencia_ms: 22,  errores_5min: 0,   estado: "warning" },
  { host: "db-02",  rol: "postgres", cpu: 12,  mem: 44,  disco: 82, latencia_ms: 18,  errores_5min: 0,   estado: "ok"      },
  { host: "cache",  rol: "redis",    cpu: 8,   mem: 95,  disco: 12, latencia_ms: 3,   errores_5min: 0,   estado: "warning" },
  { host: "queue",  rol: "rabbitmq", cpu: 22,  mem: 38,  disco: 29, latencia_ms: 8,   errores_5min: 0,   estado: "ok"      },
];

const alertas_activas = [
  { id: "ALT-001", host: "api-01", tipo: "cpu_alto",    inicio: "03:47",  duracion_min: 23, umbral: 90, valor: 94  },
  { id: "ALT-002", host: "api-01", tipo: "latencia",    inicio: "03:49",  duracion_min: 21, umbral: 200, valor: 340 },
  { id: "ALT-003", host: "db-01",  tipo: "memoria",     inicio: "02:15",  duracion_min: 95, umbral: 85, valor: 91  },
  { id: "ALT-004", host: "cache",  tipo: "memoria",     inicio: "01:30",  duracion_min: 140, umbral: 90, valor: 95 },
];

const contexto_sistema = {
  ambiente: "produccion",
  timestamp: "2026-04-08T04:10:00Z",
  deployment_reciente: { hace_min: 35, servicio: "api", version: "v3.2.1", autor: "ci-pipeline" },
  trafico_rpm: { actual: 8420, promedio_7d: 6100, pico_historico: 12000 },
};

const slimServidores = encode(servidores);
const slimAlertas    = encode(alertas_activas);
const slimContexto   = encode(contexto_sistema);

const jsonTotal = JSON.stringify({ servidores, alertas_activas, contexto_sistema }, null, 2);
const slimTotal = [slimServidores, slimAlertas, slimContexto].join("\n");

console.log("══════════════════════════════════════════");
console.log("  SLIM — Monitoreo de Servidores");
console.log("══════════════════════════════════════════\n");

console.log("🖥️  Métricas (SLIM):\n" + slimServidores);
console.log("\n🚨 Alertas activas (SLIM):\n" + slimAlertas);
console.log("\n⚙️  Contexto (SLIM):\n" + slimContexto);

console.log(`\nJSON: ${jsonTotal.length} chars (~${Math.round(jsonTotal.length / 4)} tokens)`);
console.log(`SLIM: ${slimTotal.length} chars (~${Math.round(slimTotal.length / 4)} tokens)`);
console.log(`Reducción: ${(((jsonTotal.length - slimTotal.length) / jsonTotal.length) * 100).toFixed(1)}%`);

const diagTemplate = SlimTemplate.define(`
@template diagnostico-infra
@budget 800

Sos un SRE senior analizando una alerta en producción a las 04:10 UTC.
Respondé en español, sé directo, priorizá acciones inmediatas.

## Estado de servidores
{{data:servidores}}

## Alertas activas
{{data:alertas}}

## Contexto
{{data:contexto}}

## Análisis requerido
- Identificar causa raíz probable
- Correlacionar con el deployment reciente si corresponde
- Listar acciones inmediatas en orden de prioridad
- Indicar si escalar a on-call humano
`);

const { text, tokenCount } = diagTemplate.render({
  data: { servidores, alertas: alertas_activas, contexto: contexto_sistema },
});

const accionSchema = SlimSchema.define({
  causa_raiz:        { type: "string",  required: true  },
  relacionado_deploy:{ type: "boolean", required: true  },
  severidad:         { type: "string",  required: true, enum: ["baja", "media", "alta", "critica"] },
  acciones:          { type: "array",   required: true  },
  escalar_oncall:    { type: "boolean", required: true  },
});

const respuesta = {
  causa_raiz:         "api-01 saturado post-deploy v3.2.1: CPU 94%, latencia 340ms, 47 errores/5min. Probable memory leak o regresión de performance.",
  relacionado_deploy: true,
  severidad:          "critica",
  acciones:           [
    "1. Rollback inmediato api-01 a v3.2.0",
    "2. Aumentar réplicas api-02 para absorber tráfico",
    "3. Monitorear db-01 — memoria 91% podría escalar si el tráfico se redistribuye",
    "4. Revisar logs api-01 entre 03:35-03:50 para confirmar causa",
  ],
  escalar_oncall: true,
};

const validacion = slimParse(respuesta, accionSchema, "strict");
console.log("\n══════════════════════════════════════════");
console.log("  Diagnóstico del LLM");
console.log("══════════════════════════════════════════");
console.log(`Schema OK     : ${validacion.ok ? "✅" : "❌"}`);
console.log(`Severidad     : ${respuesta.severidad.toUpperCase()}`);
console.log(`Deploy culpable: ${respuesta.relacionado_deploy ? "✅ SÍ" : "❌ NO"}`);
console.log(`Escalar on-call: ${respuesta.escalar_oncall ? "✅ SÍ" : "❌ NO"}`);
console.log(`\nAcciones:`);
respuesta.acciones.forEach(a => console.log(`  ${a}`));
console.log(`\nPrompt tokens: ${tokenCount}`);
